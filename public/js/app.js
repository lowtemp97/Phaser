import { TONICS } from './key-estimator.js';
import { KeyHint } from './key-hint.js';
import { renderSketches, renderSpotlight } from './forge-view.js';
/**
 * Phaser — Unified Creative Workspace Controller (app.js)
 * Coordinates:
 *  - CaptureEngine (single authoritative AudioContext, 4-layer lossless overdubs, optional bypassed Messina Worklet)
 *  - InstrumentEngine (15 playable instruments across 7 categories + functional Web Audio Noodle Chart router)
 *  - SequencerEngine (lookahead 16-step 5-track sequencer with swing, mute/solo, length, undo & .mid export)
 *  - MidiManager (standalone Web MIDI Learn + Numark Mixtrack II starter profile, independent of Messina)
 *  - Forge (36 distinct playable musical sketches, isolated preview, part locks, session adaptation, undo & branching)
 *  - LumenRenderer (60fps DPR visualizer reactive to mic, instruments, sequencer & performance pads)
 *  - Contract v1.2.0 Multi-Stem DAW Exporter & Offline IndexedDB Vault (migrates v1.0.0 & v1.1.0 sessions cleanly)
 */

import {
  CaptureEngine,
  buildFourVoiceMidiFromHeld,
  detectPreferredMimeType,
  midiToFreq,
  midiToNoteName,
} from './capture-engine.js';
import { Transport } from './transport.js';
import { LumenRenderer } from './lumen-renderer.js';
import {
  DRUM_PAD_SLOTS,
  INSTRUMENT_CATALOG,
  InstrumentEngine,
  NOODLE_NODE_DEFS,
  createDefaultNoodleGraph,
} from './instrument-engine.js';
import {
  JOG_ENCODING_MODES,
  MIDI_TARGETS,
  MidiManager,
} from './midi-manager.js';
import {
  SequencerEngine,
  cloneSequencerState,
  createDefaultSequencerState,
} from './sequencer-engine.js';
import {
  FORGE_MOODS,
  FORGE_SKETCHES,
  FORGE_STYLES,
  ForgePreviewPlayer,
  adaptSketchToSession,
  createMusicalVariation,
} from './forge-sketches.js';
import {
  DEFAULT_LAYER_NAMES,
  PhaserStore,
  buildChordsMidiBytes,
  buildDawNotesText,
  buildKeyboardMidiBytes,
  buildMelodyMidiBytes,
  buildSequencerMidiBytes,
  buildSessionManifest,
  buildZipArchive,
  computePeakEnvelope,
  createEmptyLayers,
  decodeWavToFloat32,
  encodePcmToWav,
  estimateSessionMemory,
  renderMixdownPcm,
  slugifyTitle,
  validateSessionManifest,
} from './data-contract.js';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const KEY_ROOTS = {
  'C Major': { root: 48, minor: false },
  'A Minor': { root: 45, minor: true },
  'F Major': { root: 41, minor: false },
  'D Minor': { root: 50, minor: true },
  'G Major': { root: 43, minor: false },
  'E Minor': { root: 40, minor: true },
  'Eb Major': { root: 51, minor: false },
  'Bb Major': { root: 46, minor: false },
};

for (const [i, note] of TONICS.entries()) {
  const root = i > 3 ? 36+i : 48+i;
  KEY_ROOTS[note+' Major'] ??= {root,minor:false};
  KEY_ROOTS[note+' Minor'] ??= {root,minor:true};
  KEY_ROOTS[note+' Mixolydian'] = {root,minor:false,mixolydian:true};
}

const INSTRUMENT_CATEGORIES = ['All', 'Plucks', 'Warm Keys', 'Basses', 'Pads', 'Leads', 'Percussion', 'Textures'];

const NOODLE_PRESETS = {
  warm: () => createDefaultNoodleGraph(),
  dub: () => ({
    enabled: true,
    nodes: {
      source: { enabled: true, value: 100 },
      filter: { enabled: true, value: 2600 },
      drive: { enabled: true, value: 42 },
      delay: { enabled: true, value: 46 },
      space: { enabled: true, value: 30 },
      output: { enabled: true, value: 86 },
    },
    edges: [
      { from: 'source', to: 'drive' },
      { from: 'drive', to: 'filter' },
      { from: 'filter', to: 'delay' },
      { from: 'delay', to: 'space' },
      { from: 'space', to: 'output' },
    ],
  }),
  ambient: () => ({
    enabled: true,
    nodes: {
      source: { enabled: true, value: 100 },
      filter: { enabled: true, value: 3600 },
      drive: { enabled: false, value: 12 },
      delay: { enabled: true, value: 40 },
      space: { enabled: true, value: 64 },
      output: { enabled: true, value: 88 },
    },
    edges: [
      { from: 'source', to: 'filter' },
      { from: 'filter', to: 'delay' },
      { from: 'filter', to: 'space' },
      { from: 'delay', to: 'space' },
      { from: 'space', to: 'output' },
    ],
  }),
  direct: () => ({
    enabled: true,
    nodes: {
      source: { enabled: true, value: 100 },
      filter: { enabled: false, value: 9000 },
      drive: { enabled: false, value: 0 },
      delay: { enabled: false, value: 0 },
      space: { enabled: false, value: 0 },
      output: { enabled: true, value: 90 },
    },
    edges: [{ from: 'source', to: 'output' }],
  }),
};

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `spark-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function getKeyChords(keyName) {
  const cfg = KEY_ROOTS[keyName] || KEY_ROOTS['C Major'];
  const r = cfg.root;
  const noteName = (m) => NOTE_NAMES[((m % 12) + 12) % 12];

  const defs = !cfg.minor
    ? [
        { roman: 'I', offset: 0, intervals: [0, 4, 7, 11], suffix: 'maj7' },
        { roman: 'ii', offset: 2, intervals: [0, 3, 7, 10], suffix: 'm7' },
        { roman: 'iii', offset: 4, intervals: [0, 3, 7, 10], suffix: 'm7' },
        { roman: 'IV', offset: 5, intervals: [0, 4, 7, 11], suffix: 'maj7' },
        { roman: 'V', offset: 7, intervals: [0, 4, 7, 14], suffix: 'add9' },
        { roman: 'vi', offset: 9, intervals: [0, 3, 7, 10], suffix: 'm7' },
      ]
    : [
        { roman: 'i', offset: 0, intervals: [0, 3, 7, 10], suffix: 'm7' },
        { roman: 'III', offset: 3, intervals: [0, 4, 7, 11], suffix: 'maj7' },
        { roman: 'iv', offset: 5, intervals: [0, 3, 7, 10], suffix: 'm7' },
        { roman: 'v', offset: 7, intervals: [0, 3, 7, 10], suffix: 'm7' },
        { roman: 'VI', offset: 8, intervals: [0, 4, 7, 11], suffix: 'maj7' },
        { roman: 'VII', offset: 10, intervals: [0, 4, 7, 14], suffix: 'add9' },
      ];

  if (cfg.mixolydian) {
    defs[0] = { roman: 'I', offset: 0, intervals: [0,4,7,10], suffix: '7' };
    defs[2] = { roman: '♭VII', offset: 10, intervals: [0,4,7], suffix: '' };
    defs[4] = { roman: 'v', offset: 7, intervals: [0,3,7,10], suffix: 'm7' };
  }
  return defs.map((d) => {
    const base = r + d.offset;
    const midi = d.intervals.map((iv) => base + iv);
    return {
      roman: d.roman,
      symbol: `${noteName(base)}${d.suffix}`,
      midi,
      freqs: midi.map(midiToFreq),
      rootFreq: midiToFreq(base + 12),
    };
  });
}

function getKeyScaleMidiNotes(keyName, baseOctave = 3) {
  const cfg = KEY_ROOTS[keyName] || KEY_ROOTS['C Major'];
  const pitchClass = ((cfg.root % 12) + 12) % 12;
  const startMidi = (baseOctave + 1) * 12 + pitchClass;
  const intervals = cfg.minor ? [0, 2, 3, 5, 7, 8, 10, 12] : [0, 2, 4, 5, 7, 9, 11, 12];
  if (cfg.mixolydian) intervals[6] = 10;
  return intervals.map((iv) => Math.max(24, Math.min(96, startMidi + iv)));
}

function formatTimecode(ms) {
  const safe = Math.max(0, Number(ms) || 0);
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function cloneNoodleGraph(g) {
  const src = g && g.nodes ? g : createDefaultNoodleGraph();
  const nodes = {};
  for (const key of Object.keys(NOODLE_NODE_DEFS)) {
    const def = NOODLE_NODE_DEFS[key];
    nodes[key] = {
      enabled: src.nodes[key]?.enabled ?? true,
      value: src.nodes[key]?.value ?? def.defaultVal ?? 88,
    };
  }
  return {
    enabled: src.enabled ?? true,
    nodes,
    edges: Array.isArray(src.edges) ? src.edges.map((e) => ({ from: e.from, to: e.to })) : [],
  };
}

class PhaserApp {
  constructor() {
    this.store = new PhaserStore();

    this.el = {
      // Navigation & Shared Session Bar
      main: document.getElementById('workspace-stage'),
      brandHomeLink: document.getElementById('brandHomeLink'),
      topNavLinks: document.querySelectorAll('.top-nav-link'),
      mobNavBtns: document.querySelectorAll('.mob-nav-btn'),
      workspacePanels: document.querySelectorAll('.workspace-view'),
      topSparkCount: document.getElementById('topSparkCount'),
      topExportBtn: document.getElementById('topExportBtn'),

      sparkTitleInput: document.getElementById('sparkTitleInput'),
      metaKeyDisplay: document.getElementById('metaKeyDisplay'),
      metaBpmDisplay: document.getElementById('metaBpmDisplay'),
      metaFormatDisplay: document.getElementById('metaFormatDisplay'),
      offlineSep: document.getElementById('offlineSep'),
      offlineStatusText: document.getElementById('offlineStatusText'),
      keySelect: document.getElementById('keySelect'),
      bpmInput: document.getElementById('bpmInput'),
      tapTempoBtn: document.getElementById('tapTempoBtn'),
      sharedTransportBtn: document.getElementById('sharedTransportBtn'),
      sharedTransportLabel: document.getElementById('sharedTransportLabel'),
      pwaInstallBtn: document.getElementById('pwaInstallBtn'),
      newSparkBtn: document.getElementById('newSparkBtn'),
      iosInstallSheet: document.getElementById('iosInstallSheet'),
      closeIosSheetBtn: document.getElementById('closeIosSheetBtn'),

      // Shared Lumen Stage
      lumenStage: document.getElementById('lumenStage'),
      lumenCanvas: document.getElementById('lumenCanvas'),
      lumenModeBtns: document.querySelectorAll('[data-lumen-mode]'),
      lumenExpandBtn: document.getElementById('lumenExpandBtn'),
      yinNoteDisplay: document.getElementById('yinNoteDisplay'),
      yinDetailDisplay: document.getElementById('yinDetailDisplay'),
      activeChordDisplay: document.getElementById('activeChordDisplay'),
      activeVoicesDisplay: document.getElementById('activeVoicesDisplay'),
      recordTimecode: document.getElementById('recordTimecode'),
      inputLevelDb: document.getElementById('inputLevelDb'),
      audioUnlockBar: document.getElementById('audioUnlockBar'),
      unlockAudioBtn: document.getElementById('unlockAudioBtn'),

      // Capture Workspace
      recordBtn: document.getElementById('recordBtn'),
      recordBtnLabel: document.getElementById('recordBtnLabel'),
      playTakeBtn: document.getElementById('playTakeBtn'),
      playTakeLabel: document.getElementById('playTakeLabel'),
      countInToggleBtn: document.getElementById('countInToggleBtn'),
      countInLabel: document.getElementById('countInLabel'),
      monitorToggleBtn: document.getElementById('monitorToggleBtn'),
      monitorBtnLabel: document.getElementById('monitorBtnLabel'),
      layersDeck: document.getElementById('layersDeck'),
      messinaStatusSummary: document.getElementById('messinaStatusSummary'),
      harmOnBtn: document.getElementById('harmOnBtn'),
      harmOffBtn: document.getElementById('harmOffBtn'),
      harmMixSlider: document.getElementById('harmMixSlider'),
      harmMixVal: document.getElementById('harmMixVal'),
      formantSlider: document.getElementById('formantSlider'),
      formantVal: document.getElementById('formantVal'),
      spreadSlider: document.getElementById('spreadSlider'),
      spreadVal: document.getElementById('spreadVal'),
      warbleSlider: document.getElementById('warbleSlider'),
      warbleVal: document.getElementById('warbleVal'),
      seedModeSelect: document.getElementById('seedModeSelect'),
      auditionSeedBtn: document.getElementById('auditionSeedBtn'),
      audioInputSelect: document.getElementById('audioInputSelect'),
      bitDepthSelect: document.getElementById('bitDepthSelect'),
      overdubOffsetSlider: document.getElementById('overdubOffsetSlider'),
      overdubOffsetVal: document.getElementById('overdubOffsetVal'),
      memoryBudgetText: document.getElementById('memoryBudgetText'),
      mimeSupportLabel: document.getElementById('mimeSupportLabel'),
      lyricsTextarea: document.getElementById('lyricsTextarea'),
      lyricsWordCount: document.getElementById('lyricsWordCount'),
      autoSaveStatus: document.getElementById('autoSaveStatus'),
      insertMarkerBtn: document.getElementById('insertMarkerBtn'),
      captureQuickSaveBtn: document.getElementById('captureQuickSaveBtn'),
      shortcutBtns: document.querySelectorAll('.shortcut-btn[data-marker]'),

      // Play Workspace
      activeInstrumentDesc: document.getElementById('activeInstrumentDesc'),
      playSustainBtn: document.getElementById('playSustainBtn'),
      panicBtn: document.getElementById('panicBtn'),
      instrumentCategoryBar: document.getElementById('instrumentCategoryBar'),
      instrumentGrid: document.getElementById('instrumentGrid'),
      playFilterSlider: document.getElementById('playFilterSlider'),
      playFilterVal: document.getElementById('playFilterVal'),
      playDelaySlider: document.getElementById('playDelaySlider'),
      playDelayVal: document.getElementById('playDelayVal'),
      playVolumeSlider: document.getElementById('playVolumeSlider'),
      playVolumeVal: document.getElementById('playVolumeVal'),
      padsModeCaption: document.getElementById('padsModeCaption'),
      padsInstrumentBadge: document.getElementById('padsInstrumentBadge'),
      perfPadGrid: document.getElementById('perfPadGrid'),
      midiKeyboard: document.getElementById('midiKeyboard'),
      midiKbRangeLabel: document.getElementById('midiKbRangeLabel'),
      midiOctDownBtn: document.getElementById('midiOctDownBtn'),
      midiOctUpBtn: document.getElementById('midiOctUpBtn'),
      midiRecToggleBtn: document.getElementById('midiRecToggleBtn'),
      clearMidiNotesBtn: document.getElementById('clearMidiNotesBtn'),
      midiKbSummary: document.getElementById('midiKbSummary'),

      // Sequencer
      seqPlayBtn: document.getElementById('seqPlayBtn'),
      seqUndoBtn: document.getElementById('seqUndoBtn'),
      seqClearBtn: document.getElementById('seqClearBtn'),
      seqLenBtns: document.querySelectorAll('[data-seq-len]'),
      seqSwingSlider: document.getElementById('seqSwingSlider'),
      seqSwingVal: document.getElementById('seqSwingVal'),
      seqTracksList: document.getElementById('seqTracksList'),

      // Chord Pads & Rhythm
      chordPadGrid: document.getElementById('chordPadGrid'),
      progressionStrip: document.getElementById('progressionStrip'),
      playProgressionBtn: document.getElementById('playProgressionBtn'),
      clearProgressionBtn: document.getElementById('clearProgressionBtn'),
      rhythmGrid: document.getElementById('rhythmGrid'),
      clearRhythmBtn: document.getElementById('clearRhythmBtn'),
      rhythmSummary: document.getElementById('rhythmSummary'),

      // Hardware MIDI Drawer
      midiSummaryMeta: document.getElementById('midiSummaryMeta'),
      midiStatusText: document.getElementById('midiStatusText'),
      connectMidiBtn: document.getElementById('connectMidiBtn'),
      loadNumarkProfileBtn: document.getElementById('loadNumarkProfileBtn'),
      exportMidiProfileBtn: document.getElementById('exportMidiProfileBtn'),
      importMidiProfileBtn: document.getElementById('importMidiProfileBtn'),
      importMidiProfileInput: document.getElementById('importMidiProfileInput'),
      midiRawMonitor: document.getElementById('midiRawMonitor'),
      midiLearnTargetSelect: document.getElementById('midiLearnTargetSelect'),
      midiLearnBtn: document.getElementById('midiLearnBtn'),
      clearMidiMappingsBtn: document.getElementById('clearMidiMappingsBtn'),
      midiSmoothingSlider: document.getElementById('midiSmoothingSlider'),
      midiSmoothingVal: document.getElementById('midiSmoothingVal'),
      midiMappingsList: document.getElementById('midiMappingsList'),

      // Forge Workspace
      forgeCountLabel: document.getElementById('forgeCountLabel'),
      forgeStyleSelect: document.getElementById('forgeStyleSelect'),
      forgeMoodSelect: document.getElementById('forgeMoodSelect'),
      forgeEnergySlider: document.getElementById('forgeEnergySlider'),
      forgeEnergyVal: document.getElementById('forgeEnergyVal'),
      forgeFeelSlider: document.getElementById('forgeFeelSlider'),
      forgeFeelVal: document.getElementById('forgeFeelVal'),
      forgeSessionHint: document.getElementById('forgeSessionHint'),
      forgeMatchSessionBtn: document.getElementById('forgeMatchSessionBtn'),
      forgeActiveName: document.getElementById('forgeActiveName'),
      forgeActiveMeta: document.getElementById('forgeActiveMeta'),
      forgeActiveGroove: document.getElementById('forgeActiveGroove'),
      forgeChordPreview: document.getElementById('forgeChordPreview'),
      lockChordsBtn: document.getElementById('lockChordsBtn'),
      lockDrumsBtn: document.getElementById('lockDrumsBtn'),
      lockBassBtn: document.getElementById('lockBassBtn'),
      forgeListenBtn: document.getElementById('forgeListenBtn'),
      forgeCreateBtn: document.getElementById('forgeCreateBtn'),
      forgeVariationBtn: document.getElementById('forgeVariationBtn'),
      forgeKeepPartsBtn: document.getElementById('forgeKeepPartsBtn'),
      forgeOpenInPlayBtn: document.getElementById('forgeOpenInPlayBtn'),
      forgeUndoBtn: document.getElementById('forgeUndoBtn'),
      forgeBranchesRow: document.getElementById('forgeBranchesRow'),
      forgeBranchesList: document.getElementById('forgeBranchesList'),
      forgeSketchGrid: document.getElementById('forgeSketchGrid'),

      // Noodle Chart
      noodleSummaryMeta: document.getElementById('noodleSummaryMeta'),
      noodleBypassBtn: document.getElementById('noodleBypassBtn'),
      noodlePresetBtns: document.querySelectorAll('[data-noodle-preset]'),
      noodleSvg: document.getElementById('noodleSvg'),
      noodleFromSelect: document.getElementById('noodleFromSelect'),
      noodleToSelect: document.getElementById('noodleToSelect'),
      noodleAddEdgeBtn: document.getElementById('noodleAddEdgeBtn'),
      noodleEdgeChips: document.getElementById('noodleEdgeChips'),
      noodleNodesGrid: document.getElementById('noodleNodesGrid'),

      // Sparks & Export Workspace
      sparkCountBadge: document.getElementById('sparkCountBadge'),
      saveCurrentSparkBtn: document.getElementById('saveCurrentSparkBtn'),
      sparksSearchInput: document.getElementById('sparksSearchInput'),
      takesList: document.getElementById('takesList'),
      copyContractBtn: document.getElementById('copyContractBtn'),
      contractValidLabel: document.getElementById('contractValidLabel'),
      contractPackageSummary: document.getElementById('contractPackageSummary'),
      exportZipBtn: document.getElementById('exportZipBtn'),
      exportWavBtn: document.getElementById('exportWavBtn'),
      exportMidiBtn: document.getElementById('exportMidiBtn'),
      exportPatternMidiBtn: document.getElementById('exportPatternMidiBtn'),
      exportJsonBtn: document.getElementById('exportJsonBtn'),
      manifestByteSize: document.getElementById('manifestByteSize'),
      contractJsonPreview: document.getElementById('contractJsonPreview'),

      toastRegion: document.getElementById('toastRegion'),
    };

    // Initial Shared Session State (Messina bypassed by default)
    const initialChords = getKeyChords('C Major');
    this.spark = {
      id: generateId(),
      title: this.el.sparkTitleInput.value.trim(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      key: 'C Major',
      bpm: 92,
      overdubOffsetMs: 35,
      activeChord: initialChords[0],
      progression: [initialChords[0], initialChords[5], initialChords[3], initialChords[4]],
      rhythmSteps: [true, false, false, false, false, false, true, false, true, false, false, false, false, false, true, false],
      rhythmOnsetsMs: [],
      hummedNotes: [],
      playedMidiNotes: [],
      lyrics: this.el.lyricsTextarea.value,
      harmonizer: {
        enabled: false, // Bypassed by default — raw human capture first
        harmonyMix: 0.52,
        formantHz: 1150,
        voiceSpread: 0.65,
        warbleAmount: 0.16,
      },
      play: {
        instrumentId: 'warm-ep',
        octave: 3,
        sustain: false,
      },
      sequencer: createDefaultSequencerState(),
      noodleGraph: createDefaultNoodleGraph(),
      forge: {
        activeSketchId: FORGE_SKETCHES[0].id,
        activeSketchName: FORGE_SKETCHES[0].name,
        branches: [],
      },
      midi: {
        connected: false,
        deviceName: null,
        profileName: 'Numark Mixtrack II Starter',
      },
      seedUsed: false,
      seedMode: 'pure',
      audio: {
        sampleRate: 48000,
        bitDepth: 24,
        channels: 1,
        durationMs: 0,
        mimeType: detectPreferredMimeType(),
        inputDeviceLabel: 'Default Microphone (Raw)',
      },
      layers: createEmptyLayers(48000, 24),
    };

    // Runtime UI & Performance State
    this.activeWorkspace = 'capture';
    this.activeInstrumentCategory = 'All';
    this.armedLayerIndex = 0;
    this.showEmptyLayers = true;
    this.countInEnabled = false;
    this.monitorEnabled = false;
    this.seedAuditioning = false;
    this.tapTimestamps = [];
    this.transport = new Transport();
    this.progPlayingIdx = -1;
    this.recTimer = null;
    this.recStartEpoch = 0;
    this.autoSaveTimer = null;
    this._activeTake = null;
    this._takeSeq = 0;
    this._saveChain = Promise.resolve();
    this._sessionTransitionInProgress = false;
    this._resetRevisions();
    this.pendingConfirmKey = null;
    this.pendingConfirmTimer = null;
    this.cachedVaultSparks = [];

    // Keyboard & Pad Multi-Touch State
    this.midiStandaloneRec = false;
    this.midiCaptureOriginMs = null;
    this.activeKeyboardNotes = new Set();
    this.activeMidiNoteStarts = new Map();
    this.pendingKeys = new Map();
    this.activePadPointers = new Map(); // pointerId -> { padIndex, midi, voiceKey }
    this.activePadIndices = new Set();
    this.activeStepVisual = -1;
    this.mobileKbQuery = window.matchMedia ? window.matchMedia('(max-width: 639px)') : null;

    // Forge Workbench State
    this.forgeFilterStyle = 'All';
    this.forgeFilterMood = 'All';
    this.forgeEnergy = 65;
    this.forgeFeel = 35;
    this.forgeMatchSession = false;
    this.forgeLocks = { chords: false, drums: false, bass: false };
    this.forgeVariantCounter = 0;
    this.forgeCurrentSketch = adaptSketchToSession(FORGE_SKETCHES[0]);
    this.forgeUndoStack = [];

    // PWA Install & Offline Lifecycle State
    this.deferredInstallPrompt = null;
    this.isStandalone =
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
    this.isIOS =
      /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    // 1. Lumen Renderer
    this.lumen = new LumenRenderer(this.el.lumenCanvas);
    this.lumen.setHarmonizerEnabled(false);
    this.lumen.setChordMidi(this.spark.activeChord.midi);
    this.lumen.start();

    // 2. CaptureEngine (single authoritative AudioContext owner)
    this.engine = new CaptureEngine({
      onTelemetry: (t) => this._handleTelemetry(t),
      onDevicesChanged: (devices) => this._renderDeviceOptions(devices),
      onStateChange: (state) => this._handleEngineState(state),
      onError: (msg) => this.showToast(msg),
    });

    // 3. Playable Instrument & Noodle Chart Audio Engine
    this.instruments = new InstrumentEngine();
    this.instruments.setInstrument(this.spark.play.instrumentId);

    // 4. Authoritative Lookahead 16-Step Sequencer
    this.sequencer = new SequencerEngine({
      onStepVisual: (step) => this._highlightSequencerStep(step),
      onTriggerEvent: ({ energy }) => this.lumen.triggerPerformanceBurst(energy * 0.7, true),
      onStateChange: (st) => {
        this.spark.sequencer = cloneSequencerState(st);
        this._syncSequencerControlsUI();
        this._updateContractInspector();
      },
    });
    this.sequencer.setState(this.spark.sequencer, false);

    // 5. Isolated Forge Preview Player
    this.forgePreview = new ForgePreviewPlayer({
      onStateChange: ({ playing }) => {
        this.el.forgeListenBtn.setAttribute('aria-pressed', String(playing));
        this.el.forgeListenBtn.textContent = playing ? 'Stop Preview' : 'Listen';
      },
      onBarStep: ({ chordSymbol }) => {
        if (chordSymbol) {
          this.lumen.triggerPerformanceBurst(0.45, true);
        }
      },
    });

    // 6. Standalone Hardware Web MIDI Manager (independent of Messina)
    this.midiManager = new MidiManager({
      onDevicesChanged: (inputs) => this._handleMidiDevices(inputs),
      onRawMonitor: (msg) => {
        this.el.midiRawMonitor.textContent = `${msg.deviceName} · ${msg.text}`;
      },
      onLearnComplete: (info) => this._handleMidiLearnComplete(info),
      onMappedTrigger: (ev) => this._handleMidiMappedPad(ev),
      onMappedContinuous: (ev) => this._handleMidiMappedContinuous(ev),
      onMappedAction: (ev) => this._handleMidiMappedAction(ev),
      onUnmappedNote: (ev) => this._handleMidiUnmappedNote(ev),
      onDisconnectCleanup: (info) => this._handleMidiDisconnectCleanup(info),
      onProfileChanged: (prof) => {
        this.spark.midi.profileName = prof.name;
        this._renderMidiMappings();
        this._renderPerformancePads();
        this._updateContractInspector();
      },
    });
    this.spark.midi.profileName = this.midiManager.profile.name;

    this.el.mimeSupportLabel.textContent = `Container: ${this.engine.preferredMimeType}`;

    this._initPwaLifecycle();
    this._initMidiUI();
    this._initForgeUI();
    this._initNoodleUI();
    this._bindEvents();

    // Initial full render
    this._renderLayersDeck();
    this._renderInstrumentBrowser();
    this._renderPerformancePads();
    this._renderMidiKeyboard();
    this._renderSequencerTracks();
    this._renderChordPads();
    this._renderProgression();
    this._renderRhythmGrid();
    this._renderForgeSketches();
    this._renderForgeActiveSpotlight();
    this._renderNoodleChart();
    this._syncPlayToneSlidersFromGraph();
    this._updateMemoryBudget();
    this._updateHeaderMeta();
    this._updateLyricsCount();
    this._updateContractInspector();
    this._refreshSparksVault();
  }

  /* =========================================================
     Single AudioContext Unlock & Attachment
     ========================================================= */
  async _ensureUnlocked(notify = false, capture = false) {
    try {
      const ctx = this.engine.audioCtx;
      if (this.engine.isUnlocked && ctx?.state === 'running' &&
          this.instruments.initialized && (!capture || this.engine.workletNode)) return true;
      const info = await this.engine.unlockAudio({ capture });
      this.lumen.setAnalyser(this.engine.analyser);
      this._attachSubEngines();

      this.spark.audio.sampleRate = info.sampleRate;
      this.engine.setDspParams({
        harmonizerEnabled: Boolean(this.spark.harmonizer.enabled),
        harmonyMix: this.spark.harmonizer.harmonyMix,
        formantHz: this.spark.harmonizer.formantHz,
        voiceSpread: this.spark.harmonizer.voiceSpread,
        warbleAmount: this.spark.harmonizer.warbleAmount,
      });
      this.engine.setHarmonizerChord(
        this.spark.activeChord.freqs,
        this.spark.activeChord.rootFreq,
        false
      );
      this.el.audioUnlockBar.classList.add('is-hidden');
      this._updateHeaderMeta();
      this._updateContractInspector();
      if (notify) {
        this.showToast(`Audio engine unlocked at ${(info.sampleRate / 1000).toFixed(1)} kHz`);
      }
      return true;
    } catch (err) {
      this.showToast(err.message || 'Could not unlock Web Audio engine.');
      return false;
    }
  }

  _attachSubEngines() {
    if (!this.engine.audioCtx || !this.engine.analyser) return;
    if (!this.instruments.initialized) {
      this.instruments.attach(this.engine.audioCtx, this.engine.analyser);
      this.instruments.setInstrument(this.spark.play.instrumentId);
      this.instruments.applyNoodleGraph(this.spark.noodleGraph);
      this.instruments.setDelayTempo(this.spark.bpm);
    }
    this.sequencer.attach({
      audioCtx: this.engine.audioCtx,
      instruments: this.instruments,
      getBpm: () => this.spark.bpm,
      getRootMidi: () => (KEY_ROOTS[this.spark.key]?.root ?? 48),
    });
    this.forgePreview.attach(this.engine.audioCtx, this.instruments);
  }

  /* =========================================================
     PWA Offline Service Worker, Install Prompt & Connectivity
     ========================================================= */
  _initPwaLifecycle() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    if (this.isIOS && !this.isStandalone) {
      this.el.pwaInstallBtn.classList.remove('is-hidden');
      this.el.pwaInstallBtn.textContent = 'Install iOS';
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      if (!this.isStandalone) {
        this.el.pwaInstallBtn.classList.remove('is-hidden');
        this.el.pwaInstallBtn.textContent = 'Install App';
      }
    });

    window.addEventListener('appinstalled', () => {
      this.isStandalone = true;
      this.deferredInstallPrompt = null;
      this.el.pwaInstallBtn.classList.add('is-hidden');
      this.showToast('Phaser installed for offline use');
    });

    const syncOnline = (notify) => {
      const offline = !navigator.onLine;
      this.el.offlineSep.classList.toggle('is-hidden', !offline);
      this.el.offlineStatusText.classList.toggle('is-hidden', !offline);
      if (notify) {
        this.showToast(offline ? 'Offline · Saving on this device' : 'Back online');
      }
    };
    syncOnline(false);
    window.addEventListener('offline', () => syncOnline(true));
    window.addEventListener('online', () => syncOnline(true));
  }

  async _handlePwaInstallClick() {
    if (this.deferredInstallPrompt) {
      await this.deferredInstallPrompt.prompt();
      const { outcome } = await this.deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        this.deferredInstallPrompt = null;
        this.el.pwaInstallBtn.classList.add('is-hidden');
      }
      return;
    }
    if (this.isIOS) {
      this.el.iosInstallSheet.classList.remove('is-hidden');
    }
  }

  /* =========================================================
     Workspace Navigation (Never interrupts audio/recording!)
     ========================================================= */
  _switchWorkspace(workspaceId) {
    if (!['capture', 'play', 'forge', 'sparks'].includes(workspaceId)) return;
    this.activeWorkspace = workspaceId;
    this.el.main.dataset.activeWorkspace = workspaceId;

    this.el.topNavLinks.forEach((l) => {
      l.classList.toggle('is-active', l.dataset.workspace === workspaceId);
      l.setAttribute('aria-current', l.dataset.workspace === workspaceId ? 'page' : 'false');
    });
    this.el.mobNavBtns.forEach((b) => {
      b.classList.toggle('is-active', b.dataset.workspace === workspaceId);
      b.setAttribute('aria-current', b.dataset.workspace === workspaceId ? 'page' : 'false');
    });
    this.el.workspacePanels.forEach((p) => {
      p.classList.toggle('is-active', p.dataset.workspacePanel === workspaceId);
    });

    if (workspaceId === 'forge') {
      this._updateForgeSessionHint();
    }
    if (workspaceId === 'sparks') {
      this._updateContractInspector();
    }
  }

  /* =========================================================
     Event Binding
     ========================================================= */
  _bindEvents() {
    // Unlock & PWA
    this.el.unlockAudioBtn.addEventListener('click', () => this._ensureUnlocked(true));
    this.el.pwaInstallBtn.addEventListener('click', () => this._handlePwaInstallClick());
    this.el.closeIosSheetBtn.addEventListener('click', () => this.el.iosInstallSheet.classList.add('is-hidden'));
    this.el.iosInstallSheet.addEventListener('click', (e) => {
      if (e.target === this.el.iosInstallSheet) this.el.iosInstallSheet.classList.add('is-hidden');
    });

    // Navigation
    this.el.brandHomeLink.addEventListener('click', (e) => {
      e.preventDefault();
      this._switchWorkspace('capture');
    });
    this.el.topNavLinks.forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        this._switchWorkspace(link.dataset.workspace);
      });
    });
    this.el.mobNavBtns.forEach((btn) => {
      btn.addEventListener('click', () => this._switchWorkspace(btn.dataset.workspace));
    });

    // Lumen Toolbar
    this.el.lumenModeBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.classList.contains('is-active')));
      btn.addEventListener('click', () => {
        const mode = btn.dataset.lumenMode;
        this.lumen.setVisualMode(mode);
        this.el.lumenModeBtns.forEach((b) => {
          b.classList.toggle('is-active', b === btn);
          b.setAttribute('aria-pressed', String(b === btn));
        });
      });
    });
    this.el.lumenExpandBtn.addEventListener('click', () => {
      const expanded = this.el.lumenStage.dataset.lumenSize === 'expanded';
      this.el.lumenStage.dataset.lumenSize = expanded ? 'stage' : 'expanded';
      this.el.lumenExpandBtn.setAttribute('aria-expanded', String(!expanded));
      this.el.lumenExpandBtn.textContent = expanded ? 'Expand' : 'Compact';
      this.el.lumenExpandBtn.classList.toggle('is-active', !expanded);
      setTimeout(() => this.lumen.resize(), 240);
    });

    // Shared Session Controls
    this.el.sparkTitleInput.addEventListener('input', () => {
      this.spark.title = this.el.sparkTitleInput.value.trim() || 'Untitled Spark';
      this.spark.updatedAt = new Date().toISOString();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    for (const key of Object.keys(KEY_ROOTS)) {
      if (![...this.el.keySelect.options].some(o => o.value === key)) {
        this.el.keySelect.add(new Option(key,key));
      }
    }
    this.keyHint = new KeyHint(document.getElementById('keyHint'),
      () => this._isCaptureLocked() || this._sessionTransitionInProgress,
      key => {
        // Unlike the manual preset selector, keep the player's existing chart.
        this.spark.key = key;
        this.el.keySelect.value = key;
        this._renderChordPads();
        this._renderPerformancePads();
        this._updateForgeSessionHint();
        if (this.forgeMatchSession) this._refreshForgeSketchWithAdaptation();
        this._updateHeaderMeta();
        this._updateContractInspector();
        this._scheduleAutoSave();
        this._refreshKeyHint();
        this.showToast(key+' · Kept your chords and audio');
      });
    this.el.keySelect.addEventListener('change', () => {
      this.spark.key = this.el.keySelect.value;
      this._refreshKeyHint();
      const chords = getKeyChords(this.spark.key);
      this.spark.activeChord = chords[0];
      this.spark.progression = [chords[0], chords[5], chords[3], chords[4]];
      this._applyActiveChord(chords[0], false);
      this._renderChordPads();
      this._renderProgression();
      this._renderPerformancePads();
      this._updateForgeSessionHint();
      if (this.forgeMatchSession) this._refreshForgeSketchWithAdaptation();
      this._updateHeaderMeta();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    this.el.bpmInput.addEventListener('change', () => {
      const clamped = Math.max(40, Math.min(220, Math.round(Number(this.el.bpmInput.value) || 92)));
      this.el.bpmInput.value = String(clamped);
      this.spark.bpm = clamped;
      this.instruments.setDelayTempo(clamped);
      this._updateForgeSessionHint();
      if (this.forgeMatchSession) this._refreshForgeSketchWithAdaptation();
      this._updateHeaderMeta();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    this.el.tapTempoBtn.addEventListener('click', () => this._handleTapBeat());
    document.getElementById('stopAllBtn').addEventListener('click', () => this._stopAll());
    this.el.sharedTransportBtn.addEventListener('click', () => this._toggleSharedTransport());
    this.el.newSparkBtn.addEventListener('click', () => this._createNewSpark());

    // Capture Controls
    this.el.partName = document.getElementById('partName');
    this.el.partName.addEventListener('input', () => {
      const idx = this.armedLayerIndex;
      this.spark.layers[idx].name = this.el.partName.value.trim() || DEFAULT_LAYER_NAMES[idx];
      const label = this.el.layersDeck.querySelector('.is-armed .layer-title-line span');
      if (label) label.textContent = this._partTitle(idx);
      this._scheduleAutoSave();
    });
    this.el.partName.addEventListener('keydown', e => {
      if (e.key === 'Enter') this.el.partName.blur();
    });
    this.el.addTake = document.getElementById('addTake');
    this.el.allTakes = document.getElementById('allTakes');
    this.el.takeCount = document.getElementById('takeCount');
    this.el.addTake.addEventListener('click', () => this._armOverdub());
    this.el.allTakes.addEventListener('click', () => {
      this.showEmptyLayers = !this.showEmptyLayers;
      this._renderLayersDeck();
    });
    this.el.recordBtn.addEventListener('click', () => this._toggleRecording());
    this.el.playTakeBtn.addEventListener('click', () => this._toggleAudioMixPlayback());
    this.el.countInToggleBtn.addEventListener('click', () => {
      this.countInEnabled = !this.countInEnabled;
      this.el.countInToggleBtn.setAttribute('aria-pressed', String(this.countInEnabled));
      this.el.countInLabel.textContent = this.countInEnabled ? '4 beats' : 'Count-in';
    });
    this.el.monitorToggleBtn.addEventListener('click', () => this._toggleMonitor());

    this.el.audioInputSelect.addEventListener('change', async () => {
      if (this._isCaptureLocked() || this._inputChanging) {
        this.el.audioInputSelect.value = this.engine.selectedDeviceId;
        return;
      }
      this._inputChanging = true;
      const val = this.el.audioInputSelect.value;
      const label = this.el.audioInputSelect.selectedOptions[0]?.textContent || 'Audio Input';
      try {
        await this.engine.connectInputDevice(val, label);
        this.spark.audio.inputDeviceLabel = this.engine.selectedDeviceLabel;
        this._updateContractInspector();
        this.showToast(`Input: ${this.engine.selectedDeviceLabel}`);
      } catch (err) {
        this.showToast(err.message);
        this.el.audioInputSelect.value = this.engine.selectedDeviceId;
      } finally { this._inputChanging = false; }
    });

    this.el.bitDepthSelect.addEventListener('change', () => {
      const bd = Number(this.el.bitDepthSelect.value) === 16 ? 16 : 24;
      this.spark.audio.bitDepth = bd;
      for (const layer of this.spark.layers) layer.bitDepth = bd;
      this._renderLayersDeck();
      this._updateHeaderMeta();
      this._updateContractInspector();
    });

    this.el.overdubOffsetSlider.addEventListener('input', () => {
      const ms = Number(this.el.overdubOffsetSlider.value);
      this.spark.overdubOffsetMs = ms;
      this.el.overdubOffsetVal.textContent = `${ms} ms`;
      this._updateContractInspector();
    });

    // Optional Messina Controls (Bypassed by default)
    this.el.harmOnBtn.addEventListener('click', () => this._setHarmonizerEnabled(true));
    this.el.harmOffBtn.addEventListener('click', () => this._setHarmonizerEnabled(false));
    this.el.harmMixSlider.addEventListener('input', () => this._setHarmonyMixPct(Number(this.el.harmMixSlider.value)));
    this.el.formantSlider.addEventListener('input', () => this._setFormantHz(Number(this.el.formantSlider.value)));
    this.el.spreadSlider.addEventListener('input', () => {
      const pct = Number(this.el.spreadSlider.value);
      this.el.spreadVal.textContent = `${pct}%`;
      this.spark.harmonizer.voiceSpread = pct / 100;
      this.engine.setDspParams({ voiceSpread: this.spark.harmonizer.voiceSpread });
      this._updateContractInspector();
    });
    this.el.warbleSlider.addEventListener('input', () => {
      const pct = Number(this.el.warbleSlider.value);
      this.el.warbleVal.textContent = `${pct}%`;
      this.spark.harmonizer.warbleAmount = pct / 100;
      this.engine.setDspParams({ warbleAmount: this.spark.harmonizer.warbleAmount });
      this._updateContractInspector();
    });
    this.el.seedModeSelect.addEventListener('change', () => {
      if (this._activeTake?.seed) {
        this.el.seedModeSelect.value = this.spark.seedMode;
        return;
      }
      this.spark.seedMode = this.el.seedModeSelect.value;
      if (this.seedAuditioning) {
        this.engine.setSeedTone({ active: true, mode: this.spark.seedMode, freq: this.spark.activeChord.rootFreq });
      }
      this._updateContractInspector();
    });
    this.el.auditionSeedBtn.addEventListener('click', () => this._toggleSeedAudition());

    // Lyrics
    this.el.lyricsTextarea.addEventListener('input', () => {
      this.spark.lyrics = this.el.lyricsTextarea.value;
      this.spark.updatedAt = new Date().toISOString();
      this._updateLyricsCount();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });
    this.el.shortcutBtns.forEach((btn) => {
      btn.addEventListener('click', () => this._insertTextIntoLyrics(`\n${btn.dataset.marker}\n`));
    });
    this.el.insertMarkerBtn.addEventListener('click', () => {
      const tc = this.el.recordTimecode.textContent || '00:00.0';
      this._insertTextIntoLyrics(`\n[${tc}] `);
    });
    this.el.captureQuickSaveBtn.addEventListener('click', () => this._persistCurrentSpark(true).catch(() => {}));

    // Play Workspace: Quick Tone, Hold, Panic
    this.el.playSustainBtn.addEventListener('click', () => {
      this.spark.play.sustain = !this.spark.play.sustain;
      this.el.playSustainBtn.setAttribute('aria-pressed', String(this.spark.play.sustain));
      this.instruments.setSustain(this.spark.play.sustain);
      if (!this.spark.play.sustain) {
        this._releaseHeldKeyboardVisuals();
      }
    });

    this.el.panicBtn.addEventListener('click', () => this._triggerPanic());

    this.el.playFilterSlider.addEventListener('input', () => {
      const hz = Number(this.el.playFilterSlider.value);
      this.el.playFilterVal.textContent = hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${hz} Hz`;
      this.spark.noodleGraph.nodes.filter.enabled = true;
      this.spark.noodleGraph.nodes.filter.value = hz;
      this.instruments.setFilterCutoff(hz);
      this._renderNoodleNodesGrid();
    });

    this.el.playDelaySlider.addEventListener('input', () => {
      const pct = Number(this.el.playDelaySlider.value);
      this.el.playDelayVal.textContent = `${pct}%`;
      this.spark.noodleGraph.nodes.delay.enabled = pct > 0;
      this.spark.noodleGraph.nodes.delay.value = pct;
      this.instruments.setDelayMix(pct);
      this._renderNoodleNodesGrid();
    });

    this.el.playVolumeSlider.addEventListener('input', () => {
      const pct = Number(this.el.playVolumeSlider.value);
      this.el.playVolumeVal.textContent = `${pct}%`;
      this.spark.noodleGraph.nodes.output.value = pct;
      this.instruments.setMasterVolume(pct);
      this._renderNoodleNodesGrid();
    });

    // Play Keyboard Controls
    if (this.mobileKbQuery && this.mobileKbQuery.addEventListener) {
      this.mobileKbQuery.addEventListener('change', () => this._renderMidiKeyboard());
    }
    this.el.midiOctDownBtn.addEventListener('click', () => {
      this.spark.play.octave = Math.max(1, this.spark.play.octave - 1);
      this._releaseAllPlayVoices();
      this._renderMidiKeyboard();
      this._renderPerformancePads();
    });
    this.el.midiOctUpBtn.addEventListener('click', () => {
      const maxOct = this._getKeyboardOctaveCount() === 1 ? 6 : 5;
      this.spark.play.octave = Math.min(maxOct, this.spark.play.octave + 1);
      this._releaseAllPlayVoices();
      this._renderMidiKeyboard();
      this._renderPerformancePads();
    });
    this.el.midiRecToggleBtn.addEventListener('click', () => {
      this.midiStandaloneRec = !this.midiStandaloneRec;
      this.el.midiRecToggleBtn.setAttribute('aria-pressed', String(this.midiStandaloneRec));
      this.el.midiRecToggleBtn.textContent = this.midiStandaloneRec ? 'Stop MIDI' : 'Rec MIDI';
      if (this.midiStandaloneRec) {
        this.midiCaptureOriginMs = this.transport.mode ? this.transport.epoch * 1000 : null;
        this.showToast('MIDI recording armed — play pads or keys to capture');
      } else {
        this._flushOpenMidiNotes();
      }
      this._updateMidiKbSummary();
    });
    this.el.clearMidiNotesBtn.addEventListener('click', () => {
      this.activeMidiNoteStarts.clear();
      this.spark.playedMidiNotes = [];
      this.midiCaptureOriginMs = null;
      this._updateMidiKbSummary();
      this._updateContractInspector();
      this._scheduleAutoSave();
      this.showToast('Cleared recorded MIDI notes');
    });

    // Sequencer Controls
    this.el.seqPlayBtn.addEventListener('click', () => this._toggleSequencerPlayback());
    this.el.seqUndoBtn.addEventListener('click', () => {
      if (this.sequencer.undo()) {
        this._renderSequencerTracks();
        this._scheduleAutoSave();
      }
    });
    this.el.seqClearBtn.addEventListener('click', () => {
      this.sequencer.clearPattern();
      this._renderSequencerTracks();
      this._scheduleAutoSave();
      this.showToast('Sequencer pattern cleared (Undo available)');
    });
    this.el.seqLenBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const len = Number(btn.dataset.seqLen);
        this.sequencer.setLength(len);
        this._renderSequencerTracks();
        this._scheduleAutoSave();
      });
    });
    this.el.seqSwingSlider.addEventListener('input', () => {
      const val = Number(this.el.seqSwingSlider.value);
      this.el.seqSwingVal.textContent = `${val}%`;
      this.sequencer.setSwing(val);
      this._scheduleAutoSave();
    });

    // Chord Pads & Tapped Rhythm
    this.el.playProgressionBtn.addEventListener('click', () => this._toggleProgressionPlayback());
    this.el.clearProgressionBtn.addEventListener('click', () => {
      this.spark.progression = [this.spark.activeChord];
      this._renderProgression();
      this._updateForgeSessionHint();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });
    this.el.clearRhythmBtn.addEventListener('click', () => {
      this.spark.rhythmSteps = Array(16).fill(false);
      this.spark.rhythmOnsetsMs = [];
      this.tapTimestamps = [];
      this._renderRhythmGrid();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    // Hardware MIDI Drawer Controls
    this.el.connectMidiBtn.addEventListener('click', () => this._connectMidiHardware());
    this.el.loadNumarkProfileBtn.addEventListener('click', () => {
      this.midiManager.resetToNumarkMixtrackII();
      this.el.midiSmoothingSlider.value = String(Math.round(this.midiManager.profile.smoothing * 100));
      this.el.midiSmoothingVal.textContent = `${Math.round(this.midiManager.profile.smoothing * 100)}%`;
      this.showToast('Loaded Numark Mixtrack II starter profile (Ch 1 pads + Deck CC 24/25)');
    });
    this.el.midiLearnBtn.addEventListener('click', async () => {
      if (!this.midiManager.connected && this.midiManager.isSupported) {
        await this._connectMidiHardware();
      }
      const target = this.el.midiLearnTargetSelect.value;
      const active = this.midiManager.startLearn(target);
      this.el.midiLearnBtn.setAttribute('aria-pressed', String(Boolean(active)));
      this.el.midiLearnBtn.textContent = active ? 'Listening... (Cancel)' : 'MIDI Learn';
      if (active) {
        const tLabel = MIDI_TARGETS.find((t) => t.id === target)?.label || target;
        this.el.midiStatusText.textContent = `MIDI Learn active: move a knob, jog, fader, or pad for ${tLabel}`;
      }
    });
    this.el.clearMidiMappingsBtn.addEventListener('click', () => {
      this.midiManager.clearAllMappings();
      this.showToast('Cleared all MIDI controller mappings');
    });
    this.el.midiSmoothingSlider.addEventListener('input', () => {
      const pct = Number(this.el.midiSmoothingSlider.value);
      this.el.midiSmoothingVal.textContent = `${pct}%`;
      this.midiManager.setSmoothing(pct / 100);
    });
    this.el.exportMidiProfileBtn.addEventListener('click', () => {
      const json = this.midiManager.exportProfileJson();
      this._triggerDownload(new Blob([json], { type: 'application/json' }), 'phaser-midi-profile.json');
      this.showToast('Exported MIDI controller profile JSON');
    });
    this.el.importMidiProfileBtn.addEventListener('click', () => this.el.importMidiProfileInput.click());
    this.el.importMidiProfileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const prof = this.midiManager.importProfileJson(text);
        this.el.midiSmoothingSlider.value = String(Math.round(prof.smoothing * 100));
        this.el.midiSmoothingVal.textContent = `${Math.round(prof.smoothing * 100)}%`;
        this.showToast(`Imported MIDI profile "${prof.name}" (${prof.mappings.length} mappings)`);
      } catch (err) {
        this.showToast(err.message || 'Could not import MIDI profile JSON');
      } finally {
        e.target.value = '';
      }
    });

    // Forge Workspace Controls
    this.el.forgeStyleSelect.addEventListener('change', () => {
      this.forgeFilterStyle = this.el.forgeStyleSelect.value;
      this._renderForgeSketches();
    });
    this.el.forgeMoodSelect.addEventListener('change', () => {
      this.forgeFilterMood = this.el.forgeMoodSelect.value;
      this._renderForgeSketches();
    });
    this.el.forgeEnergySlider.addEventListener('input', () => {
      this.forgeEnergy = Number(this.el.forgeEnergySlider.value);
      this.el.forgeEnergyVal.textContent = `${this.forgeEnergy}%`;
      this.forgePreview.updateControls({ energy: this.forgeEnergy / 100 });
    });
    this.el.forgeFeelSlider.addEventListener('input', () => {
      this.forgeFeel = Number(this.el.forgeFeelSlider.value);
      this.el.forgeFeelVal.textContent = `${this.forgeFeel}%`;
      this.forgePreview.updateControls({ humanFeel: this.forgeFeel / 100 });
    });
    this.el.forgeMatchSessionBtn.addEventListener('click', () => {
      this.forgeMatchSession = !this.forgeMatchSession;
      this.el.forgeMatchSessionBtn.setAttribute('aria-pressed', String(this.forgeMatchSession));
      this._refreshForgeSketchWithAdaptation();
      this.showToast(
        this.forgeMatchSession
          ? `Adapted "${this.forgeCurrentSketch.name}" to ${this.spark.key} · ${this.spark.bpm} BPM`
          : 'Restored sketch original key & tempo'
      );
    });

    const toggleLock = (key, btn) => {
      this.forgeLocks[key] = !this.forgeLocks[key];
      btn.setAttribute('aria-pressed', String(this.forgeLocks[key]));
    };
    this.el.lockChordsBtn.addEventListener('click', () => toggleLock('chords', this.el.lockChordsBtn));
    this.el.lockDrumsBtn.addEventListener('click', () => toggleLock('drums', this.el.lockDrumsBtn));
    this.el.lockBassBtn.addEventListener('click', () => toggleLock('bass', this.el.lockBassBtn));

    this.el.forgeListenBtn.addEventListener('click', () => this._toggleForgeListen());
    this.el.forgeCreateBtn.addEventListener('click', () => this._forgePickFreshSketch());
    this.el.forgeVariationBtn.addEventListener('click', () => this._forgeTryVariation());
    this.el.forgeKeepPartsBtn.addEventListener('click', () => this._forgeKeepParts(false));
    this.el.forgeOpenInPlayBtn.addEventListener('click', () => this._forgeKeepParts(true));
    this.el.forgeUndoBtn.addEventListener('click', () => this._forgeUndoKeep());

    // Noodle Chart Controls
    this.el.noodleBypassBtn.addEventListener('click', () => {
      this.spark.noodleGraph.enabled = !this.spark.noodleGraph.enabled;
      this.instruments.applyNoodleGraph(this.spark.noodleGraph);
      this._renderNoodleChart();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });
    this.el.noodlePresetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const fn = NOODLE_PRESETS[btn.dataset.noodlePreset];
        if (!fn) return;
        this.spark.noodleGraph = fn();
        this.instruments.applyNoodleGraph(this.spark.noodleGraph);
        this._renderNoodleChart();
        this._syncPlayToneSlidersFromGraph();
        this._updateContractInspector();
        this._scheduleAutoSave();
        this.showToast(`Applied ${btn.textContent} routing`);
      });
    });
    this.el.noodleAddEdgeBtn.addEventListener('click', () => {
      const from = this.el.noodleFromSelect.value;
      const to = this.el.noodleToSelect.value;
      const check = this.instruments.validateEdge(from, to, this.spark.noodleGraph.edges);
      if (!check.ok) {
        this.showToast(check.reason);
        return;
      }
      this.spark.noodleGraph.edges.push({ from, to });
      this.instruments.applyNoodleGraph(this.spark.noodleGraph);
      this._renderNoodleChart();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    // Sparks Vault & Export
    this.el.saveCurrentSparkBtn.addEventListener('click', () => this._persistCurrentSpark(true).catch(() => {}));
    this.el.sparksSearchInput.addEventListener('input', () => this._renderVaultList());
    this.el.topExportBtn.addEventListener('click', () => this._exportDawZip());
    this.el.exportZipBtn.addEventListener('click', () => this._exportDawZip());
    this.el.exportWavBtn.addEventListener('click', () => this._exportMixdownWav());
    this.el.exportMidiBtn.addEventListener('click', () => this._exportMidi());
    this.el.exportPatternMidiBtn.addEventListener('click', () => this._exportSequencerMidi());
    this.el.exportJsonBtn.addEventListener('click', () => this._exportJson());
    this.el.copyContractBtn.addEventListener('click', () => this._copyContractJson());

    // QWERTY Playable Keyboard + Global Release Safety
    const qwertyMap = {
      KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6,
      KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12,
      KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16,
    };

    window.addEventListener('keydown', (e) => {
      if (this.replaceDialog?.open) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' && tag !== 'BUTTON') {
        e.preventDefault();
        this._handleTapBeat();
        return;
      }
      if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && Object.prototype.hasOwnProperty.call(qwertyMap, e.code)) {
        const midi = (this.spark.play.octave + 1) * 12 + qwertyMap[e.code];
        this._triggerPlayNoteOn(midi, 98, 'qwerty');
      }
    });

    window.addEventListener('keyup', (e) => {
      if (Object.prototype.hasOwnProperty.call(qwertyMap, e.code)) {
        const midi = (this.spark.play.octave + 1) * 12 + qwertyMap[e.code];
        this._triggerPlayNoteOff(midi);
      }
    });

    // Release all stuck notes cleanly if window loses focus or tab hides
    window.addEventListener('blur', () => this._releaseAllPlayVoices());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._releaseAllPlayVoices();
    });
  }

  /* =========================================================
     Shared Transport & Tap Tempo
     ========================================================= */
  _playing() {
    return Boolean(this.pendingPlay || this.transport.mode || this.engine.isPlaying ||
      this.forgePreview.isPlaying || this._activeTake);
  }

  _toggleSharedTransport() {
    return this._playing() ? this._stopAll() : this._play('session');
  }

  _syncSharedTransportButton() {
    const active = this._playing();
    this.el.sharedTransportBtn.setAttribute('aria-pressed', String(active));
    this.el.sharedTransportLabel.textContent = this._activeTake?.state === 'finalizing'
      ? 'Saving…' : active ? 'Stop' : 'Play';
    this.el.playTakeLabel.textContent = this.engine.isPlaying ? 'Stop Mix' : 'Play Mix';
    this.el.playProgressionBtn.textContent = ['session','chords'].includes(this.transport.mode)
      ? 'Stop Chords' : 'Play Chords';
  }

  _silence() {
    this.pendingPlay = false;
    // Each lane stops independently. A failed effect must never block PCM drain.
    const cleanup = (part, stop) => {
      try { stop(); }
      catch (error) { this.showToast(`Stop · ${part} · ${error.message}`); }
    };
    cleanup('clock', () => this.transport?.stop());
    cleanup('pattern', () => this.sequencer.stop());
    cleanup('preview', () => this.forgePreview.stop());
    cleanup('layers', () => this.engine.stopPlayback());
    cleanup('keys', () => this._releaseAllPlayVoices());
    cleanup('instruments', () => this.instruments?.cancelSources());
    if (this.seedAuditioning) {
      this.seedAuditioning = false;
      cleanup('tone', () => this.engine.setSeedTone({ active: false }));
      this.el.auditionSeedBtn.setAttribute('aria-pressed', 'false');
      this.el.auditionSeedBtn.textContent = 'Audition';
    }
    if (this.progPlayingIdx >= 0) {
      this.progPlayingIdx = -1;
      cleanup('chords', () => this._renderProgression());
    }
    cleanup('controls', () => this._syncSharedTransportButton());
  }

  _stopAll() {
    if (this.replaceDialog?.open) this.replaceDialog.close();
    this._silence();
    this.midiStandaloneRec = false;
    this.midiCaptureOriginMs = null;
    this.el.midiRecToggleBtn.setAttribute('aria-pressed', 'false');
    this.el.midiRecToggleBtn.textContent = 'Rec MIDI';
    this._updateMidiKbSummary();
    const take = this._activeTake;
    if (!take) return;
    if (take.state === 'preparing' || take.state === 'starting') {
      take.cancelled = true;
      return;
    }
    if (take.state === 'finalizing') return take.completion;
    take.completion = this._finishTake();
    return take.completion;
  }

  async _play(mode) {
    if (this._sessionTransitionInProgress || this._isCaptureLocked()) return;
    this._silence();
    const run = this.transport.generation;
    this.pendingPlay = true;
    this._syncSharedTransportButton();
    try {
      if (!await this._ensureUnlocked() || run !== this.transport.generation) return;
      this.pendingPlay = false;
      if (mode === 'preview') {
        this.forgePreview.start(this.forgeCurrentSketch, {
          humanFeel: this.forgeFeel / 100, energy: this.forgeEnergy / 100,
        });
        const ctx = this.engine.audioCtx;
        this.transport.start(ctx, mode, ctx.currentTime + 0.02, {
          bpm: () => this.forgePreview.sketch.bpm,
          step: (...args) => this.forgePreview.scheduleTick(...args),
        });
        return;
      }
      const layers = mode === 'mix' || mode === 'session' ? this.engine.prepareLayers(this.spark.layers) : null;
      const epoch = this.engine.audioCtx.currentTime + 0.02;
      if (layers) {
        await this.engine.playLayers(this.spark.layers, {
          prepared: layers, startAt: epoch, onEnded: () => this._syncSharedTransportButton(),
        });
        if (run !== this.transport.generation) return;
      }
      if (mode !== 'mix') this._startGrid(mode, epoch);
    } catch (error) {
      if (run === this.transport.generation) this._silence();
      this.showToast(error.message);
    } finally {
      if (run === this.transport.generation) this.pendingPlay = false;
      this._syncSharedTransportButton();
    }
  }

  _startGrid(mode, epoch) {
    const rhythm = mode !== 'chords';
    if (rhythm) this.sequencer.start();
    if (this.midiStandaloneRec) this.midiCaptureOriginMs = epoch * 1000;
    const melodic = () => this.spark.play.instrumentId === 'studio-kit' ? 'warm-ep' : this.spark.play.instrumentId;
    this.transport.start(this.engine.audioCtx, mode, epoch, {
      bpm: () => this.spark.bpm,
      step: rhythm ? (...args) => this.sequencer.scheduleTick(...args) : null,
      notes: mode === 'session' ? this.spark.playedMidiNotes : [],
      note: (n, atTime) => this.instruments.noteOn(n.midi, n.velocity, {
        instrumentId: n.channel === 9 ? 'studio-kit' : melodic(),
        atTime, durationSec: n.durationMs / 1000,
      }),
      chord: mode === 'pattern' ? null : (beat, at) => {
        const list = this.spark.progression;
        if (!list.length) return;
        const index = beat % list.length;
        const chord = list[index];
        this._soundChord(chord, at);
        return { index, chord };
      },
      display: ({ index, chord }) => {
        this.progPlayingIdx = index;
        this._applyActiveChord(chord);
        this._renderProgression();
      },
    });
  }

  _handleTapBeat() {
    const now = performance.now();
    this.lumen.triggerTapPulse();
    this.el.tapTempoBtn.classList.add('is-flash');
    setTimeout(() => this.el.tapTempoBtn.classList.remove('is-flash'), 120);

    if (this.tapTimestamps.length > 0 && now - this.tapTimestamps[this.tapTimestamps.length - 1] > 2400) {
      this.tapTimestamps = [];
    }
    this.tapTimestamps.push(now);
    if (this.tapTimestamps.length > 16) this.tapTimestamps.shift();

    if (this.tapTimestamps.length >= 2) {
      const diffs = [];
      for (let i = 1; i < this.tapTimestamps.length; i++) {
        diffs.push(this.tapTimestamps[i] - this.tapTimestamps[i - 1]);
      }
      const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      const bpm = Math.max(40, Math.min(220, Math.round(60000 / avg)));
      this.spark.bpm = bpm;
      this.el.bpmInput.value = String(bpm);
      this.instruments.setDelayTempo(bpm);
      this._updateHeaderMeta();
      this._updateForgeSessionHint();
    }

    const origin = this.tapTimestamps[0];
    const relMs = Math.round(now - origin);
    this.spark.rhythmOnsetsMs.push(relMs);
    const stepMs = 60000 / this.spark.bpm / 4;
    const stepIdx = Math.round(relMs / stepMs) % 16;
    this.spark.rhythmSteps[stepIdx] = true;
    this._renderRhythmGrid();
    this._updateContractInspector();
  }

  /* =========================================================
     Capture Workspace: Recording, 4-Layer Deck & Optional Messina
     ========================================================= */
  _hasAnyRecordedLayer() {
    return this.spark.layers.some((l) => l.pcmFloat32 && l.pcmFloat32.length > 0);
  }

  _handleEngineState(state) {
    if (state.unlocked) {
      this.el.audioUnlockBar.classList.add('is-hidden');
    }
    if (state.interrupted || state.audioState === 'interrupted' || state.audioState === 'suspended') {
      this.el.audioUnlockBar.classList.remove('is-hidden');
      this.showToast('Audio paused · Tap Enable sound to resume');
    }
    if (state.captureAborted) {
      clearInterval(this.recTimer);
      this._activeTake = null;
      this._silence();
    }
    if (typeof state.recording === 'boolean') {
      this.lumen.setRecording(state.recording);
      this.el.lumenStage.classList.toggle('is-recording', state.recording);
      this.el.recordBtn.setAttribute('aria-pressed', String(state.recording));
      this.el.recordBtn.setAttribute('aria-label', state.recording ? 'Stop recording' : this._recordLabel());
      this.el.recordBtnLabel.textContent = state.recording
        ? `Stop L${this.armedLayerIndex + 1}`
        : this._recordLabel();
    }
  }

  _handleTelemetry(t) {
    this.lumen.pushTelemetry(t);
    const pitch = this.el.yinNoteDisplay.parentElement;
    const hidePitch = !t.noteName || t.noteName === '--';
    if (pitch.hidden !== hidePitch) pitch.hidden = hidePitch;
    this.el.yinNoteDisplay.textContent = t.noteName || '--';
    const centsStr = t.midi !== null ? `${t.cents >= 0 ? '+' : ''}${t.cents}¢` : '0¢';
    this.el.yinDetailDisplay.textContent =
      t.frequency > 0 ? `${t.frequency.toFixed(1)} Hz · ${centsStr}` : '0.0 Hz · 0¢';
    this.el.inputLevelDb.textContent = Number.isFinite(t.db) ? `${t.db.toFixed(1)} dBFS` : '-∞ dBFS';
  }

  _renderDeviceOptions(devices) {
    const prev = this.el.audioInputSelect.value;
    this.el.audioInputSelect.innerHTML = '';

    const defaultOpt = document.createElement('option');
    defaultOpt.value = 'default';
    defaultOpt.textContent = 'Default Microphone (Raw)';
    this.el.audioInputSelect.appendChild(defaultOpt);

    for (const d of devices) {
      if (d.deviceId === 'default') continue;
      const opt = document.createElement('option');
      opt.value = d.deviceId;
      opt.textContent = d.label;
      this.el.audioInputSelect.appendChild(opt);
    }

    const seedOpt = document.createElement('option');
    seedOpt.value = 'seed-voice';
    seedOpt.textContent = 'Internal Vocal Reference (No Mic)';
    this.el.audioInputSelect.appendChild(seedOpt);

    if ([...this.el.audioInputSelect.options].some((o) => o.value === prev)) {
      this.el.audioInputSelect.value = prev;
    }
  }

  _isCaptureLocked() {
    return Boolean(this._activeTake || this._inputChanging || this.engine.isRecording || this.engine.isCountingIn);
  }

  async _finishTake() {
    const current = this._activeTake;
    if (current?.state === 'counting') {
      this._activeTake = null;
      this.engine.cancelCountIn();
      this.el.recordBtnLabel.textContent = this._recordLabel();
      this._syncSharedTransportButton();
      this.showToast('Count-in cancelled');
      return;
    }

    if (current?.state === 'recording') {
      current.state = 'finalizing';
      this._syncSharedTransportButton();
      clearInterval(this.recTimer);
      this.recTimer = null;
      this._flushOpenMidiNotes();
      try {
        const result = await this.engine.stopRecording({
          overdubOffsetMs: this._activeOverdubOffsetMs || 0,
          isOverdub: Boolean(this._activeRecordingIsOverdub),
        });
        if (current !== this._activeTake || this.spark.id !== current.sparkId) return;
        const pcm = result && (result.pcmFloat32 || result.pcmData);
        const dryPcm = result && (result.dryPcmFloat32 || result.dryPcmData);
        if (pcm && pcm.length > 0) {
          const layer = this.spark.layers[current.layerIndex];
          layer.pcmFloat32 = pcm;
          layer.dryPcmFloat32 = dryPcm || null;
          layer.sampleRate = result.sampleRate;
          layer.bitDepth = this.spark.audio.bitDepth;
          layer.durationMs = result.durationMs;
          layer.harmonizerApplied = Boolean(result.harmonizerApplied);
          if (result.seedUsed) {
            this.spark.seedUsed = true;
            this.spark.recordedSeedMode = result.seedMode;
          }
          this.spark.audio.inputDeviceLabel = result.inputDeviceLabel;
          this._sparkRevision++;
          layer.offsetCompensatedMs = result.offsetCompensatedMs || 0;
          layer.peaks = computePeakEnvelope(pcm, 24);

          if (current.layerIndex === 0 || (result.hummedNotes && result.hummedNotes.length > this.spark.hummedNotes.length)) {
            this.spark.hummedNotes = result.hummedNotes || [];
          }
          this.spark.audio.durationMs = this.spark.layers.reduce((m, l) => Math.max(m, l.durationMs || 0), 0);
          this.spark.audio.sampleRate = result.sampleRate;
          this.spark.updatedAt = new Date().toISOString();

          this.el.recordTimecode.textContent = formatTimecode(this.spark.audio.durationMs);
          this._renderLayersDeck();
          this._updateMemoryBudget();
          this._updateForgeSessionHint();
          this._updateContractInspector();
          if (!await this._persistCurrentSpark(false).catch(() => false)) return;
          // Only advance after the take has been saved.
          const free = this.spark.layers.findIndex(l => !l.pcmFloat32?.length);
          if (free >= 0) this.armedLayerIndex = free;
          this._renderLayersDeck();
          const drySuffix = layer.harmonizerApplied && layer.dryPcmFloat32 ? ' + dry safety stem' : '';
          this.keyHint?.update(this.spark.layers, current.layerIndex, this.spark.key);
          this.showToast(`Captured Layer ${current.layerIndex + 1} (${formatTimecode(result.durationMs)}${drySuffix})`);
        } else {
          this.showToast('No audio samples captured — check microphone input and try again.');
        }
      } catch (error) {
        this.showToast(error.message || 'Unable to finish recording');
      } finally {
        if (current === this._activeTake) this._activeTake = null;
        this._syncSharedTransportButton();
        this._updateMidiKbSummary();
      }
    }
  }

  _confirmReplacement(layer) {
    const dialog = this.replaceDialog = document.getElementById('replaceTake');
    const spark = this.spark;
    const index = this.armedLayerIndex;
    const audio = layer.pcmFloat32;
    document.getElementById('replaceTitle').textContent = `Replace ${this._partTitle(index)}?`;
    const start = document.getElementById('startReplacement');
    document.getElementById('keepTake').onclick = () => dialog.close();
    dialog.onclose = () => {
      if (!dialog.open) start.onclick = null;
    };
    start.onclick = () => {
      if (!dialog.open) return;
      dialog.close();
      if (this.spark !== spark || this.armedLayerIndex !== index ||
          spark.layers[index] !== layer || layer.pcmFloat32 !== audio ||
          this._activeTake || this._sessionTransitionInProgress || this._isCaptureLocked()) {
        this.showToast('Selection changed. Select the take again.');
        return;
      }
      // Keep microphone access in the confirmation button's user gesture.
      this._toggleRecording(audio);
    };
    dialog.showModal();
  }

  async _toggleRecording(confirmedAudio = null) {
    if (this.replaceDialog?.open) return;
    if (this._activeTake) return this._stopAll();
    if (this._sessionTransitionInProgress || this._isCaptureLocked()) return;
    const selected = this.spark.layers[this.armedLayerIndex];
    if (selected.pcmFloat32?.length && selected.pcmFloat32 !== confirmedAudio) {
      return this._confirmReplacement(selected);
    }
    const mode = this.transport.mode === 'preview' ? null : this.transport.mode;
    this._silence();
    const take = {
      id: ++this._takeSeq, sparkId: this.spark.id, layerIndex: this.armedLayerIndex,
      state: 'preparing', seed: this.engine.selectedDeviceId === 'seed-voice',
    };
    this._activeTake = take;
    this._syncSharedTransportButton();
    const help = document.getElementById('captureHelp');
    help.hidden = true;
    try {
      const ready = this._ensureUnlocked(false);
      if (!take.seed && this.engine.inputTrack?.readyState !== 'live') {
        this.el.recordBtnLabel.textContent = 'Allow mic…';
        await this.engine.connectInputDevice(this.engine.selectedDeviceId, '', () => take.cancelled);
      }
      if (!await ready || take.cancelled) return;

      if (this.countInEnabled) {
        take.state = 'counting';
        const completed = await this.engine.playCountIn(this.spark.bpm, (beat) => {
          this.lumen.triggerCountInBeat(beat);
          this.el.recordBtnLabel.textContent = `Count ${beat}...`;
        });
        if (!completed || this._activeTake !== take) return;
      }

      const otherPopulated = this.spark.layers.filter(
        (l, idx) => idx !== take.layerIndex && l.pcmFloat32 && l.pcmFloat32.length > 0
      );
      this._activeRecordingIsOverdub = otherPopulated.length > 0;
      this._activeOverdubOffsetMs = this._activeRecordingIsOverdub ? this.spark.overdubOffsetMs : 0;

      take.state = 'starting';
      const timing = await this.engine.startRecording({
        cancelled: () => take.cancelled || this._activeTake !== take,
        backingLayers: this.spark.layers,
        armedIndex: take.layerIndex, seedMode: this.spark.seedMode,
      });
      if (this._activeTake !== take || !timing) return;
      take.state = 'recording';
      this.recStartEpoch = timing.syncStartAt * 1000;
      if (take.cancelled) return await this._stopAll();
      if (mode) this._startGrid(mode, timing.syncStartAt);
      this._syncSharedTransportButton();
      this._updateMidiKbSummary();
      this.recTimer = setInterval(() => {
        const elapsed = Math.max(0, this.engine.audioCtx.currentTime * 1000 - this.recStartEpoch);
        this.el.recordTimecode.textContent = formatTimecode(elapsed);
      }, 100);
    } catch (err) {
      if (this._activeTake === take && take.state === 'recording') await this._stopAll();
      else if (this._activeTake === take && this.engine.isRecording) this.engine.abortRecording();
      help.textContent = err.message || 'Recording failed to start.';
      help.hidden = false;
    } finally {
      if (this._activeTake === take && take.state !== 'recording') {
        this.el.recordBtnLabel.textContent = this._recordLabel();
        this._activeTake = null;
        this._syncSharedTransportButton();
      }
    }
  }

  _toggleAudioMixPlayback() {
    if (this.engine.isPlaying) return this._stopAll();
    if (!this._hasAnyRecordedLayer()) return this.showToast('Record at least one layer first to play the mix.');
    return this._play('mix');
  }

  async _toggleMonitor() {
    const ok = await this._ensureUnlocked(false, true);
    if (!ok) return;
    this.monitorEnabled = !this.monitorEnabled;
    this.engine.setMonitorEnabled(this.monitorEnabled);
    this.el.monitorToggleBtn.setAttribute('aria-pressed', String(this.monitorEnabled));
    this.el.monitorBtnLabel.textContent = this.monitorEnabled ? 'Listening' : 'Monitor';
  }

  _setHarmonizerEnabled(enabled, save = true) {
    this.spark.harmonizer.enabled = Boolean(enabled);
    this.el.harmOnBtn.classList.toggle('is-active', enabled);
    this.el.harmOffBtn.classList.toggle('is-active', !enabled);
    this.el.messinaStatusSummary.textContent = enabled ? 'On · 4 voices' : 'Off';
    this.el.lumenStage.classList.toggle('with-harmony', enabled);
    this.lumen.setHarmonizerEnabled(enabled);
    this.engine.setDspParams({ harmonizerEnabled: enabled });
    this._updateContractInspector();
    if (save) this._scheduleAutoSave();
  }

  _setHarmonyMixPct(pct) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    this.el.harmMixSlider.value = String(clamped);
    this.el.harmMixVal.textContent = `${clamped}%`;
    this.spark.harmonizer.harmonyMix = clamped / 100;
    this.engine.setDspParams({ harmonyMix: this.spark.harmonizer.harmonyMix });
    this._updateContractInspector();
  }

  _setFormantHz(hz) {
    const clamped = Math.max(450, Math.min(2400, Math.round(hz)));
    this.el.formantSlider.value = String(clamped);
    this.el.formantVal.textContent = `${(clamped / 1000).toFixed(2)} kHz`;
    this.spark.harmonizer.formantHz = clamped;
    this.engine.setDspParams({ formantHz: clamped });
    this._updateContractInspector();
  }

  async _toggleSeedAudition() {
    const run = this.transport.generation;
    const ok = await this._ensureUnlocked(false, true);
    if (!ok || run !== this.transport.generation || this._activeTake?.seed) return;
    this.seedAuditioning = !this.seedAuditioning;
    this.el.auditionSeedBtn.setAttribute('aria-pressed', String(this.seedAuditioning));
    this.el.auditionSeedBtn.textContent = this.seedAuditioning ? 'Stop Tone' : 'Audition';
    this.engine.setSeedTone({
      active: this.seedAuditioning,
      mode: this.spark.seedMode,
      freq: this.spark.activeChord.rootFreq,
    });
    this._updateContractInspector();
  }

  _requestInlineConfirm(key, onConfirmed, onRefreshUI) {
    if (this.pendingConfirmKey === key) {
      clearTimeout(this.pendingConfirmTimer);
      this.pendingConfirmKey = null;
      onConfirmed();
      return;
    }
    this.pendingConfirmKey = key;
    clearTimeout(this.pendingConfirmTimer);
    onRefreshUI();
    this.pendingConfirmTimer = setTimeout(() => {
      if (this.pendingConfirmKey === key) {
        this.pendingConfirmKey = null;
        onRefreshUI();
      }
    }, 3200);
  }

  _armOverdub() {
    if (this._isCaptureLocked() || this._sessionTransitionInProgress) return;
    const next = this.spark.layers.findIndex(layer => !layer.pcmFloat32?.length);
    if (next < 0) return;
    this.armedLayerIndex = next;
    this._renderLayersDeck();
    this.el.recordBtn.focus({ preventScroll: true });
    this.showToast(`Layer ${next + 1} ready. Tap Record to overdub.`);
  }

  _partTitle(idx) {
    const layer = this.spark.layers[idx];
    return layer.name === DEFAULT_LAYER_NAMES[idx] ? `Layer ${idx + 1}` : `${idx + 1}. ${layer.name}`;
  }

  _recordLabel() {
    const n = this.armedLayerIndex + 1;
    return this.spark.layers[n - 1]?.pcmFloat32?.length ? `Replace ${n}` : this._hasAnyRecordedLayer() ? `Overdub ${n}` : `Record ${n}`;
  }

  _refreshKeyHint() {
    this.keyHint?.update(this.spark.layers, this.armedLayerIndex, this.spark.key);
  }

  _renderLayersDeck() {
    this._refreshKeyHint();
    const used = this.spark.layers.filter(layer => layer.pcmFloat32?.length).length;
    const armed = this.spark.layers[this.armedLayerIndex];
    const next = this.armedLayerIndex + 1;
    document.getElementById('takeGuide').textContent = armed.pcmFloat32?.length
      ? used === this.spark.layers.length ? 'All layers full · ' + next + ' selected' : 'Layer ' + next + ' selected'
      : used ? 'Add a part · Layer ' + next : 'First take · Layer ' + next;
    this.el.partName.value = armed.name === DEFAULT_LAYER_NAMES[next - 1] ? '' : armed.name;
    this.el.takeCount.textContent = `Layers · ${used}/${this.spark.layers.length}`;
    this.el.addTake.hidden = !armed?.pcmFloat32?.length || used === this.spark.layers.length;
    this.el.allTakes.hidden = used === this.spark.layers.length;
    this.el.allTakes.textContent = this.showEmptyLayers ? 'Collapse' : 'Show all';
    this.el.allTakes.setAttribute('aria-expanded', String(Boolean(this.showEmptyLayers)));
    this.el.layersDeck.innerHTML = '';

    this.spark.layers.forEach((layer, idx) => {
      const empty = !layer.pcmFloat32?.length;
      if (empty && !this.showEmptyLayers && idx !== this.armedLayerIndex) return;
      const row = document.createElement('div');
      row.className = empty ? 'layer-row empty-layer' : 'layer-row';
      row.setAttribute('role', 'listitem');
      if (idx === this.armedLayerIndex) row.classList.add('is-armed');
      if (layer.muted) row.classList.add('is-muted');

      const armBtn = document.createElement('button');
      armBtn.type = 'button';
      armBtn.className = 'layer-arm-btn';
      armBtn.setAttribute('aria-pressed', String(idx === this.armedLayerIndex));

      const titleLine = document.createElement('span');
      titleLine.className = 'layer-title-line';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = this._partTitle(idx);
      titleLine.appendChild(nameSpan);
      if (idx === this.armedLayerIndex) {
        const armedTag = document.createElement('span');
        armedTag.className = 'layer-arm-tag';
        armedTag.textContent = 'Selected';
        titleLine.appendChild(armedTag);
      }

      const subLine = document.createElement('span');
      subLine.className = 'layer-sub-line mono-num';
      if (layer.durationMs > 0) {
        const dryNote = layer.harmonizerApplied && layer.dryPcmFloat32 ? ' · +Dry' : '';
        subLine.textContent = `${formatTimecode(layer.durationMs)}${dryNote}`;
        armBtn.title = `${layer.bitDepth}-bit WAV`;
      } else {
        subLine.textContent = idx !== this.armedLayerIndex ? 'Tap to select' : used ? 'Ready to overdub' : 'Ready to record';
      }

      armBtn.append(titleLine, subLine);
      armBtn.addEventListener('click', () => {
        if (this._isCaptureLocked()) return;
        this.armedLayerIndex = idx;
        if (!this.engine.isRecording) {
          this.el.recordBtnLabel.textContent = this._recordLabel();
        }
        this._renderLayersDeck();
      });

      const waveWrap = document.createElement('div');
      waveWrap.className = 'layer-wave';
      waveWrap.setAttribute('aria-hidden', 'true');
      if (layer.peaks && layer.peaks.length > 0) {
        for (const p of layer.peaks) {
          const bar = document.createElement('span');
          bar.className = 'layer-wave-bar';
          bar.style.height = `${Math.max(12, Math.round(p * 100))}%`;
          waveWrap.appendChild(bar);
        }
      } else {
        const emptyText = document.createElement('span');
        emptyText.className = 'layer-wave-empty';
        emptyText.textContent = idx === this.armedLayerIndex ? 'Ready' : 'Empty';
        waveWrap.appendChild(emptyText);
      }

      const controls = document.createElement('div');
      controls.className = 'layer-controls';

      const muteBtn = document.createElement('button');
      muteBtn.type = 'button';
      muteBtn.className = `layer-mini-btn${layer.muted ? ' is-mute-on' : ''}`;
      muteBtn.textContent = 'M';
      muteBtn.title = `Mute Layer ${idx + 1}`;
      muteBtn.addEventListener('click', () => {
        layer.muted = !layer.muted;
        this.engine.updateLiveMix(this.spark.layers);
        this._renderLayersDeck();
        this._updateContractInspector();
        this._scheduleAutoSave();
      });

      const soloBtn = document.createElement('button');
      soloBtn.type = 'button';
      soloBtn.className = `layer-mini-btn${layer.solo ? ' is-solo-on' : ''}`;
      soloBtn.textContent = 'S';
      soloBtn.title = `Solo Layer ${idx + 1}`;
      soloBtn.addEventListener('click', () => {
        layer.solo = !layer.solo;
        this.engine.updateLiveMix(this.spark.layers);
        this._renderLayersDeck();
        this._updateContractInspector();
        this._scheduleAutoSave();
      });

      const gainSlider = document.createElement('input');
      gainSlider.type = 'range';
      gainSlider.min = '0';
      gainSlider.max = '120';
      gainSlider.value = String(Math.round((layer.gain ?? 0.85) * 100));
      gainSlider.className = 'studio-slider layer-gain-slider';
      gainSlider.setAttribute('aria-label', `Layer ${idx + 1} gain`);
      gainSlider.addEventListener('input', () => {
        layer.gain = Number(gainSlider.value) / 100;
        this.engine.updateLiveMix(this.spark.layers);
        this._updateContractInspector();
      });

      const confirmKey = `clear-layer-${idx}`;
      const isConfirming = this.pendingConfirmKey === confirmKey;
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = `layer-mini-btn${isConfirming ? ' is-confirm-danger' : ''}`;
      clearBtn.textContent = isConfirming ? 'Clear?' : '×';
      clearBtn.title = `Clear Layer ${idx + 1}`;
      clearBtn.disabled = layer.durationMs === 0;
      clearBtn.addEventListener('click', () => {
        if (this._isCaptureLocked()) return;
        this._requestInlineConfirm(
          confirmKey,
          () => {
            if (this._isCaptureLocked()) return;
            layer.pcmFloat32 = null;
            layer.dryPcmFloat32 = null;
            layer.peaks = [];
            layer.durationMs = 0;
            layer.offsetCompensatedMs = 0;
            this.el.playTakeBtn.disabled = !this._hasAnyRecordedLayer();
            this._renderLayersDeck();
            this._updateMemoryBudget();
            this._updateContractInspector();
            this._scheduleAutoSave();
            this.showToast(`Cleared Layer ${idx + 1}`);
          },
          () => this._renderLayersDeck()
        );
      });

      muteBtn.setAttribute('aria-label', muteBtn.title);
      soloBtn.setAttribute('aria-label', soloBtn.title);
      muteBtn.setAttribute('aria-pressed', String(Boolean(layer.muted)));
      soloBtn.setAttribute('aria-pressed', String(Boolean(layer.solo)));
      controls.append(muteBtn, soloBtn, gainSlider, clearBtn);
      row.append(armBtn, waveWrap, controls);
      this.el.layersDeck.appendChild(row);
    });

    this.el.recordBtn.setAttribute('aria-label', this.engine.isRecording ? 'Stop recording' : this._recordLabel());
    this.el.playTakeBtn.disabled = !this._hasAnyRecordedLayer();
    if (!this.engine.isRecording && !this.engine.isCountingIn) {
      this.el.recordBtnLabel.textContent = this._recordLabel();
    }
  }

  /* =========================================================
     Play Workspace: Instrument Browser, 8 Pads, Keyboard & Panic
     ========================================================= */
  _renderInstrumentBrowser() {
    // Category Bar
    this.el.instrumentCategoryBar.innerHTML = '';
    for (const cat of INSTRUMENT_CATEGORIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-btn${this.activeInstrumentCategory === cat ? ' is-active' : ''}`;
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        this.activeInstrumentCategory = cat;
        this._renderInstrumentBrowser();
      });
      this.el.instrumentCategoryBar.appendChild(btn);
    }

    // Instrument Cards
    this.el.instrumentGrid.innerHTML = '';
    const filtered = INSTRUMENT_CATALOG.filter(
      (inst) => this.activeInstrumentCategory === 'All' || inst.category === this.activeInstrumentCategory
    );

    for (const inst of filtered) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `inst-card${inst.id === this.spark.play.instrumentId ? ' is-selected' : ''}`;
      card.setAttribute('role', 'option');
      card.setAttribute('aria-selected', String(inst.id === this.spark.play.instrumentId));

      const nameEl = document.createElement('span');
      nameEl.className = 'inst-card-name';
      nameEl.textContent = inst.name;

      const catEl = document.createElement('span');
      catEl.className = 'inst-card-cat';
      catEl.textContent = inst.category;

      card.append(nameEl, catEl);
      card.addEventListener('click', async () => {
        await this._ensureUnlocked(false);
        this.spark.play.instrumentId = inst.id;
        this.instruments.setInstrument(inst.id);
        this.el.activeInstrumentDesc.textContent = `${inst.name} · ${inst.desc}`;
        this._renderInstrumentBrowser();
        this._renderPerformancePads();
        this._updateContractInspector();
        this._scheduleAutoSave();
      });
      this.el.instrumentGrid.appendChild(card);
    }

    const activeInst = INSTRUMENT_CATALOG.find((i) => i.id === this.spark.play.instrumentId) || INSTRUMENT_CATALOG[0];
    this.el.activeInstrumentDesc.textContent = `${activeInst.name} · ${activeInst.desc}`;
  }

  _getPadDescriptors() {
    const isDrums = this.spark.play.instrumentId === 'studio-kit';
    const scaleNotes = getKeyScaleMidiNotes(this.spark.key, this.spark.play.octave);
    const mappings = this.midiManager.profile.mappings || [];

    return Array.from({ length: 8 }, (_, idx) => {
      const targetId = `pad-${idx + 1}`;
      const mapEntry = mappings.find((m) => m.target === targetId);
      const midiHint = mapEntry ? `${mapEntry.msgType === 'note' ? 'N' : 'CC'}${mapEntry.code}` : '';

      if (isDrums) {
        const slot = DRUM_PAD_SLOTS[idx];
        return {
          index: idx,
          isDrum: true,
          drumId: slot.id,
          midi: slot.midi,
          label: slot.label,
          sub: slot.short,
          midiHint,
        };
      }
      const midi = scaleNotes[idx] ?? 60 + idx;
      return {
        index: idx,
        isDrum: false,
        drumId: null,
        midi,
        label: midiToNoteName(midi),
        sub: `Deg ${idx + 1}`,
        midiHint,
      };
    });
  }

  _renderPerformancePads() {
    const descriptors = this._getPadDescriptors();
    const isDrums = this.spark.play.instrumentId === 'studio-kit';
    this.el.padsInstrumentBadge.textContent = isDrums ? 'Studio Drum Kit (One-Shot)' : `${this.spark.key} Scale`;

    this.el.perfPadGrid.innerHTML = '';
    for (const pad of descriptors) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `perf-pad${this.activePadIndices.has(pad.index) ? ' is-active' : ''}`;
      btn.dataset.padIndex = String(pad.index);

      const labelSpan = document.createElement('span');
      labelSpan.className = 'perf-pad-label';
      labelSpan.textContent = pad.label;

      btn.title = [`Pad ${pad.index + 1}`, pad.midiHint, pad.sub].filter(Boolean).join(' · ');
      btn.append(labelSpan);

      btn.addEventListener('pointerdown', async (e) => {
        e.preventDefault();
        if (btn.setPointerCapture) {
          try {
            btn.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
        const rect = btn.getBoundingClientRect();
        const relY = rect.height > 0 ? Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)) : 0.7;
        const velocity = Math.round(62 + relY * 65);
        await this._triggerPerformancePad(pad.index, true, velocity, e.pointerId);
      });

      const releasePointer = (e) => {
        if (this.activePadPointers.has(e.pointerId)) {
          this._triggerPerformancePad(pad.index, false, 0, e.pointerId);
        }
      };
      btn.addEventListener('pointerup', releasePointer);
      btn.addEventListener('pointercancel', releasePointer);
      btn.addEventListener('lostpointercapture', releasePointer);

      this.el.perfPadGrid.appendChild(btn);
    }
  }

  async _triggerPerformancePad(padIndex, active, velocity = 104, pointerId = null) {
    const descriptors = this._getPadDescriptors();
    const pad = descriptors[padIndex];
    if (!pad) return;

    const voiceKey = `pad-${padIndex}`;
    const btnEl = this.el.perfPadGrid.querySelector(`[data-pad-index="${padIndex}"]`);

    if (active) {
      const run = this.transport.generation;
      const press = { padIndex, midi: pad.midi, voiceKey };
      if (pointerId !== null) this.activePadPointers.set(pointerId, press);
      const ready = await this._ensureUnlocked(false);
      if (pointerId !== null && this.activePadPointers.get(pointerId) !== press) return;
      if (!ready || run !== this.transport.generation) {
        if (pointerId !== null) this.activePadPointers.delete(pointerId);
        return;
      }
      this.activePadIndices.add(padIndex);
      if (btnEl) {
        btnEl.style.setProperty('--strike', String(0.12 + velocity / 420));
        btnEl.classList.add('is-active');
      }

      if (pad.isDrum) {
        this.instruments.triggerDrum(pad.drumId, velocity);
        this.lumen.triggerPerformanceBurst(velocity / 127, false);
        this._recordOneShotMidiNote(pad.midi, velocity, 9);
      } else {
        this.instruments.noteOn(pad.midi, velocity, { voiceKey });
        this.lumen.triggerPerformanceBurst(velocity / 127, true);
        this._recordMidiNoteStart(pad.midi, velocity, 0);
      }
      return;
    }

    if (pointerId !== null) this.activePadPointers.delete(pointerId);
    this.activePadIndices.delete(padIndex);
    if (btnEl) btnEl.classList.remove('is-active');
    if (!pad.isDrum) {
      this.instruments.noteOff(voiceKey);
      this._recordMidiNoteEnd(pad.midi);
    }
  }

  _getKeyboardOctaveCount() {
    return this.mobileKbQuery && this.mobileKbQuery.matches ? 1 : 2;
  }

  _renderMidiKeyboard() {
    if (!this.el.midiKeyboard) return;
    const octaveCount = this._getKeyboardOctaveCount();
    const startMidi = (this.spark.play.octave + 1) * 12;
    const endMidi = startMidi + octaveCount * 12 - 1;
    this.el.midiKbRangeLabel.textContent = `${midiToNoteName(startMidi)}–${midiToNoteName(endMidi)}`;
    this.el.midiKeyboard.classList.toggle('is-single-octave', octaveCount === 1);
    this.el.midiKeyboard.innerHTML = '';

    const whiteSemis = new Set([0, 2, 4, 5, 7, 9, 11]);
    const whiteCount = octaveCount * 7;
    let whiteIdx = 0;

    const attachPointer = (keyEl, midi) => {
      keyEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (keyEl.setPointerCapture) {
          try {
            keyEl.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
        }
        const rect = keyEl.getBoundingClientRect();
        const relY = rect.height > 0 ? Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)) : 0.7;
        const vel = Math.round(64 + relY * 60);
        this._triggerPlayNoteOn(midi, vel, 'pointer');
      });
      const stop = () => this._triggerPlayNoteOff(midi);
      keyEl.addEventListener('pointerup', stop);
      keyEl.addEventListener('pointercancel', stop);
      keyEl.addEventListener('lostpointercapture', stop);
    };

    for (let m = startMidi; m <= endMidi; m++) {
      if (whiteSemis.has(m % 12)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'midi-key-white';
        btn.dataset.midi = String(m);
        if (this.activeKeyboardNotes.has(m)) btn.classList.add('is-active');
        btn.textContent = m % 12 === 0 ? midiToNoteName(m) : '';
        btn.setAttribute('aria-label', midiToNoteName(m));
        attachPointer(btn, m);
        this.el.midiKeyboard.appendChild(btn);
        whiteIdx++;
      } else {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'midi-key-black';
        btn.dataset.midi = String(m);
        btn.style.left = `${(whiteIdx / whiteCount) * 100}%`;
        if (this.activeKeyboardNotes.has(m)) btn.classList.add('is-active');
        btn.setAttribute('aria-label', midiToNoteName(m));
        attachPointer(btn, m);
        this.el.midiKeyboard.appendChild(btn);
      }
    }
    this._updateMidiKbSummary();
  }

  async _triggerPlayNoteOn(midi, velocity = 98) {
    const run = this.transport.generation;
    const press = {};
    this.pendingKeys.set(midi, press);
    const ready = await this._ensureUnlocked(false);
    if (this.pendingKeys.get(midi) !== press) return;
    this.pendingKeys.delete(midi);
    if (!ready || run !== this.transport.generation) return;
    this.activeKeyboardNotes.add(midi);
    this.instruments.noteOn(midi, velocity);
    this.lumen.triggerPerformanceBurst(velocity / 127, true);
    this._recordMidiNoteStart(midi, velocity, this.spark.play.instrumentId === 'studio-kit' ? 9 : 0);
    this._syncKeyboardKeyHighlights();

    // Update Messina harmony voicing cleanly if Messina is enabled
    if (this.spark.harmonizer.enabled) {
      const chordMidi = buildFourVoiceMidiFromHeld(this.activeKeyboardNotes);
      if (chordMidi) {
        const freqs = chordMidi.map(midiToFreq);
        this._applyActiveChord(
          {
            roman: 'KEY',
            symbol: this.activeKeyboardNotes.size === 1 ? midiToNoteName(chordMidi[0]) : `Chord (${this.activeKeyboardNotes.size}n)`,
            midi: chordMidi,
            freqs,
            rootFreq: freqs[0] * 2,
          },
          false
        );
      }
    }
    this._updateMidiKbSummary();
  }

  _triggerPlayNoteOff(midi) {
    this.pendingKeys.delete(midi);
    if (!this.activeKeyboardNotes.has(midi)) return;
    this.activeKeyboardNotes.delete(midi);
    this.instruments.noteOff(midi);
    this._recordMidiNoteEnd(midi);
    this._syncKeyboardKeyHighlights();
    this._updateMidiKbSummary();
  }

  _releaseHeldKeyboardVisuals() {
    this.activeKeyboardNotes.clear();
    this._syncKeyboardKeyHighlights();
    this._updateMidiKbSummary();
  }

  _releaseAllPlayVoices() {
    this._flushOpenMidiNotes();
    this.activeKeyboardNotes.clear();
    this.activePadIndices.clear();
    this.activePadPointers.clear();
    this.pendingKeys.clear();
    this.instruments.panic();
    this.instruments.setSustain(this.spark.play.sustain);
    this._syncKeyboardKeyHighlights();
    this.el.perfPadGrid.querySelectorAll('.perf-pad.is-active').forEach((el) => el.classList.remove('is-active'));
    this._updateMidiKbSummary();
  }

  _triggerPanic() {
    this.spark.play.sustain = false;
    this.el.playSustainBtn.setAttribute('aria-pressed', 'false');
    return this._stopAll();
  }

  _syncKeyboardKeyHighlights() {
    const keys = this.el.midiKeyboard.querySelectorAll('[data-midi]');
    keys.forEach((el) => {
      el.classList.toggle('is-active', this.activeKeyboardNotes.has(Number(el.dataset.midi)));
    });
  }

  _isMidiCaptureActive() {
    return Boolean(this.engine.isRecording || this.midiStandaloneRec);
  }

  _recordMidiNoteStart(midi, velocity, channel = 0) {
    if (!this._isMidiCaptureActive()) return;
    const now = this.engine.audioCtx.currentTime * 1000;
    if (this.engine.isRecording) {
      this.activeMidiNoteStarts.set(midi, { startEpoch: now, originEpoch: this.recStartEpoch, velocity, channel });
    } else {
      if (this.midiCaptureOriginMs == null) this.midiCaptureOriginMs = now;
      this.activeMidiNoteStarts.set(midi, { startEpoch: now, originEpoch: this.midiCaptureOriginMs, velocity, channel });
    }
  }

  _recordMidiNoteEnd(midi) {
    const entry = this.activeMidiNoteStarts.get(midi);
    if (!entry) return;
    this.activeMidiNoteStarts.delete(midi);
    const origin = entry.originEpoch ?? entry.startEpoch;
    const startMs = Math.max(0, Math.round(entry.startEpoch - origin));
    const durationMs = Math.max(80, Math.round(this.engine.audioCtx.currentTime * 1000 - entry.startEpoch));
    this.spark.playedMidiNotes.push({
      midi,
      startMs,
      durationMs,
      velocity: entry.velocity || 96,
      channel: entry.channel ?? 0,
    });
    if (this.spark.playedMidiNotes.length > 512) this.spark.playedMidiNotes.shift();
    this._updateMidiKbSummary();
    this._updateContractInspector();
    this._scheduleAutoSave();
  }

  _recordOneShotMidiNote(midi, velocity, channel = 9) {
    if (!this._isMidiCaptureActive()) return;
    const now = this.engine.audioCtx.currentTime * 1000;
    const origin = this.engine.isRecording
      ? this.recStartEpoch
      : (this.midiCaptureOriginMs ?? (this.midiCaptureOriginMs = now));
    this.spark.playedMidiNotes.push({
      midi,
      startMs: Math.max(0, Math.round(now - origin)),
      durationMs: 120,
      velocity,
      channel,
    });
    this._updateMidiKbSummary();
    this._updateContractInspector();
    this._scheduleAutoSave();
  }

  _flushOpenMidiNotes() {
    for (const midi of Array.from(this.activeMidiNoteStarts.keys())) {
      this._recordMidiNoteEnd(midi);
    }
  }

  _updateMidiKbSummary() {
    if (!this.el.midiKbSummary) return;
    const count = (this.spark.playedMidiNotes || []).length;
    const modeLabel = this.engine.isRecording
      ? 'Recording MIDI (locked to audio take)'
      : this.midiStandaloneRec
        ? 'Recording MIDI (standalone)'
        : 'Free play (Rec MIDI to capture)';
    this.el.midiKbSummary.textContent = `${modeLabel} · ${count} ${count === 1 ? 'note' : 'notes'}`;
  }

  /* =========================================================
     Play Workspace: 16-Step Sequencer
     ========================================================= */
  _toggleSequencerPlayback() {
    return this.sequencer.isPlaying ? this._stopAll() : this._play('pattern');
  }

  _syncSequencerControlsUI() {
    this.el.seqPlayBtn.setAttribute('aria-pressed', String(this.sequencer.isPlaying));
    this.el.seqPlayBtn.textContent = this.sequencer.isPlaying ? 'Stop Pattern' : 'Play Pattern';
    this.el.seqUndoBtn.disabled = !this.sequencer.canUndo();
    this.el.seqSwingSlider.value = String(this.sequencer.state.swing);
    this.el.seqSwingVal.textContent = `${this.sequencer.state.swing}%`;
    this.el.seqLenBtns.forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.seqLen) === this.sequencer.state.length);
    });
  }

  _renderSequencerTracks() {
    const st = this.sequencer.state;
    this._syncSequencerControlsUI();
    this.el.seqTracksList.innerHTML = '';

    st.tracks.forEach((track, tIdx) => {
      const row = document.createElement('div');
      row.className = `seq-track-row${track.muted ? ' is-muted' : ''}`;

      const head = document.createElement('div');
      head.className = 'seq-track-header';
      const name = document.createElement('span');
      name.className = 'seq-track-name';
      name.textContent = track.name;

      const btns = document.createElement('div');
      btns.className = 'seq-track-btns';

      const mBtn = document.createElement('button');
      mBtn.type = 'button';
      mBtn.className = `seq-ms-btn${track.muted ? ' is-mute-on' : ''}`;
      mBtn.textContent = 'M';
      mBtn.title = `Mute ${track.name}`;
      mBtn.addEventListener('click', () => {
        this.sequencer.toggleMute(tIdx);
        this._renderSequencerTracks();
        this._scheduleAutoSave();
      });

      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = `seq-ms-btn${track.solo ? ' is-solo-on' : ''}`;
      sBtn.textContent = 'S';
      sBtn.title = `Solo ${track.name}`;
      sBtn.addEventListener('click', () => {
        this.sequencer.toggleSolo(tIdx);
        this._renderSequencerTracks();
        this._scheduleAutoSave();
      });

      btns.append(mBtn, sBtn);
      head.append(name, btns);

      const grid = document.createElement('div');
      grid.className = 'seq-steps-grid';

      for (let s = 0; s < 16; s++) {
        const lvl = Number(track.steps[s] || 0);
        const stepBtn = document.createElement('button');
        stepBtn.type = 'button';
        stepBtn.className = 'seq-step-btn';
        stepBtn.dataset.stepIndex = String(s);
        if (s % 4 === 0) stepBtn.classList.add('is-beat-start');
        if (lvl === 1) stepBtn.classList.add('is-step-on');
        if (lvl === 2) stepBtn.classList.add('is-step-accent');
        if (s >= st.length) stepBtn.classList.add('is-inactive-len');
        if (s === this.activeStepVisual) stepBtn.classList.add('is-playhead');
        stepBtn.textContent = lvl === 2 ? '!' : String(s + 1);
        stepBtn.setAttribute('aria-label', `${track.name} step ${s + 1}`);
        stepBtn.addEventListener('click', async () => {
          const run = this.transport.generation;
          if (!await this._ensureUnlocked(false) || run !== this.transport.generation) return;
          this.sequencer.cycleStep(tIdx, s);
          this._renderSequencerTracks();
          this._scheduleAutoSave();
        });
        grid.appendChild(stepBtn);
      }

      row.append(head, grid);
      this.el.seqTracksList.appendChild(row);
    });
  }

  _highlightSequencerStep(stepIdx) {
    this.activeStepVisual = stepIdx;
    const allSteps = this.el.seqTracksList.querySelectorAll('.seq-step-btn');
    allSteps.forEach((btn) => {
      btn.classList.toggle('is-playhead', stepIdx >= 0 && Number(btn.dataset.stepIndex) === stepIdx);
    });
  }

  /* =========================================================
     Standalone Hardware Web MIDI & Numark Mixtrack II
     ========================================================= */
  _initMidiUI() {
    // Populate Learn target dropdown
    this.el.midiLearnTargetSelect.innerHTML = '';
    for (const t of MIDI_TARGETS) {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.label;
      this.el.midiLearnTargetSelect.appendChild(opt);
    }

    const smoothPct = Math.round((this.midiManager.profile.smoothing ?? 0.35) * 100);
    this.el.midiSmoothingSlider.value = String(smoothPct);
    this.el.midiSmoothingVal.textContent = `${smoothPct}%`;

    if (!this.midiManager.isSupported) {
      this.el.connectMidiBtn.disabled = true;
      this.el.connectMidiBtn.textContent = 'USB MIDI Unavailable';
      this.el.midiLearnBtn.disabled = true;
      this.el.midiSummaryMeta.textContent = this.isIOS ? 'iOS: Touch Pads' : 'Browser: No Web MIDI';
      this.el.midiStatusText.textContent = this.isIOS
        ? 'iOS Safari does not expose USB Web MIDI — use the 8 multi-touch pads and keyboard above.'
        : 'Web MIDI is unsupported in this browser (use Chrome/Edge for Numark Mixtrack II, or play on-screen pads).';
    }
    this._renderMidiMappings();
  }

  async _connectMidiHardware() {
    await this._ensureUnlocked(false);
    try {
      const inputs = await this.midiManager.connect();
      if (inputs.length === 0) {
        this.el.midiStatusText.textContent = 'Web MIDI Ready · Plug in your Numark Mixtrack II or USB controller';
        this.showToast('Web MIDI active — waiting for controller');
      } else {
        this.showToast(`MIDI connected: ${inputs.map((i) => i.name).join(', ')}`);
      }
    } catch (err) {
      this.showToast(err.message || 'Web MIDI unavailable');
    }
  }

  _handleMidiDevices(inputs) {
    const connected = inputs.length > 0;
    const names = connected ? inputs.map((i) => i.name).join(' · ') : null;
    this.spark.midi = { connected, deviceName: names, profileName: this.midiManager.profile.name };
    this.el.connectMidiBtn.textContent = connected ? 'MIDI Connected' : 'Connect MIDI';
    this.el.midiSummaryMeta.textContent = connected ? names : `Ready · ${this.midiManager.profile.name}`;
    this.el.midiStatusText.textContent = connected
      ? `Connected: ${names} · Active profile: ${this.midiManager.profile.name}`
      : 'Web MIDI active · No hardware controller detected';
    this._updateContractInspector();
  }

  _handleMidiLearnComplete(info) {
    this.el.midiLearnBtn.setAttribute('aria-pressed', 'false');
    this.el.midiLearnBtn.textContent = 'MIDI Learn';
    const conflictNote = info.replacedConflict ? ` (reassigned from ${info.replacedConflict})` : '';
    this.el.midiStatusText.textContent = `Mapped ${info.rawDesc} -> ${info.targetLabel}${conflictNote}`;
    this.showToast(`Mapped ${info.targetLabel}${conflictNote}`);
  }

  _handleMidiMappedPad(ev) {
    const padNum = Number(ev.target.replace('pad-', ''));
    if (padNum >= 1 && padNum <= 8) {
      this._triggerPerformancePad(padNum - 1, ev.active, ev.velocity || 104);
    }
  }

  _handleMidiMappedContinuous(ev) {
    const n = ev.norm;
    if (ev.target === 'filter-cutoff') {
      const hz = Math.round(220 + n * (9000 - 220));
      this.el.playFilterSlider.value = String(hz);
      this.el.playFilterVal.textContent = hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${hz} Hz`;
      this.spark.noodleGraph.nodes.filter.enabled = true;
      this.spark.noodleGraph.nodes.filter.value = hz;
      this.instruments.setFilterCutoff(hz);
    } else if (ev.target === 'delay-mix') {
      const pct = Math.round(n * 75);
      this.el.playDelaySlider.value = String(pct);
      this.el.playDelayVal.textContent = `${pct}%`;
      this.spark.noodleGraph.nodes.delay.enabled = pct > 0;
      this.spark.noodleGraph.nodes.delay.value = pct;
      this.instruments.setDelayMix(pct);
    } else if (ev.target === 'drive-amount') {
      const pct = Math.round(n * 100);
      this.spark.noodleGraph.nodes.drive.enabled = pct > 0;
      this.spark.noodleGraph.nodes.drive.value = pct;
      this.instruments.setDriveAmount(pct);
    } else if (ev.target === 'master-volume') {
      const pct = Math.round(n * 100);
      this.el.playVolumeSlider.value = String(pct);
      this.el.playVolumeVal.textContent = `${pct}%`;
      this.spark.noodleGraph.nodes.output.value = pct;
      this.instruments.setMasterVolume(pct);
    } else if (ev.target === 'seq-swing') {
      const pct = Math.round(n * 60);
      this.sequencer.setSwing(pct);
    } else if (ev.target === 'messina-mix') {
      this._setHarmonyMixPct(Math.round(n * 100));
    }
    this.el.midiStatusText.textContent = `${ev.deviceName} · ${ev.target} (${ev.detectedMode}) · ${Math.round(n * 100)}%`;
  }

  _handleMidiMappedAction(ev) {
    if (ev.target === 'transport-rec') this._toggleRecording();
    else if (ev.target === 'transport-play') this._toggleSharedTransport();
    else if (ev.target === 'panic') this._triggerPanic();
  }

  _handleMidiUnmappedNote(ev) {
    if (ev.active) {
      this._triggerPlayNoteOn(ev.note, ev.velocity || 96);
    } else {
      this._triggerPlayNoteOff(ev.note);
    }
  }

  _handleMidiDisconnectCleanup(info) {
    for (const note of info.notes || []) this._triggerPlayNoteOff(note);
    for (const pt of info.padTargets || []) {
      const num = Number(pt.replace('pad-', ''));
      if (num >= 1 && num <= 8) this._triggerPerformancePad(num - 1, false, 0);
    }
    this.showToast('MIDI controller disconnected — released active notes');
  }

  _renderMidiMappings() {
    this.el.midiMappingsList.innerHTML = '';
    const mappings = this.midiManager.profile.mappings || [];
    if (!mappings.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No MIDI mappings assigned. Select a target above and click MIDI Learn, or load Numark Mixtrack II.';
      this.el.midiMappingsList.appendChild(empty);
      return;
    }

    for (const m of mappings) {
      const targetDef = MIDI_TARGETS.find((t) => t.id === m.target);
      const row = document.createElement('div');
      row.className = 'midi-map-row';

      const info = document.createElement('div');
      info.className = 'midi-map-info';
      const title = document.createElement('span');
      title.className = 'midi-map-target';
      title.textContent = targetDef ? targetDef.label : m.target;
      const code = document.createElement('span');
      code.className = 'midi-map-code mono-num';
      const chStr = m.channel ? `Ch ${m.channel}` : 'Any Ch';
      code.textContent = `${chStr} · ${m.msgType === 'cc' ? `CC ${m.code}` : `Note ${m.code} (${midiToNoteName(m.code)})`}`;
      info.append(title, code);

      const ctrls = document.createElement('div');
      ctrls.className = 'midi-map-controls';

      if (m.msgType === 'cc' && targetDef?.kind === 'continuous') {
        const encSelect = document.createElement('select');
        encSelect.className = 'studio-select studio-select-compact';
        encSelect.setAttribute('aria-label', `Encoding mode for ${title.textContent}`);
        for (const mode of JOG_ENCODING_MODES) {
          const opt = document.createElement('option');
          opt.value = mode.id;
          opt.textContent = mode.label;
          if (m.encoding === mode.id) opt.selected = true;
          encSelect.appendChild(opt);
        }
        encSelect.addEventListener('change', () => {
          this.midiManager.updateMappingEncoding(m.id, encSelect.value);
        });
        ctrls.appendChild(encSelect);
      }

      const remBtn = document.createElement('button');
      remBtn.type = 'button';
      remBtn.className = 'btn-text';
      remBtn.textContent = 'Remove';
      remBtn.addEventListener('click', () => this.midiManager.removeMapping(m.id));
      ctrls.appendChild(remBtn);

      row.append(info, ctrls);
      this.el.midiMappingsList.appendChild(row);
    }
  }

  /* =========================================================
     Chords & Rhythm Strip (Play Workspace)
     ========================================================= */
  _applyActiveChord(chordObj, audition = false) {
    this.spark.activeChord = chordObj;
    this.el.activeChordDisplay.textContent = chordObj.symbol;
    this.el.activeVoicesDisplay.textContent = chordObj.midi.map(midiToNoteName).join(' · ');
    this.lumen.setChordMidi(chordObj.midi);

    if (this.engine.isUnlocked) {
      this.engine.setHarmonizerChord(chordObj.freqs, chordObj.rootFreq, false);
    }
    if (audition && this.instruments.initialized) {
      this._soundChord(chordObj, this.engine.audioCtx.currentTime);
    }
  }

  _soundChord(chordObj, at) {
    chordObj.midi.forEach((m, idx) => {
      this.instruments.noteOn(m, 78, {
        instrumentId: this.spark.play.instrumentId === 'studio-kit' ? 'warm-ep' : this.spark.play.instrumentId,
        atTime: at + idx * 0.014,
        durationSec: 0.72,
      });
    });
    this.lumen.triggerPerformanceBurst(0.55, true);
  }

  _renderChordPads() {
    const chords = getKeyChords(this.spark.key);
    this.el.chordPadGrid.innerHTML = '';

    for (const ch of chords) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chord-pad${this.spark.activeChord?.symbol === ch.symbol ? ' is-selected' : ''}`;
      const roman = document.createElement('span');
      roman.className = 'chord-pad-roman mono-num';
      roman.textContent = ch.roman;
      const sym = document.createElement('span');
      sym.className = 'chord-pad-symbol';
      sym.textContent = ch.symbol;
      btn.append(roman, sym);
      btn.addEventListener('click', async () => {
        const run = this.transport.generation;
        if (!await this._ensureUnlocked(false) || run !== this.transport.generation) return;
        this._applyActiveChord(ch, true);
        if (this.spark.progression.length < 8) {
          this.spark.progression.push(ch);
        }
        this._renderChordPads();
        this._renderProgression();
        this._updateForgeSessionHint();
        this._updateContractInspector();
        this._scheduleAutoSave();
      });
      this.el.chordPadGrid.appendChild(btn);
    }
  }

  _renderProgression() {
    this.el.progressionStrip.innerHTML = '';
    this.spark.progression.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `prog-step-btn${idx === this.progPlayingIdx ? ' is-playing' : ''}`;
      const sym = document.createElement('span');
      sym.textContent = ch.symbol;
      const rem = document.createElement('span');
      rem.className = 'prog-step-remove';
      rem.textContent = '×';
      btn.append(sym, rem);
      btn.addEventListener('click', () => {
        if (this.spark.progression.length > 1) {
          this.spark.progression.splice(idx, 1);
          this._renderProgression();
          this._updateForgeSessionHint();
          this._updateContractInspector();
          this._scheduleAutoSave();
        }
      });
      this.el.progressionStrip.appendChild(btn);
    });
  }

  _toggleProgressionPlayback() {
    if (['session', 'chords'].includes(this.transport.mode)) return this._stopAll();
    if (this.spark.progression.length) return this._play('chords');
  }

  _renderRhythmGrid() {
    this.el.rhythmGrid.innerHTML = '';
    let hitCount = 0;
    this.spark.rhythmSteps.forEach((isHit, idx) => {
      if (isHit) hitCount++;
      const stepBtn = document.createElement('button');
      stepBtn.type = 'button';
      stepBtn.className = 'rhythm-step';
      if (idx % 4 === 0) stepBtn.classList.add('is-downbeat');
      if (isHit) stepBtn.classList.add('is-hit');
      stepBtn.setAttribute('aria-label', `Rhythm step ${idx + 1}`);
      stepBtn.addEventListener('click', () => {
        this.spark.rhythmSteps[idx] = !this.spark.rhythmSteps[idx];
        this._renderRhythmGrid();
        this._updateContractInspector();
        this._scheduleAutoSave();
      });
      this.el.rhythmGrid.appendChild(stepBtn);
    });
    this.el.rhythmSummary.textContent = `${hitCount}/16 grid steps · ${this.spark.rhythmOnsetsMs.length} live taps`;
  }

  /* =========================================================
     Forge Workspace (36 Sketches, Preview, Variation, Locks, Branches)
     ========================================================= */
  _initForgeUI() {
    this.el.forgeStyleSelect.innerHTML = '';
    for (const s of FORGE_STYLES) {
      const opt = document.createElement('option');
      opt.value = s;
      opt.textContent = s === 'All' ? 'All Styles (9)' : s;
      this.el.forgeStyleSelect.appendChild(opt);
    }

    this.el.forgeMoodSelect.innerHTML = '';
    for (const m of FORGE_MOODS) {
      const opt = document.createElement('option');
      opt.value = m;
      opt.textContent = m === 'All' ? 'All Moods' : m;
      this.el.forgeMoodSelect.appendChild(opt);
    }
    this._updateForgeSessionHint();
  }

  _getFilteredForgeSketches() {
    return FORGE_SKETCHES.filter((sk) => {
      const styleOk = this.forgeFilterStyle === 'All' || sk.style === this.forgeFilterStyle;
      const moodOk = this.forgeFilterMood === 'All' || sk.mood === this.forgeFilterMood;
      return styleOk && moodOk;
    });
  }

  _updateForgeSessionHint() {
    const humCount = (this.spark.hummedNotes || []).length;
    const humNote = humCount > 0 ? ` · ${humCount} hummed notes detected` : '';
    const layerCount = this.spark.layers.filter((l) => l.durationMs > 0).length;
    const takeNote = layerCount > 0 ? ` · ${layerCount} human ${layerCount === 1 ? 'take' : 'takes'} protected` : ' · Human takes untouched';
    this.el.forgeSessionHint.textContent = `Session: ${this.spark.key} · ${this.spark.bpm} BPM · ${this.spark.progression.length} chords${humNote}${takeNote}`;
  }

  _refreshForgeSketchWithAdaptation() {
    const base = FORGE_SKETCHES.find((s) => s.id === this.spark.forge.activeSketchId) || FORGE_SKETCHES[0];
    this.forgeCurrentSketch = this.forgeMatchSession
      ? adaptSketchToSession(base, {
          targetKey: this.spark.key,
          targetBpm: this.spark.bpm,
          userChords: this.spark.progression,
          locks: this.forgeLocks,
        })
      : adaptSketchToSession(base);

    if (this.forgePreview.isPlaying) {
      this.forgePreview.updateControls({ sketch: this.forgeCurrentSketch });
    }
    this._renderForgeActiveSpotlight();
  }

  _selectForgeSketch(sketch) {
    this.spark.forge.activeSketchId = sketch.id;
    this.spark.forge.activeSketchName = sketch.name;
    this.forgeVariantCounter = 0;
    this._refreshForgeSketchWithAdaptation();
    this._renderForgeSketches();
  }

  _renderForgeSketches() {
    renderSketches(this.el, {
      list: this._getFilteredForgeSketches(),
      total: FORGE_SKETCHES.length,
      activeId: this.spark.forge.activeSketchId,
      onSelect: sketch => this._selectForgeSketch(sketch),
    });
  }

  _renderForgeActiveSpotlight() {
    renderSpotlight(this.el, {
      sk: this.forgeCurrentSketch,
      variant: this.forgeVariantCounter,
      canUndo: this.forgeUndoStack.length > 0,
      branches: this.spark.forge.branches || [],
      onBranch: branch => {
        this._applyCommittedBranchSnapshot(branch.snapshot);
        this.showToast(`Switched to branch "${branch.label}"`);
      },
    });
  }

  _toggleForgeListen() {
    return this.forgePreview.isPlaying ? this._stopAll() : this._play('preview');
  }

  _forgePickFreshSketch() {
    const pool = this._getFilteredForgeSketches();
    if (!pool.length) return;
    const candidates = pool.filter((s) => s.id !== this.spark.forge.activeSketchId);
    const chosen = candidates.length
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : pool[0];
    this._selectForgeSketch(chosen);
    this.showToast(`Loaded Forge sketch: ${chosen.name} (${chosen.style})`);
  }

  _forgeTryVariation() {
    this.forgeVariantCounter++;
    this.forgeCurrentSketch = createMusicalVariation(this.forgeCurrentSketch, {
      locks: this.forgeLocks,
      energy: this.forgeEnergy,
      variantSeed: this.forgeVariantCounter,
    });
    if (this.forgePreview.isPlaying) {
      this.forgePreview.updateControls({ sketch: this.forgeCurrentSketch });
    }
    this._renderForgeActiveSpotlight();
    const lockedNames = Object.entries(this.forgeLocks)
      .filter(([, v]) => v)
      .map(([k]) => k);
    this.showToast(
      lockedNames.length
        ? `Variation ${this.forgeVariantCounter} ready (kept ${lockedNames.join(', ')} locked)`
        : `Variation ${this.forgeVariantCounter} ready`
    );
  }

  _captureForgeSessionSnapshot() {
    return {
      key: this.spark.key,
      bpm: this.spark.bpm,
      progression: this.spark.progression.map((c) => ({ ...c, midi: [...c.midi], freqs: [...(c.freqs || c.midi.map(midiToFreq))] })),
      sequencer: cloneSequencerState(this.sequencer.state),
      instrumentId: this.spark.play.instrumentId,
    };
  }

  _applyCommittedBranchSnapshot(snap) {
    this.spark.key = snap.key;
    this.spark.bpm = snap.bpm;
    this.el.keySelect.value = snap.key;
    this._refreshKeyHint();
    this.el.bpmInput.value = String(snap.bpm);
    this.spark.progression = snap.progression;
    if (snap.progression[0]) this._applyActiveChord(snap.progression[0], false);
    this.sequencer.setState(snap.sequencer, false);
    this.spark.play.instrumentId = snap.instrumentId || this.spark.play.instrumentId;
    this.instruments.setInstrument(this.spark.play.instrumentId);
    this.instruments.setDelayTempo(this.spark.bpm);

    this._renderChordPads();
    this._renderProgression();
    this._renderSequencerTracks();
    this._renderInstrumentBrowser();
    this._renderPerformancePads();
    this._updateHeaderMeta();
    this._updateForgeSessionHint();
    this._updateContractInspector();
    this._scheduleAutoSave();
  }

  _forgeKeepParts(openPlayAfter = false) {
    // Push Undo snapshot (never touches human audio layers)
    this.forgeUndoStack.push(this._captureForgeSessionSnapshot());
    if (this.forgeUndoStack.length > 15) this.forgeUndoStack.shift();

    const sk = this.forgeCurrentSketch;

    // 1. Update key & BPM unless user chose Match My Session
    if (!this.forgeMatchSession) {
      if (KEY_ROOTS[sk.key]) {
        this.spark.key = sk.key;
        this.el.keySelect.value = sk.key;
        this._refreshKeyHint();
      }
      this.spark.bpm = sk.bpm;
      this.el.bpmInput.value = String(sk.bpm);
      this.instruments.setDelayTempo(sk.bpm);
    }

    // 2. Commit chords unless locked
    if (!this.forgeLocks.chords) {
      this.spark.progression = sk.chords.map((c) => ({
        roman: c.roman,
        symbol: c.symbol,
        midi: [...c.midi],
        freqs: c.midi.map(midiToFreq),
        rootFreq: midiToFreq(c.midi[0] + 12),
      }));
      this._applyActiveChord(this.spark.progression[0], false);
    }

    // 3. Commit sequencer drums & bass respecting locks
    const nextSeq = cloneSequencerState(this.sequencer.state);
    nextSeq.length = 16;
    nextSeq.swing = sk.swing || 0;

    if (!this.forgeLocks.drums) {
      nextSeq.tracks[0].steps = [...sk.drums.kick];
      nextSeq.tracks[1].steps = [...sk.drums.snare];
      nextSeq.tracks[2].steps = [...sk.drums.hat];
      nextSeq.tracks[3].steps = [...sk.drums.perc];
    }

    if (!this.forgeLocks.bass) {
      const rootMidi = (sk.chords[0]?.midi[0] ?? 48) - 12;
      nextSeq.tracks[4].instrumentId = sk.bassInst || 'upright-bass';
      nextSeq.tracks[4].steps = sk.bassPattern.map((v, i) => (v === null || v === undefined ? 0 : i % 4 === 0 ? 2 : 1));
      nextSeq.tracks[4].notes = sk.bassPattern.map((v) =>
        v === null || v === undefined ? Math.max(28, rootMidi) : Math.max(28, rootMidi + v)
      );
    }

    this.sequencer.setState(nextSeq, true);

    if (openPlayAfter) {
      this.spark.play.instrumentId = sk.chordInst || 'warm-ep';
      this.instruments.setInstrument(this.spark.play.instrumentId);
    }

    // Save clickable branch snapshot (max 6)
    const branchLabel = `${sk.name}${this.forgeVariantCounter ? ` v${this.forgeVariantCounter}` : ''}`;
    this.spark.forge.branches = [
      ...(this.spark.forge.branches || []).slice(-5),
      { label: branchLabel, snapshot: this._captureForgeSessionSnapshot() },
    ];

    this._renderChordPads();
    this._renderProgression();
    this._renderSequencerTracks();
    this._renderInstrumentBrowser();
    this._renderPerformancePads();
    this._renderForgeActiveSpotlight();
    this._updateHeaderMeta();
    this._updateForgeSessionHint();
    this._updateContractInspector();
    this._scheduleAutoSave();

    if (openPlayAfter) {
      if (this.forgePreview.isPlaying) this._stopAll();
      this._switchWorkspace('play');
      this.showToast(`Opened "${sk.name}" in Play — ready to perform & edit`);
    } else {
      this.showToast(`Kept parts from "${sk.name}" (Undo & Branch saved)`);
    }
  }

  _forgeUndoKeep() {
    const prev = this.forgeUndoStack.pop();
    if (!prev) return;
    this._applyCommittedBranchSnapshot(prev);
    this._renderForgeActiveSpotlight();
    this.showToast('Undid Forge part commit');
  }

  /* =========================================================
     Functional Noodle Chart Audio Signal Routing Editor
     ========================================================= */
  _initNoodleUI() {
    this.el.noodleFromSelect.innerHTML = '';
    this.el.noodleToSelect.innerHTML = '';

    for (const def of Object.values(NOODLE_NODE_DEFS)) {
      if (def.id !== 'output') {
        const opt = document.createElement('option');
        opt.value = def.id;
        opt.textContent = def.label;
        this.el.noodleFromSelect.appendChild(opt);
      }
      if (def.id !== 'source') {
        const opt = document.createElement('option');
        opt.value = def.id;
        opt.textContent = def.label;
        this.el.noodleToSelect.appendChild(opt);
      }
    }
    this.el.noodleFromSelect.value = 'source';
    this.el.noodleToSelect.value = 'drive';
  }

  _syncPlayToneSlidersFromGraph() {
    const g = this.spark.noodleGraph;
    const hz = Number(g.nodes.filter?.value ?? 4200);
    const del = Number(g.nodes.delay?.value ?? 18);
    const vol = Number(g.nodes.output?.value ?? 88);

    this.el.playFilterSlider.value = String(hz);
    this.el.playFilterVal.textContent = hz >= 1000 ? `${(hz / 1000).toFixed(1)} kHz` : `${hz} Hz`;
    this.el.playDelaySlider.value = String(del);
    this.el.playDelayVal.textContent = `${del}%`;
    this.el.playVolumeSlider.value = String(vol);
    this.el.playVolumeVal.textContent = `${vol}%`;
  }

  _renderNoodleChart() {
    const g = this.spark.noodleGraph;
    this.el.noodleBypassBtn.setAttribute('aria-pressed', String(g.enabled));
    this.el.noodleBypassBtn.textContent = g.enabled ? 'Graph Active' : 'Bypassed (Direct)';
    this.el.noodleSummaryMeta.textContent = g.enabled ? `${g.edges.length} active cables` : 'Bypassed';

    // 1. Render SVG graph (nodes + bezier cables)
    const svgNS = 'http://www.w3.org/2000/svg';
    this.el.noodleSvg.innerHTML = '';

    const edgesToDraw = g.enabled ? g.edges : [{ from: 'source', to: 'output' }];
    for (const edge of edgesToDraw) {
      const a = NOODLE_NODE_DEFS[edge.from];
      const b = NOODLE_NODE_DEFS[edge.to];
      if (!a || !b) continue;
      const x1 = a.x + 56;
      const y1 = a.y;
      const x2 = b.x - 42;
      const y2 = b.y;
      const cx = (x1 + x2) / 2;
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', g.enabled ? '#e5b567' : '#8a8d85');
      path.setAttribute('stroke-width', '2.5');
      path.setAttribute('stroke-opacity', g.enabled ? '0.85' : '0.45');
      this.el.noodleSvg.appendChild(path);
    }

    for (const def of Object.values(NOODLE_NODE_DEFS)) {
      const nodeState = g.nodes[def.id] || { enabled: true, value: def.defaultVal ?? 88 };
      const group = document.createElementNS(svgNS, 'g');
      const rect = document.createElementNS(svgNS, 'rect');
      rect.setAttribute('x', String(def.x - 40));
      rect.setAttribute('y', String(def.y - 22));
      rect.setAttribute('width', '96');
      rect.setAttribute('height', '44');
      rect.setAttribute('rx', '8');
      rect.setAttribute('fill', nodeState.enabled ? '#1c1f26' : '#12141a');
      rect.setAttribute(
        'stroke',
        def.fixed ? 'rgba(242,241,236,0.35)' : nodeState.enabled ? '#e5b567' : 'rgba(255,255,255,0.12)'
      );
      rect.setAttribute('stroke-width', '1.4');

      const label = document.createElementNS(svgNS, 'text');
      label.setAttribute('x', String(def.x + 8));
      label.setAttribute('y', String(def.y - 2));
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('fill', nodeState.enabled ? '#f2f1ec' : '#8a8d85');
      label.setAttribute('font-size', '10.5');
      label.setAttribute('font-family', 'Plus Jakarta Sans, sans-serif');
      label.setAttribute('font-weight', '600');
      label.textContent = def.label;

      const sub = document.createElementNS(svgNS, 'text');
      sub.setAttribute('x', String(def.x + 8));
      sub.setAttribute('y', String(def.y + 13));
      sub.setAttribute('text-anchor', 'middle');
      sub.setAttribute('fill', '#e5b567');
      sub.setAttribute('font-size', '9.5');
      sub.setAttribute('font-family', 'IBM Plex Mono, monospace');
      sub.textContent = def.paramLabel
        ? `${nodeState.enabled ? `${nodeState.value}${def.unit}` : 'OFF'}`
        : def.id === 'output'
          ? `${nodeState.value}%`
          : 'IN';

      group.append(rect, label, sub);
      this.el.noodleSvg.appendChild(group);
    }

    // 2. Render removable cable chips
    this.el.noodleEdgeChips.innerHTML = '';
    g.edges.forEach((edge, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'prog-step-btn';
      chip.innerHTML = `<span>${NOODLE_NODE_DEFS[edge.from]?.label || edge.from} → ${NOODLE_NODE_DEFS[edge.to]?.label || edge.to}</span><span class="prog-step-remove">×</span>`;
      chip.addEventListener('click', () => {
        g.edges.splice(idx, 1);
        this.instruments.applyNoodleGraph(g);
        this._renderNoodleChart();
        this._updateContractInspector();
        this._scheduleAutoSave();
      });
      this.el.noodleEdgeChips.appendChild(chip);
    });

    // 3. Render per-node live DSP cards
    this._renderNoodleNodesGrid();
  }

  _renderNoodleNodesGrid() {
    const g = this.spark.noodleGraph;
    this.el.noodleNodesGrid.innerHTML = '';
    for (const id of ['filter', 'drive', 'delay', 'space']) {
      const def = NOODLE_NODE_DEFS[id];
      const st = g.nodes[id];
      const card = document.createElement('div');
      card.className = 'noodle-node-card';

      const head = document.createElement('div');
      head.className = 'noodle-node-head';
      const title = document.createElement('span');
      title.className = 'noodle-node-title';
      title.textContent = def.label;
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'kb-ctrl-btn';
      toggle.setAttribute('aria-pressed', String(st.enabled));
      toggle.textContent = st.enabled ? 'On' : 'Off';
      toggle.addEventListener('click', () => {
        st.enabled = !st.enabled;
        this.instruments.applyNoodleGraph(g);
        this._renderNoodleChart();
        this._syncPlayToneSlidersFromGraph();
        this._scheduleAutoSave();
      });
      head.append(title, toggle);

      const valRow = document.createElement('div');
      valRow.className = 'slider-label-row';
      const pLbl = document.createElement('span');
      pLbl.className = 'field-label';
      pLbl.textContent = def.paramLabel;
      const pVal = document.createElement('span');
      pVal.className = 'mono-num slider-val';
      pVal.textContent = `${st.value} ${def.unit}`;
      valRow.append(pLbl, pVal);

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.className = 'studio-slider';
      slider.min = String(def.min);
      slider.max = String(def.max);
      slider.value = String(st.value);
      slider.addEventListener('input', () => {
        st.value = Number(slider.value);
        st.enabled = true;
        pVal.textContent = `${st.value} ${def.unit}`;
        this.instruments.applyNoodleGraph(g);
        this._syncPlayToneSlidersFromGraph();
      });

      card.append(head, valRow, slider);
      this.el.noodleNodesGrid.appendChild(card);
    }
  }

  /* =========================================================
     Lyrics, Memory Budget, Header Meta & Contract v1.2.0
     ========================================================= */
  _insertTextIntoLyrics(snippet) {
    const ta = this.el.lyricsTextarea;
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    ta.value = `${ta.value.slice(0, start)}${snippet}${ta.value.slice(end)}`;
    ta.focus();
    ta.selectionStart = ta.selectionEnd = start + snippet.length;
    this.spark.lyrics = ta.value;
    this._updateLyricsCount();
    this._updateContractInspector();
    this._scheduleAutoSave();
  }

  _updateLyricsCount() {
    const words = this.spark.lyrics.trim() ? this.spark.lyrics.trim().split(/\s+/).length : 0;
    this.el.lyricsWordCount.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
  }

  _updateHeaderMeta() {
    this.el.metaKeyDisplay.textContent = this.spark.key;
    this.el.metaBpmDisplay.textContent = `${this.spark.bpm} BPM`;
    const khz = (this.spark.audio.sampleRate / 1000).toFixed(1).replace(/\.0$/, '');
    this.el.metaFormatDisplay.textContent = `${khz} kHz / ${this.spark.audio.bitDepth}-bit WAV`;
  }

  _updateMemoryBudget() {
    const mem = estimateSessionMemory(this.spark.layers);
    const mb = (mem.totalBytes / (1024 * 1024)).toFixed(1);
    const mins = (mem.totalDurationMs / 60000).toFixed(1);
    this.el.memoryBudgetText.textContent = mem.nearLimit ? `${mb} MB · ${mins}m (export soon)` : `${mb} MB RAM`;
    this.el.memoryBudgetText.classList.toggle('is-warn', mem.nearLimit);
    if (mem.nearLimit && !this._memoryWarned) {
      this._memoryWarned = true;
      this.showToast('Session PCM memory is high for mobile browsers — export your DAW pack soon.');
    }
  }

  _updateContractInspector() {
    const manifest = buildSessionManifest(this.spark);
    const validation = validateSessionManifest(manifest);
    const pretty = JSON.stringify(manifest, null, 2);

    this.el.contractJsonPreview.textContent = pretty;
    this.el.manifestByteSize.textContent = formatBytes(new TextEncoder().encode(pretty).length);
    this.el.contractValidLabel.textContent = validation.valid
      ? `Schema Valid (v${manifest.schemaVersion})`
      : `Invalid (${validation.errors[0]})`;
    this.el.contractValidLabel.classList.toggle('is-invalid', !validation.valid);
    this.el.contractPackageSummary.textContent = `${validation.artifactCount} files in DAW bundle`;
  }

  /* =========================================================
     IndexedDB Vault (Save, Reopen, Duplicate, Confirm-Delete, Migration)
     ========================================================= */
  _resetRevisions() {
    this._sparkRevision = this._lastCommittedRevision = 0;
    this._lastSaveError = null;
  }

  _scheduleAutoSave() {
    clearTimeout(this.autoSaveTimer);
    const spark = this.spark;
    const revision = ++this._sparkRevision;
    this.el.autoSaveStatus.textContent = 'Saving locally...';
    this.autoSaveTimer = setTimeout(() => {
      if (spark === this.spark && revision === this._sparkRevision) {
        this._persistCurrentSpark().catch(() => {});
      }
    }, 850);
  }

  async _flushPendingAutoSave() {
    clearTimeout(this.autoSaveTimer);
    await this._saveChain;
    if (this._lastSaveError || this._sparkRevision !== this._lastCommittedRevision) {
      await this._persistCurrentSpark();
    }
    if (this._lastSaveError || this._sparkRevision !== this._lastCommittedRevision) {
      throw new Error('Latest edits still pending');
    }
  }

  _persistCurrentSpark(notify = false) {
    clearTimeout(this.autoSaveTimer);
    const spark = this.spark;
    const revision = this._sparkRevision;
    const save = this._saveChain.then(async () => {
      if (this.spark !== spark || this._sparkRevision !== revision) return false;
      try {
        const record = this._buildSerializableSparkRecord();
        await this.store.saveSpark(record);
      } catch (err) {
        if (this.spark === spark) {
          this._lastSaveError = err;
          this.el.autoSaveStatus.textContent = 'Unsaved — retry or export';
          this.showToast('Save failed. Recording kept in memory.');
        }
        throw err;
      }
      if (this.spark === spark && this._sparkRevision === revision) {
        this._lastCommittedRevision = revision;
        this._lastSaveError = null;
        this.el.autoSaveStatus.textContent = 'Saved locally';
        if (notify) this.showToast('Saved ' + spark.title);
      }
      try {
        await this._refreshSparksVault();
      } catch {
        this.showToast('Saved, but the Sparks list could not refresh.');
      }
      return true;
    });
    this._saveChain = save.catch(() => {});
    return save;
  }

  _buildSerializableSparkRecord() {
    this.spark.updatedAt = new Date().toISOString();
    const serializableLayers = this.spark.layers.map((l) => {
      const hasWet = l.pcmFloat32 && l.pcmFloat32.length > 0;
      const hasDry = l.harmonizerApplied && l.dryPcmFloat32 && l.dryPcmFloat32.length > 0;
      return {
        index: l.index,
        name: l.name,
        gain: l.gain,
        muted: l.muted,
        solo: l.solo,
        durationMs: l.durationMs,
        sampleRate: l.sampleRate,
        bitDepth: l.bitDepth,
        harmonizerApplied: l.harmonizerApplied,
        offsetCompensatedMs: l.offsetCompensatedMs,
        peaks: l.peaks,
        wavBlob: hasWet
          ? new Blob([encodePcmToWav(l.pcmFloat32, l.sampleRate, l.bitDepth)], { type: 'audio/wav' })
          : null,
        dryWavBlob: hasDry
          ? new Blob([encodePcmToWav(l.dryPcmFloat32, l.sampleRate, l.bitDepth)], { type: 'audio/wav' })
          : null,
      };
    });

    const record = {
      ...this.spark,
      sequencer: cloneSequencerState(this.sequencer.state),
      noodleGraph: cloneNoodleGraph(this.spark.noodleGraph),
      layers: serializableLayers,
    };
    return record;
  }

  async _refreshSparksVault() {
    this.cachedVaultSparks = await this.store.listSparks();
    this.el.sparkCountBadge.textContent = String(this.cachedVaultSparks.length);
    this.el.topSparkCount.textContent = String(this.cachedVaultSparks.length);
    this._renderVaultList();
  }

  _renderVaultList() {
    const query = (this.el.sparksSearchInput?.value || '').trim().toLowerCase();
    const list = this.cachedVaultSparks.filter(
      (item) =>
        !query ||
        String(item.title || '').toLowerCase().includes(query) ||
        String(item.key || '').toLowerCase().includes(query)
    );

    this.el.takesList.innerHTML = '';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = query
        ? 'No saved sparks match your filter.'
        : 'No sparks saved yet. Record a layer or tap Save to start your library.';
      this.el.takesList.appendChild(empty);
      return;
    }

    for (const item of list) {
      const row = document.createElement('div');
      row.className = 'take-row';

      const info = document.createElement('div');
      info.className = 'take-info';

      const title = document.createElement('h3');
      title.className = 'take-title';
      title.textContent = item.title || 'Untitled Spark';

      const activeLayerCount = Array.isArray(item.layers)
        ? item.layers.filter((l) => l.durationMs > 0).length
        : item.audio?.durationMs > 0
          ? 1
          : 0;
      const midiCount = Array.isArray(item.playedMidiNotes) ? item.playedMidiNotes.length : 0;
      const parts = [item.key || 'C Major', `${item.bpm || 92} BPM`];
      if (activeLayerCount > 0) parts.push(`${activeLayerCount} ${activeLayerCount === 1 ? 'layer' : 'layers'}`);
      if (midiCount > 0) parts.push(`${midiCount} MIDI`);
      if (item.sequencer) parts.push('Pattern');

      const meta = document.createElement('div');
      meta.className = 'take-meta mono-num';
      meta.textContent = parts.join(' · ');
      info.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'take-actions';

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'btn-text';
      openBtn.textContent = 'Reopen';
      openBtn.addEventListener('click', () => this._loadSparkFromVault(item.id));

      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'btn-text';
      dupBtn.textContent = 'Duplicate';
      dupBtn.addEventListener('click', () => this._duplicateSparkFromVault(item.id));

      const confirmKey = `del-spark-${item.id}`;
      const isConfirming = this.pendingConfirmKey === confirmKey;
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = `btn-text${isConfirming ? ' is-confirm-danger' : ''}`;
      delBtn.textContent = isConfirming ? 'Confirm?' : 'Delete';
      delBtn.addEventListener('click', () => {
        this._requestInlineConfirm(
          confirmKey,
          async () => {
            await this.store.deleteSpark(item.id);
            await this._refreshSparksVault();
            this.showToast(`Deleted "${item.title}"`);
          },
          () => this._renderVaultList()
        );
      });

      actions.append(openBtn, dupBtn, delBtn);
      row.append(info, actions);
      this.el.takesList.appendChild(row);
    }
  }

  async _duplicateSparkFromVault(id) {
    const src = await this.store.getSpark(id);
    if (!src) return;
    const copy = {
      ...src,
      id: generateId(),
      title: `${src.title || 'Untitled Spark'} (Copy)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await this.store.saveSpark(copy);
    await this._refreshSparksVault();
    this.showToast(`Duplicated "${src.title}"`);
  }

  async _transition(prepare) {
    if (this._sessionTransitionInProgress || this._isCaptureLocked()) return false;
    this._sessionTransitionInProgress = true;
    try {
      this._flushOpenMidiNotes();
      const origin = this.spark;
      const revision = this._sparkRevision;
      await this._flushPendingAutoSave();
      const apply = await prepare();
      if (!apply || this._isCaptureLocked() || this.spark !== origin ||
          revision !== this._sparkRevision || revision !== this._lastCommittedRevision ||
          this._lastSaveError || this.activeMidiNoteStarts.size) {
        this.showToast('Session changed or unavailable. Kept current Spark.');
        return false;
      }
      this._silence();
      this.midiStandaloneRec = false;
      this.el.midiRecToggleBtn.setAttribute('aria-pressed', 'false');
      this.el.midiRecToggleBtn.textContent = 'Rec MIDI';
      this.el.playTakeLabel.textContent = 'Play Mix';
      this._syncSharedTransportButton();
      apply();
      return true;
    } catch (err) {
      this.showToast(err.message || 'Could not switch sessions');
      return false;
    } finally {
      this._sessionTransitionInProgress = false;
    }
  }

  _loadSparkFromVault(id) {
    return this._transition(() => this._prepareSpark(id));
  }

  async _prepareSpark(id) {
    const record = await this.store.getSpark(id);
    if (!record) return;

    const bitDepth = record.audio?.bitDepth || 24;
    const sampleRate = record.audio?.sampleRate || 48000;
    const restoredLayers = createEmptyLayers(sampleRate, bitDepth);

    // Backward-compatible restoration of v1.0.0 single-take AND v1.1.0/v1.2.0 4-layer sessions
    if (Array.isArray(record.layers) && record.layers.length > 0) {
      for (let i = 0; i < Math.min(4, record.layers.length); i++) {
        const src = record.layers[i];
        const dest = restoredLayers[i];
        dest.name = src.name || dest.name;
        dest.gain = src.gain ?? dest.gain;
        dest.muted = Boolean(src.muted);
        dest.solo = Boolean(src.solo);
        dest.durationMs = src.durationMs || 0;
        dest.sampleRate = src.sampleRate || sampleRate;
        dest.bitDepth = src.bitDepth || bitDepth;
        dest.harmonizerApplied = Boolean(src.harmonizerApplied);
        dest.offsetCompensatedMs = src.offsetCompensatedMs || 0;
        dest.peaks = Array.isArray(src.peaks) ? src.peaks : [];
        if (src.wavBlob) {
          const ab = await src.wavBlob.arrayBuffer();
          const decoded = decodeWavToFloat32(ab);
          dest.pcmFloat32 = decoded.samples;
          if (dest.peaks.length === 0) dest.peaks = computePeakEnvelope(decoded.samples, 24);
        }
        if (src.dryWavBlob) {
          const dryAb = await src.dryWavBlob.arrayBuffer();
          const decodedDry = decodeWavToFloat32(dryAb);
          dest.dryPcmFloat32 = decodedDry.samples;
        }
      }
    } else if (record.wavBlob) {
      const ab = await record.wavBlob.arrayBuffer();
      const decoded = decodeWavToFloat32(ab);
      restoredLayers[0].pcmFloat32 = decoded.samples;
      restoredLayers[0].sampleRate = decoded.sampleRate;
      restoredLayers[0].bitDepth = decoded.bitDepth;
      restoredLayers[0].durationMs = record.audio?.durationMs || 0;
      restoredLayers[0].peaks = computePeakEnvelope(decoded.samples, 24);
    }

    return () => this._openSpark(record, restoredLayers);
  }

  _openSpark(record, restoredLayers) {
    const { wavBlob: _legacy, layers: _rawLayers, ...sparkMeta } = record;
    this.spark = {
      ...sparkMeta,
      overdubOffsetMs: record.overdubOffsetMs ?? 35,
      harmonizer: {
        enabled: Boolean(record.harmonizer?.enabled ?? false),
        harmonyMix: record.harmonizer?.harmonyMix ?? 0.52,
        formantHz: record.harmonizer?.formantHz ?? 1150,
        voiceSpread: record.harmonizer?.voiceSpread ?? 0.65,
        warbleAmount: record.harmonizer?.warbleAmount ?? 0.16,
      },
      play: {
        instrumentId: record.play?.instrumentId || 'warm-ep',
        octave: record.play?.octave ?? 3,
        sustain: false,
      },
      sequencer: record.sequencer ? cloneSequencerState(record.sequencer) : createDefaultSequencerState(),
      noodleGraph: cloneNoodleGraph(record.noodleGraph),
      forge: record.forge || { activeSketchId: FORGE_SKETCHES[0].id, activeSketchName: FORGE_SKETCHES[0].name, branches: [] },
      midi: this.spark.midi,
      playedMidiNotes: Array.isArray(record.playedMidiNotes) ? record.playedMidiNotes : [],
      hummedNotes: Array.isArray(record.hummedNotes) ? record.hummedNotes : [],
      layers: restoredLayers,
    };
    this.armedLayerIndex = Math.max(0, restoredLayers.findIndex(l => !l.pcmFloat32?.length));

    this._resetRevisions();
    this.el.autoSaveStatus.textContent = 'Saved locally';
    this._memoryWarned = false;
    this.el.sparkTitleInput.value = this.spark.title;
    this.el.keySelect.value = KEY_ROOTS[this.spark.key] ? this.spark.key : 'C Major';
    this.el.bpmInput.value = String(this.spark.bpm);
    this.el.bitDepthSelect.value = String(this.spark.audio?.bitDepth || 24);
    this.el.overdubOffsetSlider.value = String(this.spark.overdubOffsetMs);
    this.el.overdubOffsetVal.textContent = `${this.spark.overdubOffsetMs} ms`;
    this.el.lyricsTextarea.value = this.spark.lyrics || '';
    this.el.recordTimecode.textContent = formatTimecode(this.spark.audio?.durationMs || 0);

    this._setHarmonizerEnabled(this.spark.harmonizer.enabled, false);
    this.sequencer.setState(this.spark.sequencer, false);
    this.instruments.setInstrument(this.spark.play.instrumentId);
    this.instruments.applyNoodleGraph(this.spark.noodleGraph);
    this.instruments.setDelayTempo(this.spark.bpm);

    if (this.spark.activeChord) this._applyActiveChord(this.spark.activeChord, false);
    this._renderLayersDeck();
    this._renderInstrumentBrowser();
    this._renderPerformancePads();
    this._renderMidiKeyboard();
    this._renderSequencerTracks();
    this._renderChordPads();
    this._renderProgression();
    this._renderRhythmGrid();
    this._renderNoodleChart();
    this._syncPlayToneSlidersFromGraph();
    this._renderForgeActiveSpotlight();
    this._updateMemoryBudget();
    this._updateHeaderMeta();
    this._updateLyricsCount();
    this._updateForgeSessionHint();
    this._updateContractInspector();
    this.showToast(`Reopened "${this.spark.title}"`);
  }

  _createNewSpark() {
    return this._transition(() => () => this._startFreshSpark());
  }

  _startFreshSpark() {
    const key = this.el.keySelect.value || 'C Major';
    const bitDepth = Number(this.el.bitDepthSelect.value) === 16 ? 16 : 24;
    const chords = getKeyChords(key);

    this.spark = {
      id: generateId(),
      title: `Untitled Spark ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      key,
      bpm: Number(this.el.bpmInput.value) || 92,
      overdubOffsetMs: Number(this.el.overdubOffsetSlider.value) || 35,
      activeChord: chords[0],
      progression: [chords[0], chords[3]],
      rhythmSteps: Array(16).fill(false),
      rhythmOnsetsMs: [],
      hummedNotes: [],
      playedMidiNotes: [],
      lyrics: '',
      harmonizer: { ...this.spark.harmonizer, enabled: false },
      play: { instrumentId: 'warm-ep', octave: 3, sustain: false },
      sequencer: createDefaultSequencerState(),
      noodleGraph: createDefaultNoodleGraph(),
      forge: { activeSketchId: FORGE_SKETCHES[0].id, activeSketchName: FORGE_SKETCHES[0].name, branches: [] },
      midi: { ...this.spark.midi },
      seedUsed: false,
      seedMode: this.el.seedModeSelect.value,
      audio: {
        sampleRate: this.engine.sampleRate,
        bitDepth,
        channels: 1,
        durationMs: 0,
        mimeType: this.engine.preferredMimeType,
        inputDeviceLabel: this.engine.selectedDeviceLabel,
      },
      layers: createEmptyLayers(this.engine.sampleRate, bitDepth),
    };

    this._resetRevisions();
    this.el.autoSaveStatus.textContent = 'Ready to save locally';
    this.armedLayerIndex = 0;
    this.showEmptyLayers = true;
    this.midiCaptureOriginMs = null;
    this._memoryWarned = false;
    this.forgeUndoStack = [];
    this.el.sparkTitleInput.value = this.spark.title;
    this.el.lyricsTextarea.value = '';
    this.el.recordTimecode.textContent = '00:00.0';

    this._setHarmonizerEnabled(false, false);
    this.sequencer.setState(this.spark.sequencer, false);
    this.instruments.setInstrument('warm-ep');
    this.instruments.applyNoodleGraph(this.spark.noodleGraph);
    this._applyActiveChord(chords[0], false);

    this._renderLayersDeck();
    this._renderInstrumentBrowser();
    this._renderPerformancePads();
    this._renderMidiKeyboard();
    this._renderSequencerTracks();
    this._renderChordPads();
    this._renderProgression();
    this._renderRhythmGrid();
    this._renderNoodleChart();
    this._syncPlayToneSlidersFromGraph();
    this._renderForgeActiveSpotlight();
    this._updateMemoryBudget();
    this._updateHeaderMeta();
    this._updateLyricsCount();
    this._updateForgeSessionHint();
    this._updateContractInspector();
    this.showToast('Started a fresh musical spark');
  }

  /* =========================================================
     Multi-Stem Lossless DAW Export Handlers (Contract v1.2.0)
     ========================================================= */
  _exportDawZip() {
    const manifest = buildSessionManifest(this.spark);
    const validation = validateSessionManifest(manifest);
    if (!validation.valid) {
      this.showToast(`Contract check failed: ${validation.errors[0]}`);
      return;
    }

    const slug = slugifyTitle(this.spark.title);
    const bitDepth = this.spark.audio.bitDepth || 24;
    const files = [
      { path: 'session.phaser.json', data: JSON.stringify(manifest, null, 2) },
      { path: `midi/${slug}_chords.mid`, data: buildChordsMidiBytes(this.spark.progression, this.spark.bpm) },
      { path: `notes/${slug}_lyrics.txt`, data: buildDawNotesText(manifest) },
    ];

    const mixdown = renderMixdownPcm(this.spark.layers, this.spark.audio.sampleRate);
    if (mixdown.samples.length > 0) {
      files.push({
        path: `audio/${slug}_mixdown.wav`,
        data: encodePcmToWav(mixdown.samples, mixdown.sampleRate, bitDepth),
      });
    }

    for (const layer of this.spark.layers) {
      if (layer.pcmFloat32 && layer.pcmFloat32.length > 0) {
        files.push({
          path: `audio/${slug}_layer_${layer.index + 1}.wav`,
          data: encodePcmToWav(layer.pcmFloat32, layer.sampleRate || this.spark.audio.sampleRate, bitDepth),
        });
        if (layer.harmonizerApplied && layer.dryPcmFloat32 && layer.dryPcmFloat32.length > 0) {
          files.push({
            path: `audio/${slug}_layer_${layer.index + 1}_dry.wav`,
            data: encodePcmToWav(layer.dryPcmFloat32, layer.sampleRate || this.spark.audio.sampleRate, bitDepth),
          });
        }
      }
    }

    const seqEvents = this.sequencer.toMidiNoteEvents(4);
    if (seqEvents.length > 0) {
      files.push({
        path: `midi/${slug}_pattern.mid`,
        data: buildSequencerMidiBytes(seqEvents, this.spark.bpm),
      });
    }

    if (this.spark.playedMidiNotes && this.spark.playedMidiNotes.length > 0) {
      files.push({
        path: `midi/${slug}_keyboard.mid`,
        data: buildKeyboardMidiBytes(this.spark.playedMidiNotes, this.spark.bpm),
      });
    }

    if (this.spark.hummedNotes && this.spark.hummedNotes.length > 0) {
      files.push({
        path: `midi/${slug}_melody.mid`,
        data: buildMelodyMidiBytes(this.spark.hummedNotes, this.spark.bpm),
      });
    }

    const zipBlob = buildZipArchive(files);
    this._triggerDownload(zipBlob, `${slug}_phaser_daw_pack.zip`);
    this.showToast(`Exported DAW pack (${files.length} files · ${formatBytes(zipBlob.size)})`);
  }

  _exportMixdownWav() {
    const mixdown = renderMixdownPcm(this.spark.layers, this.spark.audio.sampleRate);
    if (mixdown.samples.length === 0) {
      this.showToast('Record at least one layer first to export mixdown WAV.');
      return;
    }
    const slug = slugifyTitle(this.spark.title);
    const bd = this.spark.audio.bitDepth || 24;
    const blob = new Blob([encodePcmToWav(mixdown.samples, mixdown.sampleRate, bd)], { type: 'audio/wav' });
    this._triggerDownload(blob, `${slug}_mixdown_${bd}bit.wav`);
    this.showToast(`Downloaded ${bd}-bit mixdown WAV`);
  }

  _exportMidi() {
    const slug = slugifyTitle(this.spark.title);
    const hasKeyboard = this.spark.playedMidiNotes && this.spark.playedMidiNotes.length > 0;
    const hasMelody = this.spark.hummedNotes && this.spark.hummedNotes.length > 0;
    const midiBytes = hasKeyboard
      ? buildKeyboardMidiBytes(this.spark.playedMidiNotes, this.spark.bpm)
      : hasMelody
        ? buildMelodyMidiBytes(this.spark.hummedNotes, this.spark.bpm)
        : buildChordsMidiBytes(this.spark.progression, this.spark.bpm);
    const suffix = hasKeyboard ? 'keyboard' : hasMelody ? 'melody' : 'chords';
    this._triggerDownload(new Blob([midiBytes], { type: 'audio/midi' }), `${slug}_${suffix}.mid`);
    this.showToast(`Downloaded ${suffix} Standard MIDI (.mid)`);
  }

  _exportSequencerMidi() {
    const events = this.sequencer.toMidiNoteEvents(4);
    if (!events.length) {
      this.showToast('Activate at least one sequencer step first.');
      return;
    }
    const slug = slugifyTitle(this.spark.title);
    const midiBytes = buildSequencerMidiBytes(events, this.spark.bpm);
    this._triggerDownload(new Blob([midiBytes], { type: 'audio/midi' }), `${slug}_pattern.mid`);
    this.showToast('Downloaded 4-bar sequencer pattern (.mid)');
  }

  _exportJson() {
    const manifest = buildSessionManifest(this.spark);
    const slug = slugifyTitle(this.spark.title);
    this._triggerDownload(
      new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }),
      `${slug}.phaser.json`
    );
    this.showToast(`Downloaded Contract v${manifest.schemaVersion} JSON`);
  }

  async _copyContractJson() {
    const text = this.el.contractJsonPreview.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      this.showToast('Copied session.phaser.json to clipboard');
    } catch {
      this.showToast('Clipboard unavailable — use Contract JSON download.');
    }
  }

  _triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  showToast(message) {
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = message;
    this.el.toastRegion.appendChild(item);
    setTimeout(() => item.remove(), 3400);
  }
}

export { PhaserApp };

function bootPhaserApp() {
  if (window.__phaserAppBooted) return;
  window.__phaserAppBooted = true;
  new PhaserApp();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootPhaserApp, { once: true });
  } else {
    bootPhaserApp();
  }
}
