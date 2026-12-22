/**
 * Phaser — Playable Instrument Bank & Noodle Chart Audio Router (instrument-engine.js)
 * Zero-dependency Web Audio synthesis engine using the single authoritative AudioContext:
 *  - Original multi-category instruments: Plucks, Warm Keys, Basses, Pads, Leads, Percussion (one-shot), Textures
 *  - Bounded polyphony (max 16 voices with clean voice stealing), sustain/hold, velocity sensitivity, panic cleanup
 *  - Functional Noodle Chart signal-routing graph with explicit supported nodes, cycle validation, and real Web Audio routing
 */

import { midiToFreq } from './capture-engine.js';

export const INSTRUMENT_CATALOG = Object.freeze([
  // Acoustic-inspired Plucks
  { id: 'nylon-harp', name: 'Nylon Harp', category: 'Plucks', oneShot: false, defaultOctave: 3, desc: 'Warm plucked nylon & harp resonance' },
  { id: 'banjo-pick', name: 'Banjo Pick', category: 'Plucks', oneShot: false, defaultOctave: 3, desc: 'Crisp acoustic clawhammer transient' },
  { id: 'muted-guitar', name: 'Muted Guitar', category: 'Plucks', oneShot: false, defaultOctave: 3, desc: 'Palm-muted percussive acoustic guitar' },
  // Warm Keys
  { id: 'warm-ep', name: 'Warm EP', category: 'Warm Keys', oneShot: false, defaultOctave: 3, desc: 'Studio tine electric piano' },
  { id: 'felt-piano', name: 'Felt Piano', category: 'Warm Keys', oneShot: false, defaultOctave: 3, desc: 'Soft intimate upright felt keys' },
  { id: 'wurlitzer', name: 'Reed Keys', category: 'Warm Keys', oneShot: false, defaultOctave: 3, desc: 'Bitey vintage reed piano' },
  // Basses
  { id: 'upright-bass', name: 'Upright Bass', category: 'Basses', oneShot: false, defaultOctave: 2, desc: 'Woody acoustic double bass pluck' },
  { id: 'sub-808', name: 'Warm Sub 808', category: 'Basses', oneShot: false, defaultOctave: 1, desc: 'Deep saturated analog sub bass' },
  { id: 'reese-bass', name: 'Detuned Bass', category: 'Basses', oneShot: false, defaultOctave: 1, desc: 'Wide low-passed analog bass' },
  // Pads
  { id: 'choir-pad', name: 'Choir Pad', category: 'Pads', oneShot: false, defaultOctave: 3, desc: 'Breathy warm choral swell' },
  { id: 'tape-strings', name: 'Tape Strings', category: 'Pads', oneShot: false, defaultOctave: 3, desc: 'Lush mellow analog string ensemble' },
  // Leads
  { id: 'analog-lead', name: 'Analog Lead', category: 'Leads', oneShot: false, defaultOctave: 4, desc: 'Expressive singing mono/poly synth lead' },
  { id: 'soft-bell', name: 'Glass Bell', category: 'Leads', oneShot: false, defaultOctave: 4, desc: 'Crystalline harmonic mallet bell' },
  // Percussion (One-Shot)
  { id: 'studio-kit', name: 'Studio Drum Kit', category: 'Percussion', oneShot: true, defaultOctave: 3, desc: '8-pad acoustic & electronic one-shot kit' },
  // Textures
  { id: 'vinyl-drift', name: 'Vinyl Drift', category: 'Textures', oneShot: false, defaultOctave: 3, desc: 'Shimmering lo-fi harmonic texture' },
]);

export const DRUM_PAD_SLOTS = Object.freeze([
  { id: 'kick', label: 'Kick', short: 'KCK', midi: 36 },
  { id: 'snare', label: 'Snare', short: 'SNR', midi: 38 },
  { id: 'hat-closed', label: 'Closed Hat', short: 'CHH', midi: 42 },
  { id: 'hat-open', label: 'Open Hat', short: 'OHH', midi: 46 },
  { id: 'clap', label: 'Clap', short: 'CLP', midi: 39 },
  { id: 'rim', label: 'Rimshot', short: 'RIM', midi: 37 },
  { id: 'tom', label: 'Low Tom', short: 'TOM', midi: 45 },
  { id: 'shaker', label: 'Shaker', short: 'SHK', midi: 70 },
]);

export const NOODLE_NODE_DEFS = Object.freeze({
  source: { id: 'source', label: 'Instrument Bus', role: 'input', fixed: true, x: 42, y: 105 },
  filter: { id: 'filter', label: 'Tone Filter', role: 'fx', paramLabel: 'Cutoff', min: 220, max: 9000, unit: 'Hz', defaultVal: 4200, x: 185, y: 55 },
  drive: { id: 'drive', label: 'Tape Drive', role: 'fx', paramLabel: 'Warmth', min: 0, max: 100, unit: '%', defaultVal: 18, x: 185, y: 155 },
  delay: { id: 'delay', label: 'Echo Delay', role: 'fx', paramLabel: 'Mix', min: 0, max: 75, unit: '%', defaultVal: 22, x: 335, y: 55 },
  space: { id: 'space', label: 'Room Space', role: 'fx', paramLabel: 'Mix', min: 0, max: 80, unit: '%', defaultVal: 24, x: 335, y: 155 },
  output: { id: 'output', label: 'Master Out', role: 'output', fixed: true, x: 478, y: 105 },
});

export function createDefaultNoodleGraph() {
  return {
    enabled: true,
    nodes: {
      source: { enabled: true, value: 100 },
      filter: { enabled: true, value: 4200 },
      drive: { enabled: false, value: 24 },
      delay: { enabled: true, value: 18 },
      space: { enabled: true, value: 22 },
      output: { enabled: true, value: 88 },
    },
    edges: [
      { from: 'source', to: 'filter' },
      { from: 'filter', to: 'delay' },
      { from: 'delay', to: 'space' },
      { from: 'space', to: 'output' },
    ],
  };
}

function createSoftClipCurve(amount) {
  const n = 256;
  const curve = new Float32Array(n);
  const k = 1 + (Math.max(0, Math.min(100, amount)) / 100) * 14;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * k) / Math.tanh(k);
  }
  return curve;
}

function createImpulseBuffer(audioCtx, durationSec = 1.6, decay = 2.6) {
  const len = Math.floor(audioCtx.sampleRate * durationSec);
  const buf = audioCtx.createBuffer(2, len, audioCtx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      const white = Math.random() * 2 - 1;
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * env * 0.6;
    }
  }
  return buf;
}

export class InstrumentEngine {
  constructor() {
    this.audioCtx = null;
    this.destinationNode = null;
    this.initialized = false;

    this.maxPolyphony = 16;
    this.sources = new Set();
    this.activeVoices = new Map(); // voiceKey -> { midi, stopFn, createdAt, sustained }
    this.sustainHeld = false;
    this.currentInstrumentId = 'warm-ep';
    this.masterVolume = 0.85;
    this.toneCutoff = 4200;
    this.releaseScale = 1.0;

    // Shared noise buffer for percussion & acoustic pluck transients
    this.noiseBuffer = null;

    // Real Web Audio Noodle Graph nodes
    this.noodleGraph = createDefaultNoodleGraph();
    this.graphNodes = null;
  }

  /**
   * Attaches to CaptureEngine's single authoritative AudioContext and AnalyserNode.
   */
  attach(audioCtx, destinationNode) {
    if (!audioCtx || !destinationNode) return;
    if (this.initialized && this.audioCtx === audioCtx) return;

    this.audioCtx = audioCtx;
    this.destinationNode = destinationNode;

    // Pre-generate 1.5s mono noise buffer for zero-allocation drum & pluck attacks
    const noiseLen = Math.floor(audioCtx.sampleRate * 1.5);
    this.noiseBuffer = audioCtx.createBuffer(1, noiseLen, audioCtx.sampleRate);
    const nd = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nd[i] = Math.random() * 2 - 1;
    }

    this._buildGraphAudioNodes();
    this.applyNoodleGraph(this.noodleGraph);
    this.initialized = true;
  }

  _buildGraphAudioNodes() {
    const ctx = this.audioCtx;
    const sourceBus = ctx.createGain();
    sourceBus.gain.value = 1.0;

    // Filter node
    const filterIn = ctx.createGain();
    const filterBiquad = ctx.createBiquadFilter();
    filterBiquad.type = 'lowpass';
    filterBiquad.frequency.value = this.toneCutoff;
    filterBiquad.Q.value = 1.1;
    const filterOut = ctx.createGain();
    filterIn.connect(filterBiquad);
    filterBiquad.connect(filterOut);

    // Tape Drive node (wet/dry parallel blend)
    const driveIn = ctx.createGain();
    const driveDry = ctx.createGain();
    const driveWet = ctx.createGain();
    const driveShaper = ctx.createWaveShaper();
    driveShaper.oversample = '2x';
    driveShaper.curve = createSoftClipCurve(24);
    const driveOut = ctx.createGain();
    driveIn.connect(driveDry);
    driveDry.connect(driveOut);
    driveIn.connect(driveShaper);
    driveShaper.connect(driveWet);
    driveWet.connect(driveOut);

    // Stereo-feel Echo Delay node
    const delayIn = ctx.createGain();
    const delayDry = ctx.createGain();
    const delayWet = ctx.createGain();
    const delayLine = ctx.createDelay(1.2);
    delayLine.delayTime.value = 0.32;
    const delayFb = ctx.createGain();
    delayFb.gain.value = 0.28;
    const delayTone = ctx.createBiquadFilter();
    delayTone.type = 'lowpass';
    delayTone.frequency.value = 2600;
    const delayOut = ctx.createGain();
    delayIn.connect(delayDry);
    delayDry.connect(delayOut);
    delayIn.connect(delayLine);
    delayLine.connect(delayTone);
    delayTone.connect(delayFb);
    delayFb.connect(delayLine);
    delayTone.connect(delayWet);
    delayWet.connect(delayOut);

    // Room Space (Convolver) node
    const spaceIn = ctx.createGain();
    const spaceDry = ctx.createGain();
    const spaceWet = ctx.createGain();
    const convolver = ctx.createConvolver();
    this.roomImpulse ??= createImpulseBuffer(ctx, 1.5, 2.7);
    convolver.buffer = this.roomImpulse;
    const spaceOut = ctx.createGain();
    spaceIn.connect(spaceDry);
    spaceDry.connect(spaceOut);
    spaceIn.connect(convolver);
    convolver.connect(spaceWet);
    spaceWet.connect(spaceOut);

    // Shared instrument output. Leave headroom for live pads over Forge.
    const outputIn = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 8;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.09;
    const masterGain = ctx.createGain();
    masterGain.gain.value = this.masterVolume;

    outputIn.connect(limiter);
    // Keep peaks below full scale even at the top of the instrument slider.
    const headroom = ctx.createGain();
    headroom.gain.value = 0.85;
    limiter.connect(headroom);
    headroom.connect(masterGain);
    masterGain.connect(this.destinationNode);

    this.graphNodes = {
      source: { in: sourceBus, out: sourceBus },
      filter: { in: filterIn, out: filterOut, biquad: filterBiquad },
      drive: { in: driveIn, out: driveOut, shaper: driveShaper, dry: driveDry, wet: driveWet },
      delay: { in: delayIn, out: delayOut, line: delayLine, tone: delayTone, fb: delayFb, dry: delayDry, wet: delayWet },
      space: { in: spaceIn, out: spaceOut, convolver, dry: spaceDry, wet: spaceWet },
      output: { in: outputIn, out: masterGain, gainNode: masterGain },
    };
  }

  /**
   * Validates that adding edge (from -> to) stays acyclic and only references supported nodes.
   */
  validateEdge(from, to, edges = this.noodleGraph.edges) {
    if (!NOODLE_NODE_DEFS[from] || !NOODLE_NODE_DEFS[to]) {
      return { ok: false, reason: 'Unsupported node id.' };
    }
    if (from === to) return { ok: false, reason: 'Cannot connect a node to itself.' };
    if (from === 'output') return { ok: false, reason: 'Master Out cannot route forward.' };
    if (to === 'source') return { ok: false, reason: 'Instrument Bus cannot receive feedback.' };
    if (edges.some((e) => e.from === from && e.to === to)) {
      return { ok: false, reason: 'Connection already exists.' };
    }

    // DFS cycle check: can `from` be reached starting from `to`?
    const adj = new Map();
    for (const e of [...edges, { from, to }]) {
      if (!adj.has(e.from)) adj.set(e.from, []);
      adj.get(e.from).push(e.to);
    }
    const visited = new Set();
    const stack = [to];
    while (stack.length) {
      const curr = stack.pop();
      if (curr === from) {
        return { ok: false, reason: 'Feedback loops are blocked to protect speakers.' };
      }
      if (visited.has(curr)) continue;
      visited.add(curr);
      for (const nxt of adj.get(curr) || []) stack.push(nxt);
    }
    return { ok: true };
  }

  /**
   * Rewires the real Web Audio graph according to `graphState`.
   */
  applyNoodleGraph(graphState) {
    if (graphState) {
      this.noodleGraph = graphState;
    }
    if (!this.graphNodes || !this.audioCtx) return;

    const now = this.audioCtx.currentTime;
    const g = this.noodleGraph;

    // Disconnect all outgoing edges between supported nodes (preserving internal wet/dry wiring)
    for (const id of ['source', 'filter', 'drive', 'delay', 'space']) {
      try {
        this.graphNodes[id].out.disconnect();
      } catch {
        // ignore if not connected
      }
    }

    // Update live node DSP parameters
    const fCfg = g.nodes.filter;
    this.toneCutoff = fCfg.enabled ? Math.max(200, Math.min(12000, Number(fCfg.value) || 4200)) : 16000;
    this.graphNodes.filter.biquad.frequency.setTargetAtTime(this.toneCutoff, now, 0.02);

    const dCfg = g.nodes.drive;
    const driveAmt = dCfg.enabled ? Math.max(0, Math.min(100, Number(dCfg.value) || 0)) : 0;
    this.graphNodes.drive.shaper.curve = createSoftClipCurve(driveAmt);
    this.graphNodes.drive.wet.gain.setTargetAtTime(driveAmt > 0 ? (driveAmt / 100) * 0.72 : 0, now, 0.02);
    this.graphNodes.drive.dry.gain.setTargetAtTime(driveAmt > 0 ? 1 - (driveAmt / 100) * 0.4 : 1, now, 0.02);

    const delCfg = g.nodes.delay;
    const delMix = delCfg.enabled ? Math.max(0, Math.min(75, Number(delCfg.value) || 0)) / 100 : 0;
    this.graphNodes.delay.wet.gain.setTargetAtTime(delMix, now, 0.02);
    this.graphNodes.delay.dry.gain.setTargetAtTime(1.0, now, 0.02);

    const spCfg = g.nodes.space;
    const spMix = spCfg.enabled ? Math.max(0, Math.min(80, Number(spCfg.value) || 0)) / 100 : 0;
    this.graphNodes.space.wet.gain.setTargetAtTime(spMix, now, 0.02);
    this.graphNodes.space.dry.gain.setTargetAtTime(1.0, now, 0.02);

    const outVal = Math.max(0, Math.min(100, Number(g.nodes.output?.value ?? 88))) / 100;
    this.masterVolume = outVal;
    this.graphNodes.output.gainNode.gain.setTargetAtTime(outVal, now, 0.02);

    if (!g.enabled) {
      this.graphNodes.source.out.connect(this.graphNodes.output.in);
      return;
    }

    // Reconnect validated edges; if source has no path to output, safely connect source -> output
    let connectedCount = 0;
    for (const edge of g.edges || []) {
      const fromNode = this.graphNodes[edge.from];
      const toNode = this.graphNodes[edge.to];
      if (fromNode && toNode && edge.from !== 'output' && edge.to !== 'source') {
        fromNode.out.connect(toNode.in);
        connectedCount++;
      }
    }

    if (connectedCount === 0 || !this._hasPathToOutput(g.edges || [])) {
      this.graphNodes.source.out.connect(this.graphNodes.output.in);
    }
  }

  _hasPathToOutput(edges) {
    const visited = new Set();
    const stack = ['source'];
    while (stack.length) {
      const curr = stack.pop();
      if (curr === 'output') return true;
      if (visited.has(curr)) continue;
      visited.add(curr);
      for (const e of edges) {
        if (e.from === curr) stack.push(e.to);
      }
    }
    return false;
  }

  setDelayTempo(bpm) {
    this.delayBpm = bpm;
    if (!this.graphNodes || !this.audioCtx) return;
    // Dotted eighth echo synced cleanly to shared session BPM
    const dottedEighth = Math.max(0.12, Math.min(0.95, (60 / Math.max(40, Math.min(220, bpm))) * 0.75));
    this.graphNodes.delay.line.delayTime.setTargetAtTime(dottedEighth, this.audioCtx.currentTime, 0.05);
  }

  setInstrument(instrumentId) {
    if (INSTRUMENT_CATALOG.some((i) => i.id === instrumentId)) {
      this.currentInstrumentId = instrumentId;
    }
  }

  setFilterCutoff(hz) {
    const clamped = Math.max(220, Math.min(9000, Math.round(hz)));
    this.noodleGraph.nodes.filter.enabled = true;
    this.noodleGraph.nodes.filter.value = clamped;
    this.applyNoodleGraph(this.noodleGraph);
  }

  setDriveAmount(pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    this.noodleGraph.nodes.drive.enabled = clamped > 0;
    this.noodleGraph.nodes.drive.value = clamped;
    this.applyNoodleGraph(this.noodleGraph);
  }

  setDelayMix(pct) {
    const clamped = Math.max(0, Math.min(75, Math.round(pct)));
    this.noodleGraph.nodes.delay.enabled = clamped > 0;
    this.noodleGraph.nodes.delay.value = clamped;
    this.applyNoodleGraph(this.noodleGraph);
  }

  setMasterVolume(pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    this.noodleGraph.nodes.output.value = clamped;
    this.applyNoodleGraph(this.noodleGraph);
  }

  setSustain(active) {
    this.sustainHeld = Boolean(active);
    if (!this.sustainHeld) {
      for (const [key, voice] of Array.from(this.activeVoices.entries())) {
        if (voice.sustained) {
          this.noteOff(key);
        }
      }
    }
  }

  _enforcePolyphonyLimit() {
    while (this.activeVoices.size >= this.maxPolyphony) {
      let oldestKey = null;
      let oldestTime = Infinity;
      for (const [k, v] of this.activeVoices.entries()) {
        if (v.createdAt < oldestTime) {
          oldestTime = v.createdAt;
          oldestKey = k;
        }
      }
      if (oldestKey !== null) {
        const v = this.activeVoices.get(oldestKey);
        this.activeVoices.delete(oldestKey);
        try {
          v.stopFn(true);
        } catch {
          // ignore
        }
      } else {
        break;
      }
    }
  }

  /**
   * Plays a pitched synth/acoustic voice (held until noteOff) or one-shot drum sound.
   * Supports scheduled `atTime` for lookahead sequencer & Forge preview accuracy.
   */
  noteOn(midi, velocity = 96, { instrumentId = this.currentInstrumentId, voiceKey = null, atTime = null, durationSec = null } = {}) {
    if (!this.initialized || !this.audioCtx || !this.graphNodes) return;
    this._resumeEffects();

    if (instrumentId === 'studio-kit') {
      const drumIdx = this._midiToDrumSlotIndex(midi);
      this.triggerDrum(DRUM_PAD_SLOTS[drumIdx].id, velocity, atTime);
      return;
    }

    const now = typeof atTime === 'number' && atTime >= this.audioCtx.currentTime ? atTime : this.audioCtx.currentTime;
    const key = voiceKey !== null ? voiceKey : `m-${midi}-${instrumentId}`;

    // If re-triggering same live key (not scheduled sequencer note), cleanly stop old voice
    if (durationSec === null && this.activeVoices.has(key)) {
      const old = this.activeVoices.get(key);
      this.activeVoices.delete(key);
      old.stopFn(true);
    }

    this._enforcePolyphonyLimit();

    const freq = midiToFreq(midi);
    const vel = Math.max(0.08, Math.min(1, velocity / 127));
    const dest = this.graphNodes.source.in;

    const voiceObj = this._spawnVoice(instrumentId, freq, vel, now, dest);
    if (!voiceObj) return;

    if (typeof durationSec === 'number' && durationSec > 0) {
      voiceObj.scheduleRelease(now + durationSec);
      return;
    }

    this.activeVoices.set(key, {
      midi,
      createdAt: performance.now(),
      sustained: false,
      stopFn: (immediate) => voiceObj.release(immediate),
    });
  }

  noteOff(voiceKeyOrMidi, { instrumentId = this.currentInstrumentId, force = false } = {}) {
    if (!this.initialized) return;
    const key = typeof voiceKeyOrMidi === 'number' ? `m-${voiceKeyOrMidi}-${instrumentId}` : voiceKeyOrMidi;
    const voice = this.activeVoices.get(key);
    if (!voice) return;

    if (this.sustainHeld && !force) {
      voice.sustained = true;
      return;
    }

    this.activeVoices.delete(key);
    try {
      voice.stopFn(false);
    } catch {
      // ignore
    }
  }

  /**
   * Panic / All Notes Off — releases every held & sustained voice immediately.
   */
  panic() {
    this.sustainHeld = false;
    for (const [key, voice] of Array.from(this.activeVoices.entries())) {
      this.activeVoices.delete(key);
      try {
        voice.stopFn(true);
      } catch {
        // ignore
      }
    }
  }

  _track(source) {
    this.hasPlayed = true;
    this.sources.add(source);
    source.onended = () => this.sources.delete(source);
    return source;
  }

  cancelSources() {
    // A browser can retire a node between onended and this gesture.
    for (const source of this.sources) {
      source.onended = null;
      try { source.stop(); } catch { /* already ended */ }
      try { source.disconnect(); } catch { /* already disconnected */ }
    }
    this.sources.clear();
    if (!this.hasPlayed || !this.graphNodes) return;
    this.hasPlayed = false;
    // Drop only buffered effects. Keep the dry route and master connected.
    const { delay, space } = this.graphNodes;
    try { delay.in.disconnect(delay.line); } catch { /* wet branch detached */ }
    try { space.in.disconnect(space.convolver); } catch { /* wet branch detached */ }
    for (const node of [delay.line, delay.fb, space.convolver]) {
      try { node.disconnect(); } catch { /* already disconnected */ }
    }
    this.effectsPaused = true;
  }

  _resumeEffects() {
    if (!this.effectsPaused) return;
    this.effectsPaused = false;
    const { delay, space } = this.graphNodes;
    try {
      const line = this.audioCtx.createDelay(1.2);
      line.delayTime.value = Math.min(0.95, 45 / (this.delayBpm || 92));
      const room = this.audioCtx.createConvolver();
      room.buffer = this.roomImpulse;
      delay.line = line;
      space.convolver = room;
      line.connect(delay.tone);
      delay.fb.connect(line);
      delay.in.connect(line);
      room.connect(space.wet);
      space.in.connect(room);
    } catch (error) {
      // Keep dry playback available if the device cannot allocate another effect.
      console.warn('Phaser effects unavailable', error);
    }
  }

  _midiToDrumSlotIndex(midi) {
    const exact = DRUM_PAD_SLOTS.findIndex((s) => s.midi === midi);
    if (exact >= 0) return exact;
    return ((midi % 8) + 8) % 8;
  }

  /**
   * One-shot synthesized acoustic/electronic drum hits routed through the shared bus.
   */
  triggerDrum(drumId, velocity = 104, atTime = null) {
    if (!this.initialized || !this.audioCtx || !this.graphNodes) return;
    this._resumeEffects();
    const ctx = this.audioCtx;
    const t = typeof atTime === 'number' && atTime >= ctx.currentTime ? atTime : ctx.currentTime;
    const vel = Math.max(0.1, Math.min(1, velocity / 127));
    const dest = this.graphNodes.source.in;

    if (drumId === 'kick') {
      const osc = this._track(ctx.createOscillator());
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(148, t);
      osc.frequency.exponentialRampToValueAtTime(46, t + 0.085);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.28);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vel * 0.65, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.36);
      return;
    }

    if (drumId === 'snare') {
      // Tone body
      const osc = this._track(ctx.createOscillator());
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(215, t);
      osc.frequency.exponentialRampToValueAtTime(125, t + 0.09);
      oscGain.gain.setValueAtTime(vel * 0.35, t);
      oscGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(oscGain);
      oscGain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.16);

      // Snare wires noise
      const noise = this._track(ctx.createBufferSource());
      noise.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1350, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vel * 0.42, t);
      nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(dest);
      noise.start(t);
      noise.stop(t + 0.22);
      return;
    }

    if (drumId === 'hat-closed' || drumId === 'hat-open') {
      const dur = drumId === 'hat-open' ? 0.32 : 0.065;
      const noise = this._track(ctx.createBufferSource());
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.setValueAtTime(6800, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.26, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      noise.connect(bp);
      bp.connect(gain);
      gain.connect(dest);
      noise.start(t);
      noise.stop(t + dur + 0.02);
      return;
    }

    if (drumId === 'clap') {
      for (let i = 0; i < 3; i++) {
        const hitT = t + i * 0.011;
        const noise = this._track(ctx.createBufferSource());
        noise.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1450, hitT);
        bp.Q.setValueAtTime(1.6, hitT);
        const gain = ctx.createGain();
        const dur = i === 2 ? 0.17 : 0.03;
        gain.gain.setValueAtTime(vel * 0.34, hitT);
        gain.gain.exponentialRampToValueAtTime(0.0001, hitT + dur);
        noise.connect(bp);
        bp.connect(gain);
        gain.connect(dest);
        noise.start(hitT);
        noise.stop(hitT + dur + 0.02);
      }
      return;
    }

    if (drumId === 'rim') {
      const osc = this._track(ctx.createOscillator());
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(620, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.025);
      gain.gain.setValueAtTime(vel * 0.36, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.055);
      return;
    }

    if (drumId === 'tom') {
      const osc = this._track(ctx.createOscillator());
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(175, t);
      osc.frequency.exponentialRampToValueAtTime(92, t + 0.18);
      gain.gain.setValueAtTime(vel * 0.48, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.27);
      return;
    }

    // 'shaker'
    const noise = this._track(ctx.createBufferSource());
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(5200, t);
    bp.Q.setValueAtTime(2.2, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vel * 0.22, t + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
    noise.connect(bp);
    bp.connect(gain);
    gain.connect(dest);
    noise.start(t);
    noise.stop(t + 0.11);
  }

  _spawnVoice(instrumentId, freq, vel, now, dest) {
    const ctx = this.audioCtx;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);

    const oscs = [];
    let releaseSec = 0.22 * this.releaseScale;

    const addOsc = (type, f, gainAmt = 1.0) => {
      const o = this._track(ctx.createOscillator());
      o.type = type;
      o.frequency.setValueAtTime(f, now);
      if (gainAmt !== 1.0) {
        const g = ctx.createGain();
        g.gain.setValueAtTime(gainAmt, now);
        o.connect(g);
        g.connect(filter);
      } else {
        o.connect(filter);
      }
      oscs.push(o);
    };

    const addPickTransient = (cutoff = 2800, amt = 0.12, dur = 0.025) => {
      if (!this.noiseBuffer) return;
      const n = this._track(ctx.createBufferSource());
      n.buffer = this.noiseBuffer;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(cutoff, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vel * amt, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(filter);
      n.start(now);
      n.stop(now + dur + 0.01);
    };

    switch (instrumentId) {
      case 'nylon-harp':
        filter.frequency.setValueAtTime(2900 + vel * 2000, now);
        filter.frequency.exponentialRampToValueAtTime(740, now + 0.75);
        filter.Q.setValueAtTime(1.2, now);
        addOsc('triangle', freq, 0.72);
        addOsc('sine', freq * 2, 0.26);
        addOsc('sine', freq * 3, 0.09);
        addPickTransient(2200, 0.14, 0.02);
        env.gain.linearRampToValueAtTime(vel * 0.26, now + 0.006);
        env.gain.exponentialRampToValueAtTime(vel * 0.04, now + 1.15);
        releaseSec = 0.32;
        break;

      case 'banjo-pick':
        filter.frequency.setValueAtTime(4200 + vel * 2400, now);
        filter.frequency.exponentialRampToValueAtTime(1250, now + 0.28);
        filter.Q.setValueAtTime(2.6, now);
        addOsc('sawtooth', freq, 0.45);
        addOsc('triangle', freq * 2, 0.35);
        addPickTransient(3400, 0.22, 0.018);
        env.gain.linearRampToValueAtTime(vel * 0.24, now + 0.004);
        env.gain.exponentialRampToValueAtTime(vel * 0.015, now + 0.48);
        releaseSec = 0.14;
        break;

      case 'muted-guitar':
        filter.frequency.setValueAtTime(1700 + vel * 1200, now);
        filter.frequency.exponentialRampToValueAtTime(460, now + 0.22);
        filter.Q.setValueAtTime(1.5, now);
        addOsc('sawtooth', freq, 0.4);
        addOsc('triangle', freq, 0.45);
        addPickTransient(1800, 0.16, 0.022);
        env.gain.linearRampToValueAtTime(vel * 0.25, now + 0.005);
        env.gain.exponentialRampToValueAtTime(vel * 0.02, now + 0.36);
        releaseSec = 0.12;
        break;

      case 'felt-piano':
        filter.frequency.setValueAtTime(1150 + vel * 950, now);
        filter.frequency.exponentialRampToValueAtTime(520, now + 0.9);
        filter.Q.setValueAtTime(0.7, now);
        addOsc('triangle', freq * 0.999, 0.65);
        addOsc('sine', freq * 1.001, 0.45);
        addOsc('sine', freq * 2, 0.12);
        addPickTransient(950, 0.06, 0.03);
        env.gain.linearRampToValueAtTime(vel * 0.25, now + 0.018);
        env.gain.exponentialRampToValueAtTime(vel * 0.08, now + 1.25);
        releaseSec = 0.42;
        break;

      case 'wurlitzer':
        filter.frequency.setValueAtTime(2400 + vel * 1600, now);
        filter.frequency.exponentialRampToValueAtTime(980, now + 0.55);
        filter.Q.setValueAtTime(1.9, now);
        addOsc('triangle', freq, 0.62);
        addOsc('square', freq * 2, 0.13);
        addOsc('sine', freq * 3, 0.09);
        env.gain.linearRampToValueAtTime(vel * 0.22, now + 0.009);
        env.gain.exponentialRampToValueAtTime(vel * 0.09, now + 0.72);
        releaseSec = 0.2;
        break;

      case 'upright-bass':
        filter.frequency.setValueAtTime(680 + vel * 500, now);
        filter.frequency.exponentialRampToValueAtTime(260, now + 0.42);
        filter.Q.setValueAtTime(1.4, now);
        addOsc('triangle', freq, 0.78);
        addOsc('sine', freq * 0.5, 0.28);
        addPickTransient(800, 0.14, 0.022);
        env.gain.linearRampToValueAtTime(vel * 0.34, now + 0.008);
        env.gain.exponentialRampToValueAtTime(vel * 0.06, now + 0.75);
        releaseSec = 0.22;
        break;

      case 'sub-808':
        filter.frequency.setValueAtTime(340 + vel * 240, now);
        filter.Q.setValueAtTime(0.8, now);
        addOsc('sine', freq, 0.85);
        addOsc('triangle', freq, 0.25);
        env.gain.linearRampToValueAtTime(vel * 0.36, now + 0.008);
        env.gain.exponentialRampToValueAtTime(vel * 0.16, now + 0.9);
        releaseSec = 0.28;
        break;

      case 'reese-bass':
        filter.frequency.setValueAtTime(860 + vel * 900, now);
        filter.frequency.exponentialRampToValueAtTime(320, now + 0.5);
        filter.Q.setValueAtTime(2.0, now);
        addOsc('sawtooth', freq * 0.993, 0.38);
        addOsc('sawtooth', freq * 1.007, 0.38);
        addOsc('sine', freq * 0.5, 0.28);
        env.gain.linearRampToValueAtTime(vel * 0.24, now + 0.015);
        env.gain.exponentialRampToValueAtTime(vel * 0.14, now + 0.8);
        releaseSec = 0.24;
        break;

      case 'choir-pad':
        filter.frequency.setValueAtTime(1350 + vel * 550, now);
        filter.Q.setValueAtTime(1.6, now);
        addOsc('sawtooth', freq * 0.996, 0.32);
        addOsc('triangle', freq * 1.004, 0.42);
        addOsc('sine', freq * 2, 0.16);
        env.gain.linearRampToValueAtTime(vel * 0.2, now + 0.12);
        releaseSec = 0.52;
        break;

      case 'tape-strings':
        filter.frequency.setValueAtTime(1850 + vel * 850, now);
        filter.Q.setValueAtTime(0.9, now);
        addOsc('sawtooth', freq * 0.994, 0.24);
        addOsc('sawtooth', freq * 1.006, 0.24);
        addOsc('triangle', freq * 2, 0.14);
        env.gain.linearRampToValueAtTime(vel * 0.19, now + 0.16);
        releaseSec = 0.58;
        break;

      case 'analog-lead':
        filter.frequency.setValueAtTime(2600 + vel * 2200, now);
        filter.frequency.exponentialRampToValueAtTime(1200, now + 0.35);
        filter.Q.setValueAtTime(2.8, now);
        addOsc('sawtooth', freq, 0.42);
        addOsc('square', freq * 1.003, 0.2);
        env.gain.linearRampToValueAtTime(vel * 0.21, now + 0.01);
        env.gain.exponentialRampToValueAtTime(vel * 0.14, now + 0.45);
        releaseSec = 0.18;
        break;

      case 'soft-bell':
        filter.frequency.setValueAtTime(4200, now);
        filter.Q.setValueAtTime(0.8, now);
        addOsc('sine', freq, 0.72);
        addOsc('sine', freq * 2.0, 0.28);
        addOsc('sine', freq * 3.01, 0.11);
        env.gain.linearRampToValueAtTime(vel * 0.24, now + 0.006);
        env.gain.exponentialRampToValueAtTime(vel * 0.05, now + 0.95);
        releaseSec = 0.45;
        break;

      case 'vinyl-drift':
        filter.frequency.setValueAtTime(1450 + vel * 700, now);
        filter.Q.setValueAtTime(2.2, now);
        addOsc('triangle', freq * 0.995, 0.34);
        addOsc('sine', freq * 1.5, 0.24);
        addOsc('sine', freq * 2.005, 0.18);
        env.gain.linearRampToValueAtTime(vel * 0.19, now + 0.22);
        releaseSec = 0.65;
        break;

      default:
        // 'warm-ep'
        filter.frequency.setValueAtTime(2100 + vel * 1100, now);
        filter.frequency.exponentialRampToValueAtTime(860, now + 0.65);
        filter.Q.setValueAtTime(0.95, now);
        addOsc('triangle', freq, 0.7);
        addOsc('sine', freq * 2, 0.24);
        env.gain.linearRampToValueAtTime(vel * 0.25, now + 0.01);
        env.gain.exponentialRampToValueAtTime(vel * 0.1, now + 0.6);
        releaseSec = 0.24;
        break;
    }

    filter.connect(env);
    // A future note-off cannot use env.gain.value: that is the gain at
    // scheduling time, often 1 before the voice even starts. Fade a separate
    // unity stage so attack/decay stay continuous even during early release.
    const tail = ctx.createGain();
    env.connect(tail);
    tail.connect(dest);
    for (const o of oscs) o.start(now);

    let stopped = false;
    const stopAt = (tEnd, rel) => {
      if (stopped) return;
      stopped = true;
      try {
        tail.gain.setValueAtTime(1, tEnd);
        tail.gain.exponentialRampToValueAtTime(0.0001, tEnd + rel);
        for (const o of oscs) o.stop(tEnd + rel + 0.03);
      } catch {
        // already stopped
      }
    };

    return {
      release: (immediate = false) => stopAt(ctx.currentTime, immediate ? 0.02 : releaseSec),
      scheduleRelease: (endTime) => stopAt(endTime, Math.min(0.28, releaseSec)),
    };
  }
}
