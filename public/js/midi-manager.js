/**
 * Phaser — Standalone Web MIDI Controller & Learn Manager (midi-manager.js)
 * Zero-dependency Web MIDI controller engine independent of Messina:
 *  - Numark Mixtrack II starter profile (Ch 1 pad notes 93,94,95,96,86,87,88,100; Deck CC 24 & 25)
 *  - Universal MIDI Learn for notes, CCs, knobs, faders, pads, and relative/absolute/wraparound jogs
 *  - Incoming message verification monitor, smoothing, conflict handling, profile import/export & persistence
 *  - Strictly handles Note-On velocity 0 as Note-Off and releases held notes on disconnect
 */

import { midiToNoteName } from './capture-engine.js';

const STORAGE_KEY = 'phaser-midi-profile-v2';

export const MIDI_TARGETS = Object.freeze([
  { id: 'pad-1', label: 'Pad 1', kind: 'trigger' },
  { id: 'pad-2', label: 'Pad 2', kind: 'trigger' },
  { id: 'pad-3', label: 'Pad 3', kind: 'trigger' },
  { id: 'pad-4', label: 'Pad 4', kind: 'trigger' },
  { id: 'pad-5', label: 'Pad 5', kind: 'trigger' },
  { id: 'pad-6', label: 'Pad 6', kind: 'trigger' },
  { id: 'pad-7', label: 'Pad 7', kind: 'trigger' },
  { id: 'pad-8', label: 'Pad 8', kind: 'trigger' },
  { id: 'filter-cutoff', label: 'Tone Filter (Cutoff)', kind: 'continuous' },
  { id: 'delay-mix', label: 'Echo Delay Mix', kind: 'continuous' },
  { id: 'drive-amount', label: 'Tape Drive', kind: 'continuous' },
  { id: 'master-volume', label: 'Instrument Volume', kind: 'continuous' },
  { id: 'seq-swing', label: 'Sequencer Swing', kind: 'continuous' },
  { id: 'messina-mix', label: 'Messina Harmony Mix', kind: 'continuous' },
  { id: 'transport-rec', label: 'Record / Stop', kind: 'action' },
  { id: 'transport-play', label: 'Play / Stop Transport', kind: 'action' },
  { id: 'panic', label: 'Panic (All Notes Off)', kind: 'action' },
]);

export const JOG_ENCODING_MODES = Object.freeze([
  { id: 'auto', label: 'Auto Detect' },
  { id: 'absolute', label: 'Absolute (0–127)' },
  { id: 'relative-twos', label: 'Relative Jog (1 / 127)' },
  { id: 'relative-offset', label: 'Relative Offset (63 / 65)' },
  { id: 'wraparound', label: 'Wraparound Ring (0–127)' },
]);

export function createNumarkMixtrackIIProfile() {
  return {
    name: 'Numark Mixtrack II Starter',
    version: 2,
    smoothing: 0.35,
    mappings: [
      { id: 'm-pad-1', target: 'pad-1', msgType: 'note', channel: 1, code: 93, encoding: 'absolute', label: 'Deck A Pad 1' },
      { id: 'm-pad-2', target: 'pad-2', msgType: 'note', channel: 1, code: 94, encoding: 'absolute', label: 'Deck A Pad 2' },
      { id: 'm-pad-3', target: 'pad-3', msgType: 'note', channel: 1, code: 95, encoding: 'absolute', label: 'Deck A Pad 3' },
      { id: 'm-pad-4', target: 'pad-4', msgType: 'note', channel: 1, code: 96, encoding: 'absolute', label: 'Deck A Pad 4' },
      { id: 'm-pad-5', target: 'pad-5', msgType: 'note', channel: 1, code: 86, encoding: 'absolute', label: 'Deck B Pad 5' },
      { id: 'm-pad-6', target: 'pad-6', msgType: 'note', channel: 1, code: 87, encoding: 'absolute', label: 'Deck B Pad 6' },
      { id: 'm-pad-7', target: 'pad-7', msgType: 'note', channel: 1, code: 88, encoding: 'absolute', label: 'Deck B Pad 7' },
      { id: 'm-pad-8', target: 'pad-8', msgType: 'note', channel: 1, code: 100, encoding: 'absolute', label: 'Deck B Pad 8' },
      { id: 'm-jog-a', target: 'filter-cutoff', msgType: 'cc', channel: null, code: 24, encoding: 'auto', label: 'Deck A Jog (CC 24)' },
      { id: 'm-jog-b', target: 'delay-mix', msgType: 'cc', channel: null, code: 25, encoding: 'auto', label: 'Deck B Jog (CC 25)' },
    ],
  };
}

export class MidiManager {
  constructor(callbacks = {}) {
    this.onDevicesChanged = callbacks.onDevicesChanged || (() => {});
    this.onMappedTrigger = callbacks.onMappedTrigger || (() => {});
    this.onMappedContinuous = callbacks.onMappedContinuous || (() => {});
    this.onMappedAction = callbacks.onMappedAction || (() => {});
    this.onUnmappedNote = callbacks.onUnmappedNote || (() => {});
    this.onRawMonitor = callbacks.onRawMonitor || (() => {});
    this.onLearnComplete = callbacks.onLearnComplete || (() => {});
    this.onDisconnectCleanup = callbacks.onDisconnectCleanup || (() => {});
    this.onProfileChanged = callbacks.onProfileChanged || (() => {});

    this.isSupported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
    this.midiAccess = null;
    this.connected = false;
    this.inputs = [];
    this.learnTarget = null;
    this.profile = this._loadProfile();

    // Continuous parameter states & jog trackers (keyed by mapping id)
    this.continuousState = new Map();
    this.jogTracker = new Map(); // mappingId -> { lastRaw, modeGuess, deltaCount }
    this.heldNotes = new Set();
    this.heldPadTargets = new Set();
  }

  _loadProfile() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.mappings)) {
          return {
            name: String(parsed.name || 'Custom MIDI Profile'),
            version: 2,
            smoothing: typeof parsed.smoothing === 'number' ? Math.max(0, Math.min(0.85, parsed.smoothing)) : 0.35,
            mappings: parsed.mappings,
          };
        }
      }
    } catch {
      // ignore storage failure
    }
    return createNumarkMixtrackIIProfile();
  }

  saveProfile() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.profile));
    } catch {
      // ignore storage restriction
    }
    this.onProfileChanged(this.profile);
  }

  resetToNumarkMixtrackII() {
    this.profile = createNumarkMixtrackIIProfile();
    this.jogTracker.clear();
    this.continuousState.clear();
    this.saveProfile();
  }

  clearAllMappings() {
    this.profile = {
      name: 'Blank Custom Profile',
      version: 2,
      smoothing: this.profile.smoothing ?? 0.35,
      mappings: [],
    };
    this.jogTracker.clear();
    this.saveProfile();
  }

  setSmoothing(val) {
    this.profile.smoothing = Math.max(0, Math.min(0.85, Number(val) || 0));
    this.saveProfile();
  }

  exportProfileJson() {
    return JSON.stringify(this.profile, null, 2);
  }

  importProfileJson(text) {
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.mappings)) {
      throw new Error('Invalid MIDI profile JSON: expected a mappings array.');
    }
    const validTargets = new Set(MIDI_TARGETS.map((t) => t.id));
    const cleanMappings = parsed.mappings
      .filter((m) => m && validTargets.has(m.target) && (m.msgType === 'note' || m.msgType === 'cc'))
      .map((m, idx) => ({
        id: String(m.id || `imp-${Date.now()}-${idx}`),
        target: m.target,
        msgType: m.msgType,
        channel: m.channel === null || m.channel === undefined ? null : Math.max(1, Math.min(16, Number(m.channel))),
        code: Math.max(0, Math.min(127, Number(m.code) || 0)),
        encoding: JOG_ENCODING_MODES.some((e) => e.id === m.encoding) ? m.encoding : 'auto',
        label: String(m.label || `${m.msgType.toUpperCase()} ${m.code}`),
      }));

    this.profile = {
      name: String(parsed.name || 'Imported MIDI Profile'),
      version: 2,
      smoothing: typeof parsed.smoothing === 'number' ? Math.max(0, Math.min(0.85, parsed.smoothing)) : 0.35,
      mappings: cleanMappings,
    };
    this.jogTracker.clear();
    this.saveProfile();
    return this.profile;
  }

  startLearn(targetId) {
    this.learnTarget = this.learnTarget === targetId ? null : targetId;
    return this.learnTarget;
  }

  cancelLearn() {
    this.learnTarget = null;
  }

  updateMappingEncoding(mappingId, encoding) {
    const m = this.profile.mappings.find((item) => item.id === mappingId);
    if (!m) return;
    m.encoding = encoding;
    this.jogTracker.delete(mappingId);
    this.saveProfile();
  }

  removeMapping(mappingId) {
    this.profile.mappings = this.profile.mappings.filter((item) => item.id !== mappingId);
    this.jogTracker.delete(mappingId);
    this.saveProfile();
  }

  async connect() {
    if (!this.isSupported) {
      throw new Error('Web MIDI API is unavailable in this browser. Use the built-in touch pads and keyboard instead.');
    }
    const access = await navigator.requestMIDIAccess({ sysex: false });
    this.midiAccess = access;
    this.connected = true;

    const syncInputs = () => {
      const prevIds = new Set(this.inputs.map((i) => i.id));
      const nextInputs = [];
      const nextIds = new Set();

      for (const input of access.inputs.values()) {
        if (input.state === 'connected') {
          nextIds.add(input.id);
          nextInputs.push({
            id: input.id,
            name: input.name || 'USB MIDI Controller',
            manufacturer: input.manufacturer || '',
            state: input.state,
          });
          input.onmidimessage = (evt) => this._handleMessage(evt, input.name || 'MIDI');
        }
      }

      // If any previously connected controller disconnected, cleanly release all held notes & pads
      let disconnected = false;
      for (const oldId of prevIds) {
        if (!nextIds.has(oldId)) disconnected = true;
      }
      if (disconnected) {
        this._cleanupOnDisconnect();
      }

      this.inputs = nextInputs;
      this.onDevicesChanged([...this.inputs]);
    };

    access.onstatechange = () => syncInputs();
    syncInputs();
    return [...this.inputs];
  }

  _cleanupOnDisconnect() {
    const notesToRelease = Array.from(this.heldNotes);
    const padsToRelease = Array.from(this.heldPadTargets);
    this.heldNotes.clear();
    this.heldPadTargets.clear();
    this.onDisconnectCleanup({ notes: notesToRelease, padTargets: padsToRelease });
  }

  _handleMessage(event, deviceName) {
    const data = event.data;
    if (!data || data.length < 2) return;

    const status = data[0] & 0xf0;
    const channel = (data[0] & 0x0f) + 1;
    const d1 = data[1];
    const d2 = data.length > 2 ? data[2] : 0;

    // Strictly normalize Note-On velocity 0 to Note-Off
    const isNoteOn = status === 0x90 && d2 > 0;
    const isNoteOff = status === 0x80 || (status === 0x90 && d2 === 0);
    const isCC = status === 0xb0;

    if (!isNoteOn && !isNoteOff && !isCC) return;

    const rawDesc = isCC
      ? `Ch ${channel} · CC ${d1} · Val ${d2}`
      : `Ch ${channel} · ${isNoteOn ? 'NoteOn' : 'NoteOff'} ${d1} (${midiToNoteName(d1)}) · Vel ${d2}`;
    this.onRawMonitor({ deviceName, channel, status, d1, d2, text: rawDesc });

    // 1. Active MIDI Learn capture (with automatic conflict detection)
    if (this.learnTarget && (isNoteOn || isCC)) {
      const targetId = this.learnTarget;
      const msgType = isCC ? 'cc' : 'note';
      const targetDef = MIDI_TARGETS.find((t) => t.id === targetId);
      const conflict = this.profile.mappings.find(
        (m) => m.target !== targetId && m.msgType === msgType && m.code === d1 && (m.channel === null || m.channel === channel)
      );

      // Remove previous mapping for same target AND resolve conflict cleanly
      this.profile.mappings = this.profile.mappings.filter(
        (m) => m.target !== targetId && (!conflict || m.id !== conflict.id)
      );

      const newMap = {
        id: `m-${Date.now().toString(36)}`,
        target: targetId,
        msgType,
        channel: msgType === 'note' ? channel : null,
        code: d1,
        encoding: msgType === 'cc' && targetDef?.kind === 'continuous' ? 'auto' : 'absolute',
        label: msgType === 'cc' ? `CC ${d1} (${deviceName.slice(0, 14)})` : `Note ${d1} (${midiToNoteName(d1)})`,
      };
      this.profile.mappings.push(newMap);
      this.learnTarget = null;
      this.saveProfile();
      this.onLearnComplete({
        mapping: newMap,
        targetLabel: targetDef?.label || targetId,
        replacedConflict: conflict ? conflict.target : null,
        rawDesc,
      });
      return;
    }

    // 2. Match against saved profile mappings
    const matched = this.profile.mappings.find(
      (m) =>
        m.msgType === (isCC ? 'cc' : 'note') &&
        m.code === d1 &&
        (m.channel === null || m.channel === channel)
    );

    if (matched) {
      const targetDef = MIDI_TARGETS.find((t) => t.id === matched.target);
      if (targetDef?.kind === 'trigger') {
        if (isNoteOn || (isCC && d2 > 0)) {
          this.heldPadTargets.add(matched.target);
          this.onMappedTrigger({ target: matched.target, active: true, velocity: d2 || 100, deviceName, rawDesc });
        } else if (isNoteOff || (isCC && d2 === 0)) {
          this.heldPadTargets.delete(matched.target);
          this.onMappedTrigger({ target: matched.target, active: false, velocity: 0, deviceName, rawDesc });
        }
        return;
      }

      if (targetDef?.kind === 'action') {
        if (isNoteOn || (isCC && d2 >= 64)) {
          this.onMappedAction({ target: matched.target, deviceName, rawDesc });
        }
        return;
      }

      if (targetDef?.kind === 'continuous' && isCC) {
        const result = this._decodeContinuous(matched, d2);
        this.onMappedContinuous({
          target: matched.target,
          norm: result.norm,
          detectedMode: result.mode,
          raw: d2,
          deviceName,
          rawDesc,
        });
        return;
      }
    }

    // 3. Unmapped standard MIDI keyboard notes play the active Play instrument directly
    if (isNoteOn) {
      this.heldNotes.add(d1);
      this.onUnmappedNote({ active: true, note: d1, velocity: d2, channel, deviceName });
    } else if (isNoteOff) {
      this.heldNotes.delete(d1);
      this.onUnmappedNote({ active: false, note: d1, velocity: 0, channel, deviceName });
    }
  }

  /**
   * Decodes Absolute, Relative 2's Complement (1..63 / 127..65), Relative Offset (65 / 63),
   * or Wraparound (0..127 ring) jog & fader messages with optional smoothing.
   */
  _decodeContinuous(mapping, rawVal) {
    const id = mapping.id;
    let state = this.continuousState.get(id);
    if (typeof state !== 'number') state = 0.5;

    let tracker = this.jogTracker.get(id);
    if (!tracker) {
      tracker = { lastRaw: null, modeGuess: 'absolute', nearEdgeHits: 0, nearCenterHits: 0 };
      this.jogTracker.set(id, tracker);
    }

    let mode = mapping.encoding || 'auto';

    // Auto-detect jog encoding conservatively by observing incoming values
    if (mode === 'auto') {
      if ((rawVal >= 1 && rawVal <= 4) || (rawVal >= 124 && rawVal <= 127)) {
        tracker.nearEdgeHits++;
      } else if (rawVal >= 61 && rawVal <= 67 && rawVal !== 64) {
        tracker.nearCenterHits++;
      } else {
        tracker.nearEdgeHits = Math.max(0, tracker.nearEdgeHits - 1);
        tracker.nearCenterHits = Math.max(0, tracker.nearCenterHits - 1);
      }

      if (tracker.nearEdgeHits >= 3) {
        mode = 'relative-twos';
      } else if (tracker.nearCenterHits >= 3) {
        mode = 'relative-offset';
      } else if (
        tracker.lastRaw !== null &&
        Math.abs(rawVal - tracker.lastRaw) > 100 &&
        (rawVal <= 12 || rawVal >= 115)
      ) {
        mode = 'wraparound';
      } else {
        mode = 'absolute';
      }
      tracker.modeGuess = mode;
    }

    let targetNorm = state;
    const stepScale = 0.018;

    if (mode === 'relative-twos') {
      const delta = rawVal < 64 ? rawVal : rawVal - 128;
      targetNorm = Math.max(0, Math.min(1, state + delta * stepScale));
    } else if (mode === 'relative-offset') {
      const delta = rawVal - 64;
      targetNorm = Math.max(0, Math.min(1, state + delta * stepScale));
    } else if (mode === 'wraparound') {
      if (tracker.lastRaw !== null) {
        let delta = rawVal - tracker.lastRaw;
        if (delta > 64) delta -= 128;
        if (delta < -64) delta += 128;
        targetNorm = Math.max(0, Math.min(1, state + delta * stepScale));
      }
    } else {
      targetNorm = rawVal / 127;
    }

    tracker.lastRaw = rawVal;

    // Apply user-configured smoothing (0 = instant, 0.85 = silky jog sweep)
    const smooth = this.profile.smoothing ?? 0.35;
    const nextVal = smooth > 0 ? state + (targetNorm - state) * (1 - smooth) : targetNorm;
    this.continuousState.set(id, nextVal);

    return { norm: nextVal, mode };
  }
}
