/**
 * Phaser — Authoritative Lookahead Step Sequencer (sequencer-engine.js)
 * Zero-dependency Web Audio clock-driven 16-step multi-track sequencer:
 *  - Uses AudioContext.currentTime lookahead scheduling (25ms tick / 100ms lookahead)
 *  - Independent of UI requestAnimationFrame rate
 *  - 5 musical tracks (Kick, Snare, Hat, Perc, Synth/Bass), step accents (0/1/2),
 *    Mute/Solo, Swing (0–60%), Pattern Length (8/12/16), Undo history (25 steps),
 *    and real MIDI note extraction for DAW export.
 */

export const DEFAULT_SEQ_TRACKS = Object.freeze([
  { id: 'kick', name: 'Kick', kind: 'drum', drumId: 'kick', midiNote: 36, channel: 9 },
  { id: 'snare', name: 'Snare', kind: 'drum', drumId: 'snare', midiNote: 38, channel: 9 },
  { id: 'hat', name: 'Hi-Hat', kind: 'drum', drumId: 'hat-closed', midiNote: 42, channel: 9 },
  { id: 'perc', name: 'Clap / Rim', kind: 'drum', drumId: 'clap', midiNote: 39, channel: 9 },
  { id: 'bass', name: 'Bass / Motif', kind: 'melodic', instrumentId: 'upright-bass', midiNote: 48, channel: 1 },
]);

export function createDefaultSequencerState() {
  return {
    length: 16,
    swing: 12, // 0..60%
    tracks: [
      {
        ...DEFAULT_SEQ_TRACKS[0],
        muted: false,
        solo: false,
        steps: [2, 0, 0, 0, 0, 0, 1, 0, 2, 0, 0, 0, 0, 0, 1, 0],
        notes: Array(16).fill(36),
      },
      {
        ...DEFAULT_SEQ_TRACKS[1],
        muted: false,
        solo: false,
        steps: [0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1],
        notes: Array(16).fill(38),
      },
      {
        ...DEFAULT_SEQ_TRACKS[2],
        muted: false,
        solo: false,
        steps: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 2, 0],
        notes: Array(16).fill(42),
      },
      {
        ...DEFAULT_SEQ_TRACKS[3],
        muted: false,
        solo: false,
        steps: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
        notes: Array(16).fill(39),
      },
      {
        ...DEFAULT_SEQ_TRACKS[4],
        muted: false,
        solo: false,
        steps: [2, 0, 0, 1, 0, 0, 1, 0, 2, 0, 0, 0, 1, 0, 1, 0],
        notes: [48, 48, 48, 52, 48, 48, 55, 48, 45, 45, 45, 45, 52, 48, 50, 48],
      },
    ],
  };
}

export function cloneSequencerState(state) {
  return {
    length: Number(state?.length) || 16,
    swing: Number(state?.swing ?? 0),
    tracks: (state?.tracks || createDefaultSequencerState().tracks).map((t) => ({
      ...t,
      steps: Array.isArray(t.steps) ? [...t.steps] : Array(16).fill(0),
      notes: Array.isArray(t.notes) ? [...t.notes] : Array(16).fill(t.midiNote || 48),
    })),
  };
}

export class SequencerEngine {
  constructor(callbacks = {}) {
    this.onStepVisual = callbacks.onStepVisual || (() => {});
    this.onTriggerEvent = callbacks.onTriggerEvent || (() => {});
    this.onStateChange = callbacks.onStateChange || (() => {});

    this.audioCtx = null;
    this.instruments = null;
    this.getBpm = () => 92;
    this.getRootMidi = () => 48;

    this.state = createDefaultSequencerState();
    this.undoStack = [];
    this.maxUndo = 25;

    this.isPlaying = false;
    this.currentStep = 0;
    this.nextNoteTime = 0;
    this.timerId = null;
    this.visualTimers = [];
  }

  attach({ audioCtx, instruments, getBpm, getRootMidi }) {
    this.audioCtx = audioCtx;
    this.instruments = instruments;
    if (getBpm) this.getBpm = getBpm;
    if (getRootMidi) this.getRootMidi = getRootMidi;
  }

  setState(nextState, pushHistory = false) {
    if (pushHistory) this._pushUndo();
    this.state = cloneSequencerState(nextState);
    this.onStateChange(this.state);
  }

  _pushUndo() {
    this.undoStack.push(cloneSequencerState(this.state));
    if (this.undoStack.length > this.maxUndo) {
      this.undoStack.shift();
    }
  }

  canUndo() {
    return this.undoStack.length > 0;
  }

  undo() {
    if (!this.undoStack.length) return false;
    this.state = this.undoStack.pop();
    this.onStateChange(this.state);
    return true;
  }

  cycleStep(trackIndex, stepIndex) {
    const track = this.state.tracks[trackIndex];
    if (!track || stepIndex < 0 || stepIndex >= 16) return;
    this._pushUndo();
    // 0 (off) -> 1 (normal) -> 2 (accent) -> 0
    const nextVal = (Number(track.steps[stepIndex] || 0) + 1) % 3;
    track.steps[stepIndex] = nextVal;
    if (nextVal > 0 && this.instruments) {
      this._auditionTrackStep(track, stepIndex, nextVal);
    }
    this.onStateChange(this.state);
  }

  toggleMute(trackIndex) {
    const track = this.state.tracks[trackIndex];
    if (!track) return;
    this._pushUndo();
    track.muted = !track.muted;
    this.onStateChange(this.state);
  }

  toggleSolo(trackIndex) {
    const track = this.state.tracks[trackIndex];
    if (!track) return;
    this._pushUndo();
    track.solo = !track.solo;
    this.onStateChange(this.state);
  }

  setSwing(pct) {
    this.state.swing = Math.max(0, Math.min(60, Math.round(Number(pct) || 0)));
    this.onStateChange(this.state);
  }

  setLength(len) {
    const valid = len === 8 || len === 12 ? len : 16;
    this._pushUndo();
    this.state.length = valid;
    if (this.currentStep >= valid) this.currentStep = 0;
    this.onStateChange(this.state);
  }

  clearPattern() {
    this._pushUndo();
    for (const t of this.state.tracks) {
      t.steps = Array(16).fill(0);
    }
    this.onStateChange(this.state);
  }

  _auditionTrackStep(track, stepIdx, level) {
    if (!this.instruments || !this.instruments.initialized) return;
    const vel = level === 2 ? 116 : 86;
    if (track.kind === 'drum') {
      this.instruments.triggerDrum(track.drumId, vel);
    } else {
      const note = track.notes?.[stepIdx] ?? track.midiNote ?? this.getRootMidi();
      this.instruments.noteOn(note, vel, {
        instrumentId: track.instrumentId || 'upright-bass',
        durationSec: 0.22,
      });
    }
  }

  start() {
    if (!this.audioCtx || !this.instruments) return;
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.currentStep = 0;
    this.nextNoteTime = this.audioCtx.currentTime + 0.04;
    this.timerId = setInterval(() => this._scheduler(), 25);
    this.onStateChange(this.state);
  }

  stop() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const tid of this.visualTimers) clearTimeout(tid);
    this.visualTimers = [];
    this.onStepVisual(-1);
    this.onStateChange(this.state);
  }

  _scheduler() {
    if (!this.isPlaying || !this.audioCtx) return;
    const scheduleAheadSec = 0.1;
    while (this.nextNoteTime < this.audioCtx.currentTime + scheduleAheadSec) {
      this._scheduleStep(this.currentStep, this.nextNoteTime);
      this._advanceStep();
    }
  }

  _advanceStep() {
    const bpm = Math.max(40, Math.min(220, Number(this.getBpm()) || 92));
    const sixteenthSec = 60 / bpm / 4;
    const swingRatio = (this.state.swing || 0) / 100;
    // Odd-indexed 16ths get delayed by swing, even steps shorten symmetrically so bar length stays exact
    const swingDelta = sixteenthSec * swingRatio * 0.45;
    const stepDur = this.currentStep % 2 === 0 ? sixteenthSec + swingDelta : sixteenthSec - swingDelta;
    this.nextNoteTime += Math.max(0.035, stepDur);

    const len = this.state.length || 16;
    this.currentStep = (this.currentStep + 1) % len;
  }

  _scheduleStep(stepIdx, atTime) {
    const tracks = this.state.tracks;
    const anySolo = tracks.some((t) => t.solo);
    const bpm = Math.max(40, Math.min(220, Number(this.getBpm()) || 92));
    const stepDur = 60 / bpm / 4;
    let stepEnergy = 0;

    for (const track of tracks) {
      const audible = anySolo ? track.solo : !track.muted;
      if (!audible) continue;
      const level = Number(track.steps[stepIdx] || 0);
      if (level <= 0) continue;

      const vel = level === 2 ? 116 : 82;
      stepEnergy = Math.max(stepEnergy, vel / 127);

      if (track.kind === 'drum') {
        this.instruments.triggerDrum(track.drumId, vel, atTime);
      } else {
        const midi = track.notes?.[stepIdx] ?? track.midiNote ?? this.getRootMidi();
        this.instruments.noteOn(midi, vel, {
          instrumentId: track.instrumentId || 'upright-bass',
          atTime,
          durationSec: Math.max(0.08, stepDur * 1.45),
        });
      }
    }

    const delayMs = Math.max(0, Math.round((atTime - this.audioCtx.currentTime) * 1000));
    const vt = setTimeout(() => {
      if (!this.isPlaying) return;
      this.onStepVisual(stepIdx);
      if (stepEnergy > 0) {
        this.onTriggerEvent({ stepIdx, energy: stepEnergy });
      }
    }, delayMs);
    this.visualTimers.push(vt);
    if (this.visualTimers.length > 32) this.visualTimers.shift();
  }

  /**
   * Converts the active multi-track pattern (repeated across 4 bars) into real MIDI note events.
   */
  toMidiNoteEvents(bars = 4) {
    const ppq = 480;
    const stepTicks = ppq / 4; // 120 ticks per 16th
    const len = this.state.length || 16;
    const swingTicks = Math.round(stepTicks * ((this.state.swing || 0) / 100) * 0.45);
    const tracks = this.state.tracks;
    const anySolo = tracks.some((t) => t.solo);
    const events = [];

    for (let bar = 0; bar < bars; bar++) {
      const barBaseTick = bar * len * stepTicks;
      for (let s = 0; s < len; s++) {
        const swingOffset = s % 2 === 1 ? swingTicks : 0;
        const startTick = barBaseTick + s * stepTicks + swingOffset;
        for (const track of tracks) {
          const audible = anySolo ? track.solo : !track.muted;
          if (!audible) continue;
          const level = Number(track.steps[s] || 0);
          if (level <= 0) continue;
          const midi = track.kind === 'drum' ? track.midiNote : track.notes?.[s] ?? track.midiNote ?? 48;
          events.push({
            startTick,
            endTick: startTick + (track.kind === 'drum' ? 75 : 150),
            midi,
            velocity: level === 2 ? 114 : 84,
            channel: track.channel ?? (track.kind === 'drum' ? 9 : 1),
          });
        }
      }
    }
    return events;
  }
}
