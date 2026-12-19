/**
 * Phaser — Phase 2 Capture, 4-Layer Overdub & Web MIDI Engine (capture-engine.js)
 * Zero-dependency Web Audio & Web MIDI layer:
 *  - Device enumeration (USB audio interfaces + mobile microphones)
 *  - Raw audio flags (echoCancellation: false, noiseSuppression: false, autoGainControl: false)
 *  - Platform MIME negotiation: iOS (audio/mp4) & Android (audio/webm;codecs=opus)
 *  - Explicit iOS AudioContext user-gesture unlock
 *  - 4-layer synchronized playback & latency-compensated overdub recording with optional count-in
 *  - Live Web MIDI API support (Numark & USB-C class-compliant controllers: live chord steering,
 *    CC parameter mapping, hot-plug detection, and universal MIDI Learn)
 */

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const RAW_AUDIO_FLAGS = Object.freeze({
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
});

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi) {
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${octave}`;
}

export function freqToPitchInfo(freq) {
  if (!freq || freq < 55 || freq > 1200) {
    return { frequency: 0, midi: null, noteName: '--', cents: 0 };
  }
  const exactMidi = 69 + 12 * Math.log2(freq / 440);
  const midi = Math.round(exactMidi);
  const cents = Math.round((exactMidi - midi) * 100);
  return { frequency: freq, midi, noteName: midiToNoteName(midi), cents };
}

export function detectPreferredMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return 'audio/wav';
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const candidates = isIOS
    ? ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']
    : ['audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm'];

  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'audio/wav';
}

/**
 * Expands 1..N live held MIDI notes into a clean 4-voice chord array for the Messina harmonizer.
 */
export function buildFourVoiceMidiFromHeld(heldSet) {
  const sorted = Array.from(heldSet).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  if (sorted.length === 1) {
    const r = sorted[0];
    return [r, r + 4, r + 7, r + 12];
  }
  if (sorted.length === 2) {
    return [sorted[0], sorted[1], sorted[0] + 12, sorted[1] + 12];
  }
  if (sorted.length === 3) {
    return [sorted[0], sorted[1], sorted[2], sorted[0] + 12];
  }
  return sorted.slice(0, 4);
}

export class CaptureEngine {
  constructor(callbacks = {}) {
    this.onTelemetry = callbacks.onTelemetry || (() => {});
    this.onDevicesChanged = callbacks.onDevicesChanged || (() => {});
    this.onStateChange = callbacks.onStateChange || (() => {});
    this.onError = callbacks.onError || (() => {});
    this.onMidiDevicesChanged = callbacks.onMidiDevicesChanged || (() => {});
    this.onMidiEvent = callbacks.onMidiEvent || (() => {});

    this.audioCtx = null;
    this.workletNode = null;
    this.analyser = null;
    this.sourceNode = null;
    this.silentInputNode = null;
    this.mediaStream = null;
    this.mediaRecorder = null;
    this.compressedChunks = [];

    this.isUnlocked = false;
    this.isRecording = false;
    this.isCountingIn = false;
    this.selectedDeviceId = 'default';
    this.selectedDeviceLabel = 'Default Microphone (Raw)';
    this.preferredMimeType = detectPreferredMimeType();

    // Lossless Wet + Dry PCM recording chunks from AudioWorklet
    this.pcmChunks = [];
    this.totalPcmSamples = 0;
    this.dryPcmChunks = [];
    this.totalDryPcmSamples = 0;
    this.recordStartMs = 0;
    this.takeSequence = 0;
    this.countInSequence = 0;

    // Hummed melody YIN note extractor during recording
    this.capturedNotes = [];
    this.activeNote = null;

    // Synchronized 4-layer playback state
    this.activeLayerSources = []; // [{ index, source, gainNode }]
    this.isPlaying = false;
    this.countInTimers = [];

    // Web MIDI API state (Numark & USB-C class-compliant controllers)
    this.midiAccess = null;
    this.midiConnected = false;
    this.midiInputs = [];
    this.heldMidiNotes = new Set();

    // Built-in polyphonic Web Audio MIDI synth voices (Map<midi, { oscs, gain, filter }>)
    this.activeSynthVoices = new Map();

    // Current DSP parameters (Messina bypassed by default per human-first capture spec)
    this.dspParams = {
      harmonizerEnabled: false,
      harmonyMix: 0.52,
      formantHz: 1150,
      warbleAmount: 0.16,
      voiceSpread: 0.65,
      monitorEnabled: false,
    };
  }

  get sampleRate() {
    return this.audioCtx ? this.audioCtx.sampleRate : 48000;
  }

  /**
   * Explicit user-gesture unlock required for iOS Safari AudioContext & AudioWorklet.
   */
  async unlockAudio({ capture = true } = {}) {
    // Playback must work even in file viewers without AudioWorklet.
    if (!this.unlocking) this.unlocking = this._unlockAudio().finally(() => { this.unlocking = null; });
    const info = await this.unlocking;
    if (capture && !this.workletNode) {
      if (!this.loadingDSP) this.loadingDSP = this._loadDSP().finally(() => { this.loadingDSP = null; });
      await this.loadingDSP;
    }
    return info;
  }

  async _unlockAudio() {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('Web Audio API is not supported in this browser.');
      }
      this.audioCtx = new AudioCtx({ latencyHint: 'interactive' });
      this.audioCtx.onstatechange = () => {
        if (!this.audioCtx) return;
        const st = this.audioCtx.state;
        this.onStateChange({ audioState: st, unlocked: st === 'running' });
      };
    }

    if (this.audioCtx.state === 'suspended' || this.audioCtx.state === 'interrupted') {
      await this.audioCtx.resume();
    }

    if (!this.analyser) {
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.78;

      this.analyser.connect(this.audioCtx.destination);
      if (navigator.mediaDevices?.addEventListener) {
        this._onDeviceChangeBound = () => this.enumerateAudioInputs();
        navigator.mediaDevices.addEventListener('devicechange', this._onDeviceChangeBound);
      }
      void this.enumerateAudioInputs();
    }
    this.isUnlocked = true;
    this.onStateChange({ unlocked: true, sampleRate: this.sampleRate });
    return { sampleRate: this.sampleRate, mimeType: this.preferredMimeType };
  }

  async _loadDSP() {
    if (!this.workletNode) {
      if (!this.audioCtx.audioWorklet) {
        throw new Error('AudioWorklet requires a secure HTTPS or localhost context.');
      }
      try {
        await this.audioCtx.audioWorklet.addModule('/js/dsp-worklet.js');
      } catch {
        throw new Error('Recording processor blocked. Open Phaser over HTTPS or localhost. Playback is still available.');
      }

      this.workletNode = new AudioWorkletNode(this.audioCtx, 'phaser-dsp-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      });

      this.workletNode.connect(this.analyser);

      // Keep-alive silent oscillator so Safari keeps AudioWorklet process() running cleanly
      this.silentInputNode = this.audioCtx.createGain();
      this.silentInputNode.gain.value = 0;
      const constantOsc = this.audioCtx.createOscillator();
      constantOsc.connect(this.silentInputNode);
      this.silentInputNode.connect(this.workletNode);
      constantOsc.start();

      this.workletNode.port.onmessage = (event) => this._handleWorkletMessage(event.data);
      this.workletNode.port.postMessage({ type: 'set-params', ...this.dspParams });
      if (this.lastChord) this.workletNode.port.postMessage(this.lastChord);
    }

  }

  /**
   * Connects Web MIDI API (Numark controllers, USB-C keyboards, class-compliant MIDI hardware).
   */
  async connectMidi() {
    if (typeof navigator === 'undefined' || typeof navigator.requestMIDIAccess !== 'function') {
      throw new Error('Web MIDI API is not supported in this browser (try Chrome, Edge, or Desktop Safari with MIDI).');
    }

    const access = await navigator.requestMIDIAccess({ sysex: false });
    this.midiAccess = access;
    this.midiConnected = true;

    const bindInputs = () => {
      this.midiInputs = [];
      for (const input of access.inputs.values()) {
        this.midiInputs.push({
          id: input.id,
          name: input.name || 'USB MIDI Controller',
          manufacturer: input.manufacturer || '',
          state: input.state,
        });
        input.onmidimessage = (evt) => this._handleMidiMessage(evt, input.name || 'MIDI');
      }
      this.onMidiDevicesChanged([...this.midiInputs]);
    };

    access.onstatechange = () => bindInputs();
    bindInputs();
    return [...this.midiInputs];
  }

  _handleMidiMessage(event, deviceName) {
    const data = event.data;
    if (!data || data.length < 2) return;

    const status = data[0] & 0xf0;
    const channel = (data[0] & 0x0f) + 1;
    const d1 = data[1];
    const d2 = data.length > 2 ? data[2] : 0;

    // Note On (velocity > 0)
    if (status === 0x90 && d2 > 0) {
      this.heldMidiNotes.add(d1);
      const chordMidi = buildFourVoiceMidiFromHeld(this.heldMidiNotes);
      this.onMidiEvent({
        kind: 'note-on',
        deviceName,
        channel,
        note: d1,
        noteName: midiToNoteName(d1),
        velocity: d2,
        chordMidi,
        chordFreqs: chordMidi ? chordMidi.map(midiToFreq) : null,
      });
      return;
    }

    // Note Off (or Note On vel 0)
    if (status === 0x80 || (status === 0x90 && d2 === 0)) {
      this.heldMidiNotes.delete(d1);
      this.onMidiEvent({
        kind: 'note-off',
        deviceName,
        channel,
        note: d1,
        noteName: midiToNoteName(d1),
        heldCount: this.heldMidiNotes.size,
      });
      return;
    }

    // Control Change (Numark faders, knobs, crossfader, filter dials)
    if (status === 0xb0) {
      this.onMidiEvent({
        kind: 'cc',
        deviceName,
        channel,
        cc: d1,
        value: d2,
        norm: d2 / 127,
      });
      return;
    }

    // Pitch Bend (expressive tape warble / pitch modulation)
    if (status === 0xe0) {
      const bend14 = ((d2 << 7) | d1) - 8192;
      this.onMidiEvent({
        kind: 'pitch-bend',
        deviceName,
        channel,
        norm: bend14 / 8192,
      });
    }
  }

  /**
   * Plays a polyphonic note on the built-in Web Audio MIDI synth (Warm EP, Choir Pad, Soft Bell).
   * Routed cleanly through AnalyserNode so played notes animate live on Lumen.
   */
  playMidiSynthNote(midi, velocity = 96, timbre = 'warm-ep') {
    if (!this.audioCtx || !this.analyser || timbre === 'steer-only') return;
    this.stopMidiSynthNote(midi, true);

    const now = this.audioCtx.currentTime;
    const freq = midiToFreq(midi);
    const velGain = Math.max(0.08, Math.min(1, velocity / 127)) * 0.2;

    const filter = this.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    const env = this.audioCtx.createGain();
    env.gain.setValueAtTime(0.0001, now);

    const oscs = [];

    if (timbre === 'choir-pad') {
      filter.frequency.setValueAtTime(1350, now);
      filter.Q.setValueAtTime(1.4, now);
      const o1 = this.audioCtx.createOscillator();
      const o2 = this.audioCtx.createOscillator();
      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(freq * 0.997, now);
      o2.frequency.setValueAtTime(freq * 1.003, now);
      o1.connect(filter);
      o2.connect(filter);
      oscs.push(o1, o2);
      env.gain.linearRampToValueAtTime(velGain * 0.85, now + 0.085);
    } else if (timbre === 'soft-bell') {
      filter.frequency.setValueAtTime(3200, now);
      filter.Q.setValueAtTime(0.8, now);
      const o1 = this.audioCtx.createOscillator();
      const o2 = this.audioCtx.createOscillator();
      const g2 = this.audioCtx.createGain();
      o1.type = 'sine';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(freq, now);
      o2.frequency.setValueAtTime(freq * 2.0, now);
      g2.gain.setValueAtTime(0.32, now);
      o1.connect(filter);
      o2.connect(g2);
      g2.connect(filter);
      oscs.push(o1, o2);
      env.gain.linearRampToValueAtTime(velGain * 1.05, now + 0.008);
      env.gain.exponentialRampToValueAtTime(velGain * 0.32, now + 0.45);
    } else {
      // 'warm-ep' (default studio electric piano)
      filter.frequency.setValueAtTime(2100, now);
      filter.frequency.exponentialRampToValueAtTime(880, now + 0.65);
      filter.Q.setValueAtTime(0.9, now);
      const o1 = this.audioCtx.createOscillator();
      const o2 = this.audioCtx.createOscillator();
      const g2 = this.audioCtx.createGain();
      o1.type = 'triangle';
      o2.type = 'sine';
      o1.frequency.setValueAtTime(freq, now);
      o2.frequency.setValueAtTime(freq * 2, now);
      g2.gain.setValueAtTime(0.24, now);
      o1.connect(filter);
      o2.connect(g2);
      g2.connect(filter);
      oscs.push(o1, o2);
      env.gain.linearRampToValueAtTime(velGain, now + 0.012);
      env.gain.exponentialRampToValueAtTime(velGain * 0.42, now + 0.55);
    }

    filter.connect(env);
    env.connect(this.analyser);
    for (const o of oscs) o.start(now);

    this.activeSynthVoices.set(midi, { oscs, env, filter });
  }

  stopMidiSynthNote(midi, immediate = false) {
    const voice = this.activeSynthVoices.get(midi);
    if (!voice || !this.audioCtx) return;
    this.activeSynthVoices.delete(midi);

    const now = this.audioCtx.currentTime;
    const rel = immediate ? 0.02 : 0.18;
    try {
      voice.env.gain.cancelScheduledValues(now);
      voice.env.gain.setValueAtTime(Math.max(0.0001, voice.env.gain.value), now);
      voice.env.gain.exponentialRampToValueAtTime(0.0001, now + rel);
      for (const o of voice.oscs) {
        o.stop(now + rel + 0.02);
      }
    } catch {
      // already stopped
    }
  }

  releaseAllMidiSynthNotes() {
    for (const midi of Array.from(this.activeSynthVoices.keys())) {
      this.stopMidiSynthNote(midi, false);
    }
  }

  async enumerateAudioInputs() {
    const devices = [];
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      try {
        const list = await navigator.mediaDevices.enumerateDevices();
        let micIndex = 1;
        for (const d of list) {
          if (d.kind === 'audioinput') {
            devices.push({
              deviceId: d.deviceId || 'default',
              label: d.label || `Audio Input ${micIndex++} (Grant mic access for name)`,
            });
          }
        }
      } catch (err) {
        this.onError(`Could not enumerate audio inputs: ${err.message}`);
      }
    }
    this.onDevicesChanged(devices);
    return devices;
  }

  async requestMic(deviceId = this.selectedDeviceId) {
    const policy = document.permissionsPolicy || document.featurePolicy;
    if (policy?.allowsFeature?.('microphone') === false) {
      throw new Error('This page blocks microphone access. Open Phaser directly in Chrome. If still blocked, this host does not allow recording.');
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone unavailable. Open the HTTPS link directly in Chrome.');
    }

    const audioConstraints = {
      ...RAW_AUDIO_FLAGS,
      channelCount: { ideal: 1 },
      sampleRate: { ideal: 48000 },
    };

    if (deviceId && deviceId !== 'default') {
      audioConstraints.deviceId = { exact: deviceId };
    }

    try {
      return await navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
    } catch (error) {
      if (['NotAllowedError','SecurityError','PermissionDeniedError'].includes(error.name) ||
          /access denied|permission denied/i.test(error.message)) {
        throw new Error('Microphone blocked. Open in Chrome, allow Microphone in site permissions and Android Settings → Apps → Chrome → Permissions, then retry Record.');
      }
      if (error.name === 'NotReadableError') throw new Error('Microphone busy. Close other audio apps and retry Record.');
      if (error.name === 'NotFoundError') throw new Error('Microphone not found. Select the default input and retry.');
      throw error;
    }
  }

  async connectInputDevice(deviceId = this.selectedDeviceId, deviceLabel = '', cancelled = () => false) {
    if (deviceId === 'seed-voice') {
      this.selectedDeviceId = deviceId;
      this._disconnectMic();
      this.selectedDeviceLabel = 'Internal Vocal Reference (CC0-1.0 DSP)';
      return { mode: 'seed-voice', label: this.selectedDeviceLabel };
    }

    // Ask in the button gesture, before asynchronous worklet loading.
    const stream = await this.requestMic(deviceId);
    try {
      if (!cancelled()) await this.unlockAudio();
      if (cancelled()) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      this._disconnectMic();
      this.sourceNode = this.audioCtx.createMediaStreamSource(stream);
      this.sourceNode.connect(this.workletNode);
    } catch (error) {
      stream.getTracks().forEach(track => track.stop());
      this.sourceNode = null;
      throw error;
    }
    this.selectedDeviceId = deviceId;
    if (deviceLabel) this.selectedDeviceLabel = deviceLabel;
    this.mediaStream = stream;
    const track = stream.getAudioTracks()[0];
    if (track && track.label) {
      this.selectedDeviceLabel = track.label;
    }
    this.inputTrack = track;
    this.trackEnded = () => {
      if (this.inputTrack !== track) return;
      this._disconnectMic();
      if (this.isRecording && !this._autoSeedDuringRec) this.abortRecording();
      this.onError('Microphone disconnected. Existing layer preserved.');
    };
    track?.addEventListener('ended', this.trackEnded);

    await this.enumerateAudioInputs();

    return {
      mode: 'microphone',
      label: this.selectedDeviceLabel,
      settings: track && track.getSettings ? track.getSettings() : {},
    };
  }

  _disconnectMic() {
    this.inputTrack?.removeEventListener('ended', this.trackEnded);
    this.inputTrack = null;
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // already disconnected
      }
      this.sourceNode = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
  }

  setDspParams(partial) {
    this.dspParams = { ...this.dspParams, ...partial };
    if (this.workletNode) {
      this.workletNode.port.postMessage({ type: 'set-params', ...this.dspParams });
    }
  }

  setMonitorEnabled(enabled) {
    this.setDspParams({ monitorEnabled: Boolean(enabled) });
  }

  setHarmonizerChord(freqs, rootFreq, pulse = false) {
    this.lastChord = { type: 'set-chord', freqs, rootFreq, pulse: false };
    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'set-chord',
        freqs,
        rootFreq,
        pulse,
      });
    }
  }

  setSeedTone({ active, mode, freq }) {
    if (this.workletNode) {
      this.workletNode.port.postMessage({
        type: 'set-seed',
        active,
        mode,
        freq,
      });
    }
  }

  /**
   * Plays a clean acoustic woodblock count-in click (4 beats) before overdubbing.
   */
  async playCountIn(bpm = 92, onBeat = () => {}) {
    this.cancelCountIn();
    const generation = this.countInSequence;
    await this.unlockAudio();
    if (generation !== this.countInSequence) return false;
    this.isCountingIn = true;

    const beatSec = 60 / Math.max(40, Math.min(220, bpm));
    const now = this.audioCtx.currentTime + 0.04;

    return new Promise((resolve) => {
      this.resolveCountIn = resolve;
      this.countInClicks = [];
      for (let b = 0; b < 4; b++) {
        const t = now + b * beatSec;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(b === 0 ? 1180 : 860, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(b === 0 ? 0.24 : 0.16, t + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        this.countInClicks.push(osc);
        osc.start(t);
        osc.stop(t + 0.075);

        const delayMs = Math.max(0, Math.round((t - this.audioCtx.currentTime) * 1000));
        const timer = setTimeout(() => {
          if (this.isCountingIn) onBeat(b + 1);
        }, delayMs);
        this.countInTimers.push(timer);
      }

      const endDelayMs = Math.max(0, Math.round((now + 4 * beatSec - this.audioCtx.currentTime) * 1000));
      const endTimer = setTimeout(() => {
        const completed = this.isCountingIn;
        this.isCountingIn = false;
        this.resolveCountIn = null;
        this.countInClicks = [];
        resolve(completed);
      }, endDelayMs);
      this.countInTimers.push(endTimer);
    });
  }

  cancelCountIn() {
    this.countInSequence++;
    this.resolveCountIn?.(false);
    this.resolveCountIn = null;
    for (const click of this.countInClicks || []) click.disconnect();
    this.countInClicks = [];
    this.isCountingIn = false;
    for (const id of this.countInTimers) clearTimeout(id);
    this.countInTimers = [];
  }

  /**
   * Starts lossless PCM recording via AudioWorklet, optionally playing back backing overdub layers in sync.
   */
  async startRecording({ cancelled = () => false, backingLayers = [], playbackLayers = null, armedIndex = 0, seedMode = 'choir-hum' } = {}) {
    await this.unlockAudio();

    if (cancelled()) return;
    this._autoSeedDuringRec = this.selectedDeviceId === 'seed-voice';
    this.takeSeedMode = seedMode;
    this.usedHarmony = false;
    if (this._autoSeedDuringRec) {
      this.setSeedTone({ active: true, mode: seedMode });
    } else {
      if (this.inputTrack?.readyState !== 'live') {
        await this.connectInputDevice(this.selectedDeviceId);
        if (cancelled()) {
          this._disconnectMic();
          return;
        }
      }
      if (this.inputTrack?.readyState !== 'live') throw new Error('No live microphone. Retry recording.');
    }

    this.pcmChunks = [];
    this.totalPcmSamples = 0;
    this.dryPcmChunks = [];
    this.totalDryPcmSamples = 0;
    this.compressedChunks = [];
    this.capturedNotes = [];
    this.activeNote = null;

    const sourceLayers = Array.isArray(backingLayers) && backingLayers.length > 0
      ? backingLayers
      : Array.isArray(playbackLayers)
        ? playbackLayers
        : [];
    const prepared = this.prepareLayers(sourceLayers, armedIndex);
    // Shared AudioContext clock timestamp eliminates MessagePort jitter between backing playback and recording
    const syncLeadSec = 0.045;
    const syncStartAt = this.audioCtx.currentTime + syncLeadSec;
    this.recordStartMs = performance.now() + syncLeadSec * 1000;
    this.activeTakeId = ++this.takeSequence;
    this.expectedChunk = 0;
    this.invalidChunk = false;
    this.isRecording = true;

    if (prepared.size) {
      await this.playLayers(sourceLayers, {
        prepared, excludeIndex: armedIndex,
        startAt: syncStartAt,
        onEnded: () => {},
      });
    }

    if (!this.isRecording) throw new Error('Recording interrupted');
    this.workletNode.port.postMessage({
      type: 'set-recording', takeId: this.activeTakeId,
      active: true,
      startTime: syncStartAt,
      useSeedSource: this._autoSeedDuringRec,
    });

    if (!this._autoSeedDuringRec && this.mediaStream && typeof MediaRecorder !== 'undefined' && this.preferredMimeType !== 'audio/wav') {
      try {
        this.mediaRecorder = new MediaRecorder(this.mediaStream, {
          mimeType: this.preferredMimeType,
        });
        this.mediaRecorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) this.compressedChunks.push(e.data);
        };
        this.mediaRecorder.start(250);
      } catch {
        this.mediaRecorder = null;
      }
    }

    this.onStateChange({ recording: true });
    return { recordStartMs: this.recordStartMs, syncStartAt };
  }

  abortRecording() {
    this.isRecording = false;
    this.stopPlayback();
    this.workletNode?.port.postMessage({ type: 'set-recording', active: false, takeId: this.activeTakeId });
    this.activeTakeId = null;
    if (this._autoSeedDuringRec) this.setSeedTone({ active: false });
    this._autoSeedDuringRec = false;
    if (this.mediaRecorder?.state === 'recording') this.mediaRecorder.stop();
    this.mediaRecorder = null;
    this.pcmChunks = [];
    this.dryPcmChunks = [];
    this.onStateChange({ recording: false, captureAborted: true });
  }

  /**
   * Stops recording, trims optional overdub latency offset, and returns contiguous lossless Float32 PCM.
   */
  async stopRecording({ overdubOffsetMs = 0, isOverdub = false } = {}) {
    this.cancelCountIn();
    if (!this.isRecording) return null;
    const seedUsed = this._autoSeedDuringRec;
    this.isRecording = false;
    this.stopPlayback();

    // The final message follows every PCM chunk on this port. Timeout is failure only.
    const drained = new Promise(resolve => {
      const timer = setTimeout(() => resolve(false), 3000);
      this.finishDrain = valid => {
        clearTimeout(timer);
        resolve(valid);
      };
    });
    this.workletNode.port.postMessage({ type: 'set-recording', active: false, takeId: this.activeTakeId });
    if (this._autoSeedDuringRec) {
      this.setSeedTone({ active: false });
      this._autoSeedDuringRec = false;
    }

    let compressedBlob = null;
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      const mr = this.mediaRecorder;
      compressedBlob = await new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(fallbackTimer);
          resolve(
            this.compressedChunks.length
              ? new Blob(this.compressedChunks, { type: this.preferredMimeType })
              : null
          );
        };
        const fallbackTimer = setTimeout(finish, 400);
        mr.onstop = finish;
        try {
          mr.stop();
        } catch {
          finish();
        }
      });
    }
    this.mediaRecorder = null;

    const complete = await drained;
    this.finishDrain = null;
    this.activeTakeId = null;
    if (!complete) {
      this.onStateChange({ recording: false });
      throw new Error('Incomplete audio transfer. Previous layer preserved.');
    }
    this._closeActiveNote(performance.now() - this.recordStartMs);

    const rawMerged = new Float32Array(this.totalPcmSamples);
    let offset = 0;
    for (const chunk of this.pcmChunks) {
      rawMerged.set(chunk, offset);
      offset += chunk.length;
    }

    let rawDryMerged = null;
    if (this.totalDryPcmSamples > 0) {
      rawDryMerged = new Float32Array(this.totalDryPcmSamples);
      let dryOffset = 0;
      for (const chunk of this.dryPcmChunks) {
        rawDryMerged.set(chunk, dryOffset);
        dryOffset += chunk.length;
      }
    }

    // Apply identical head latency compensation trim on overdub layers (0–150ms)
    let mergedPcm = rawMerged;
    let mergedDryPcm = rawDryMerged;
    let appliedOffsetMs = 0;
    if (isOverdub && overdubOffsetMs > 0) {
      const trimSamples = Math.min(
        Math.max(0, rawMerged.length - Math.floor(this.sampleRate * 0.1)),
        Math.round((overdubOffsetMs / 1000) * this.sampleRate)
      );
      if (trimSamples > 0) {
        mergedPcm = rawMerged.slice(trimSamples);
        if (rawDryMerged && rawDryMerged.length > trimSamples) {
          mergedDryPcm = rawDryMerged.slice(trimSamples);
        }
        appliedOffsetMs = overdubOffsetMs;
      }
    }

    // Free transient chunk arrays promptly to conserve mobile RAM
    this.pcmChunks = [];
    this.dryPcmChunks = [];
    this.totalPcmSamples = 0;
    this.totalDryPcmSamples = 0;

    const durationMs = Math.round((mergedPcm.length / this.sampleRate) * 1000);
    this.onStateChange({ recording: false });

    return {
      pcmData: mergedPcm,
      dryPcmData: mergedDryPcm,
      pcmFloat32: mergedPcm,
      dryPcmFloat32: mergedDryPcm,
      sampleRate: this.sampleRate,
      channels: 1,
      seedUsed,
      seedMode: this.takeSeedMode,
      harmonizerApplied: this.usedHarmony,
      durationMs,
      offsetCompensatedMs: appliedOffsetMs,
      compressedBlob,
      mimeType: compressedBlob ? this.preferredMimeType : 'audio/wav',
      inputDeviceLabel: this.selectedDeviceLabel,
      hummedNotes: [...this.capturedNotes],
    };
  }

  // Copy large takes before choosing a downbeat, especially on slower phones.
  prepareLayers(layers, excludeIndex = -1) {
    const buffers = new Map();
    for (const layer of layers) {
      if (layer.index === excludeIndex || !layer.pcmFloat32?.length) continue;
      const buf = this.audioCtx.createBuffer(1, layer.pcmFloat32.length, layer.sampleRate || this.sampleRate);
      buf.getChannelData(0).set(layer.pcmFloat32);
      buffers.set(layer, buf);
    }
    return buffers;
  }

  /**
   * Plays all active layers synchronously with per-layer Mute, Solo, and Gain routing.
   * Returns true if at least one populated layer started playing, false otherwise.
   */
  async playLayers(layers, optionsOrOnEnded = {}) {
    const opts =
      typeof optionsOrOnEnded === 'function'
        ? { onEnded: optionsOrOnEnded }
        : optionsOrOnEnded || {};
    const { excludeIndex = -1, startAt = null, onEnded = () => {} } = opts;

    if (!this.isUnlocked) await this.unlockAudio({ capture: false });
    this.stopPlayback();

    const prepared = opts.prepared ?? this.prepareLayers(layers, excludeIndex);
    const anySolo = layers.some(
      (l) => l.solo && l.pcmFloat32 && l.pcmFloat32.length > 0 && l.index !== excludeIndex
    );
    const now = this.audioCtx.currentTime;
    const scheduledStart =
      typeof startAt === 'number' && startAt > now ? startAt : now + 0.03;
    let longestDuration = 0;
    let longestSource = null;

    for (const layer of layers) {
      if (layer.index === excludeIndex) continue;
      if (!layer.pcmFloat32 || layer.pcmFloat32.length === 0) continue;

      const buf = prepared.get(layer);
      const src = this.audioCtx.createBufferSource();
      src.buffer = buf;

      const gainNode = this.audioCtx.createGain();
      const audible = anySolo ? layer.solo : !layer.muted;
      const targetGain = audible ? Number(layer.gain ?? 0.85) : 0;
      gainNode.gain.setValueAtTime(targetGain, now);
      gainNode.gain.setValueAtTime(targetGain, scheduledStart);

      src.connect(gainNode);
      gainNode.connect(this.analyser);
      src.start(scheduledStart);

      this.activeLayerSources.push({ index: layer.index, source: src, gainNode });

      if (buf.duration > longestDuration) {
        longestDuration = buf.duration;
        longestSource = src;
      }
    }

    if (!longestSource) {
      this.isPlaying = false;
      onEnded();
      return false;
    }

    this.isPlaying = true;
    longestSource.onended = () => {
      if (this.activeLayerSources.some((item) => item.source === longestSource)) {
        this.isPlaying = false;
        this.activeLayerSources = [];
        onEnded();
      }
    };
    return true;
  }

  /**
   * Updates live Mute / Solo / Gain routing without interrupting active multi-layer playback.
   */
  updateLiveMix(layers) {
    if (!this.audioCtx || this.activeLayerSources.length === 0) return;
    const anySolo = layers.some((l) => l.solo && l.pcmFloat32 && l.pcmFloat32.length > 0);
    const now = this.audioCtx.currentTime;

    for (const nodeEntry of this.activeLayerSources) {
      const layer = layers.find((l) => l.index === nodeEntry.index);
      if (!layer) continue;
      const audible = anySolo ? layer.solo : !layer.muted;
      const targetGain = audible ? Number(layer.gain ?? 0.85) : 0;
      nodeEntry.gainNode.gain.setTargetAtTime(targetGain, now, 0.015);
    }
  }

  stopPlayback() {
    for (const entry of this.activeLayerSources) {
      entry.source.onended = null;
      try { entry.source.stop(); } catch { /* already stopped */ }
      try { entry.source.disconnect(); } catch { /* already disconnected */ }
      try { entry.gainNode.disconnect(); } catch { /* already disconnected */ }
    }
    this.activeLayerSources = [];
    this.isPlaying = false;
  }

  _handleWorkletMessage(msg) {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'pcm-chunk' || msg.type === 'record-complete') {
      if (this.activeTakeId == null || msg.takeId !== this.activeTakeId) return;
      if (msg.type === 'record-complete') {
        this.finishDrain?.(!this.invalidChunk && msg.chunks === this.expectedChunk &&
          msg.frames === this.totalPcmSamples && msg.frames === this.totalDryPcmSamples);
        return;
      }
      if (msg.sequence !== this.expectedChunk++ || !msg.samples ||
          msg.samples.length !== msg.drySamples?.length) {
        this.invalidChunk = true;
        return;
      }
      if (msg.harmonizerApplied) this.usedHarmony = true;
      const chunk = msg.samples instanceof Float32Array ? msg.samples : new Float32Array(msg.samples);
      this.pcmChunks.push(chunk);
      this.totalPcmSamples += chunk.length;

      if (msg.drySamples) {
        const dryChunk =
          msg.drySamples instanceof Float32Array ? msg.drySamples : new Float32Array(msg.drySamples);
        this.dryPcmChunks.push(dryChunk);
        this.totalDryPcmSamples += dryChunk.length;
      }
      return;
    }

    if (msg.type === 'telemetry') {
      const pitch = freqToPitchInfo(msg.frequency);
      const db =
        msg.rms > 1e-6 ? Math.max(-72, Math.round(20 * Math.log10(msg.rms) * 10) / 10) : -Infinity;

      if (this.isRecording) {
        const elapsedMs = Math.max(0, Math.round(performance.now() - this.recordStartMs));
        this._trackMelodyNote(pitch.midi, msg.clarity, msg.rms, elapsedMs);
      }

      this.onTelemetry({
        rms: msg.rms,
        db,
        envelope: msg.envelope,
        padPulse: msg.padPulse,
        clarity: msg.clarity,
        yinLocked: Boolean(msg.yinLocked),
        ...pitch,
      });
    }
  }

  _trackMelodyNote(midi, clarity, rms, elapsedMs) {
    const valid = midi !== null && clarity > 0.65 && rms > 0.014;
    if (!valid) {
      this._closeActiveNote(elapsedMs);
      return;
    }

    if (!this.activeNote) {
      this.activeNote = {
        midi,
        startMs: elapsedMs,
        velocity: Math.min(120, Math.max(52, Math.round(rms * 420))),
      };
    } else if (this.activeNote.midi !== midi) {
      this._closeActiveNote(elapsedMs);
      this.activeNote = {
        midi,
        startMs: elapsedMs,
        velocity: Math.min(120, Math.max(52, Math.round(rms * 420))),
      };
    }
  }

  _closeActiveNote(endMs) {
    if (!this.activeNote) return;
    const durationMs = endMs - this.activeNote.startMs;
    if (durationMs >= 110) {
      this.capturedNotes.push({
        midi: this.activeNote.midi,
        startMs: this.activeNote.startMs,
        durationMs,
        velocity: this.activeNote.velocity,
      });
    }
    this.activeNote = null;
  }
}
