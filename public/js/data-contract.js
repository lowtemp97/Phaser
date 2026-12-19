/**
 * Phaser — Phase 2 Data & Export Contract (v1.1.0), 4-Layer Mixdown, & IndexedDB Vault (data-contract.js)
 * Zero-dependency pure ES module providing:
 *  1. Canonical Phase 2 Session Manifest Schema (v1.1.0, backward-compatible with v1.0.0) & validator
 *  2. 4-Layer PCM Mixdown Renderer + Mini-Envelope Waveform Peaks
 *  3. True 16-bit & 24-bit Uncompressed PCM RIFF/WAVE encoder & decoder
 *  4. Standards-compliant Standard MIDI File (SMF Format 1, 480 PPQ) generator for Chords & YIN Melody
 *  5. Pure-JS Uncompressed ZIP Packager (STORE + IEEE 802.3 CRC-32) with mixdown + individual layer stems
 *  6. Offline-first IndexedDB vault (v2) storing per-layer lossless WAV blobs
 */

export const CONTRACT_VERSION = '1.2.0';
export const SUPPORTED_CONTRACT_VERSIONS = Object.freeze(['1.0.0', '1.1.0', '1.2.0']);

export const DEFAULT_LAYER_NAMES = Object.freeze([
  'Lead Vocal',
  'Harmony Double',
  'Guitar / Keys',
  'Rhythm / Texture',
]);

export const SEED_PROVENANCE_CATALOG = Object.freeze({
  pure: {
    id: 'phaser-pure-sine-v1',
    label: 'Pure Sine Reference',
    origin: 'procedural-web-audio-dsp',
    license: 'CC0-1.0',
    scrapedSourceMaterial: false,
  },
  warble: {
    id: 'phaser-tape-warble-v1',
    label: 'Warm Tape Warble',
    origin: 'procedural-web-audio-dsp',
    license: 'CC0-1.0',
    scrapedSourceMaterial: false,
  },
  'choir-hum': {
    id: 'phaser-vocal-hum-ref-v1',
    label: 'Vocal Hum Test Signal',
    origin: 'procedural-web-audio-dsp',
    license: 'CC0-1.0',
    scrapedSourceMaterial: false,
  },
});

export function createEmptyLayers(sampleRate = 48000, bitDepth = 24) {
  return DEFAULT_LAYER_NAMES.map((name, index) => ({
    index,
    name,
    gain: index === 0 ? 0.9 : 0.78,
    muted: false,
    solo: false,
    durationMs: 0,
    sampleRate,
    bitDepth,
    harmonizerApplied: index === 0,
    offsetCompensatedMs: 0,
    peaks: [],
    pcmFloat32: null,
    dryPcmFloat32: null,
  }));
}

/**
 * Estimates cumulative recorded duration and live Float32 PCM RAM footprint across all layers.
 */
export function estimateSessionMemory(layers) {
  let totalDurationMs = 0;
  let totalBytes = 0;
  for (const l of layers || []) {
    totalDurationMs += Number(l.durationMs || 0);
    if (l.pcmFloat32 && l.pcmFloat32.byteLength) {
      totalBytes += l.pcmFloat32.byteLength;
    }
    if (l.dryPcmFloat32 && l.dryPcmFloat32.byteLength) {
      totalBytes += l.dryPcmFloat32.byteLength;
    }
  }
  return {
    totalDurationMs,
    totalBytes,
    nearLimit: totalDurationMs >= 480000 || totalBytes >= 90 * 1024 * 1024,
  };
}

export function slugifyTitle(title) {
  return (
    String(title || 'phaser-spark')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'phaser-spark'
  );
}

/**
 * Computes compact 28-bar normalized amplitude envelope peaks for a layer's mini waveform strip.
 */
export function computePeakEnvelope(floatSamples, bars = 28) {
  if (!floatSamples || floatSamples.length === 0) return [];
  const step = Math.max(1, Math.floor(floatSamples.length / bars));
  const peaks = [];
  for (let i = 0; i < bars; i++) {
    const start = i * step;
    const end = Math.min(floatSamples.length, start + step);
    let maxAbs = 0;
    for (let j = start; j < end; j++) {
      const a = Math.abs(floatSamples[j]);
      if (a > maxAbs) maxAbs = a;
    }
    peaks.push(Math.round(Math.min(1, maxAbs) * 100) / 100);
  }
  return peaks;
}

/**
 * Renders an aligned mono Float32Array mixdown across all active layers respecting Mute, Solo, and Gain.
 */
export function renderMixdownPcm(layers, targetSampleRate = 48000) {
  const populated = (layers || []).filter((l) => l.pcmFloat32 && l.pcmFloat32.length > 0);
  if (populated.length === 0) return { samples: new Float32Array(0), durationMs: 0, sampleRate: targetSampleRate };

  const anySolo = populated.some((l) => l.solo);
  const audible = populated.filter((l) => (anySolo ? l.solo : !l.muted));
  if (audible.length === 0) return { samples: new Float32Array(0), durationMs: 0, sampleRate: targetSampleRate };

  const sr = audible[0].sampleRate || targetSampleRate;
  let maxLen = 0;
  for (const layer of audible) {
    if (layer.pcmFloat32.length > maxLen) maxLen = layer.pcmFloat32.length;
  }

  const mix = new Float32Array(maxLen);
  for (const layer of audible) {
    const g = Number(layer.gain ?? 0.85);
    const src = layer.pcmFloat32;
    for (let i = 0; i < src.length; i++) {
      mix[i] += src[i] * g;
    }
  }

  // Gentle soft-clip peak protection if summing multiple loud layers
  let peak = 0;
  for (let i = 0; i < mix.length; i++) {
    const a = Math.abs(mix[i]);
    if (a > peak) peak = a;
  }
  if (peak > 0.98) {
    const scale = 0.96 / peak;
    for (let i = 0; i < mix.length; i++) {
      mix[i] *= scale;
    }
  }

  const durationMs = Math.round((mix.length / sr) * 1000);
  return { samples: mix, durationMs, sampleRate: sr };
}

/**
 * Constructs the locked Phase 2 Data & Export Contract manifest (`session.phaser.json` v1.1.0).
 */
export function buildSessionManifest(spark) {
  const slug = slugifyTitle(spark.title);
  const layers = (spark.layers || []).filter((l) => l.durationMs > 0);
  const maxDurationMs = layers.reduce((m, l) => Math.max(m, l.durationMs || 0), spark.audio?.durationMs || 0);
  const hasAudio = maxDurationMs > 0;
  const hasMelody = Boolean(spark.hummedNotes && spark.hummedNotes.length > 0);
  const hasKeyboardMidi = Boolean(spark.playedMidiNotes && spark.playedMidiNotes.length > 0);
  const hasSequencerPattern = Boolean(
    spark.sequencer &&
      Array.isArray(spark.sequencer.tracks) &&
      spark.sequencer.tracks.some((t) => Array.isArray(t.steps) && t.steps.some((v) => v > 0))
  );

  const layerArtifacts = [];
  for (const l of layers) {
    layerArtifacts.push(`audio/${slug}_layer_${l.index + 1}.wav`);
    const hasDry = Boolean(l.harmonizerApplied && l.dryPcmFloat32 && l.dryPcmFloat32.length > 0);
    if (hasDry) {
      layerArtifacts.push(`audio/${slug}_layer_${l.index + 1}_dry.wav`);
    }
  }
  const mixdownPath = hasAudio ? `audio/${slug}_mixdown.wav` : null;

  return {
    schemaVersion: CONTRACT_VERSION,
    contractType: 'phaser.pre-daw.spark',
    id: spark.id,
    title: spark.title || 'Untitled Spark',
    createdAt: spark.createdAt,
    updatedAt: spark.updatedAt || new Date().toISOString(),
    musicalContext: {
      bpm: Number(spark.bpm) || 92,
      timeSignature: '4/4',
      key: spark.key || 'C Major',
      overdubOffsetMs: Number(spark.overdubOffsetMs ?? 35),
      chordProgression: (spark.progression || []).map((ch, idx) => ({
        bar: idx + 1,
        beats: 4,
        symbol: ch.symbol,
        roman: ch.roman,
        midiNotes: ch.midi,
      })),
    },
    humanIntent: {
      lyrics: spark.lyrics || '',
      tappedRhythm: {
        quantizedSteps16: spark.rhythmSteps || Array(16).fill(false),
        rawOnsetMs: spark.rhythmOnsetsMs || [],
      },
      hummedMelodyNotes: (spark.hummedNotes || []).map((n) => ({
        midi: n.midi,
        startMs: n.startMs,
        durationMs: n.durationMs,
        velocity: n.velocity,
      })),
      playedMidiNotes: (spark.playedMidiNotes || []).map((n) => ({
        midi: n.midi,
        startMs: n.startMs,
        durationMs: n.durationMs,
        velocity: n.velocity,
      })),
    },
    dspChain: {
      harmonizer: {
        engine: 'phaser-messina-4voice-pitch-shifter-v2',
        algorithm: 'pitch-synchronous-dual-window-overlap-add',
        voicedSibilantBypass: true,
        formantTiltCompensation: true,
        parallelDryStemCaptured: true,
        enabled: Boolean(spark.harmonizer?.enabled),
        wetMix: Number(spark.harmonizer?.harmonyMix ?? 0.52),
        formantHz: Number(spark.harmonizer?.formantHz ?? 1150),
        tapeWarble: Number(spark.harmonizer?.warbleAmount ?? 0.16),
        voiceSpread: Number(spark.harmonizer?.voiceSpread ?? 0.65),
        activeChord: spark.activeChord?.symbol || 'Cmaj7',
      },
      midiController: {
        connected: Boolean(spark.midi?.connected),
        deviceName: spark.midi?.deviceName || null,
        profileName: spark.midi?.profileName || 'Numark Mixtrack II Starter',
        builtInKeyboardEnabled: true,
      },
      playInstrument: {
        instrumentId: spark.play?.instrumentId || 'warm-ep',
        octave: Number(spark.play?.octave ?? 3),
        noodleGraphEnabled: Boolean(spark.noodleGraph?.enabled),
        noodleEdges: (spark.noodleGraph?.edges || []).map((e) => `${e.from}->${e.to}`),
      },
      rawCaptureFlags: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    },
    sequencer: spark.sequencer
      ? {
          length: Number(spark.sequencer.length || 16),
          swing: Number(spark.sequencer.swing || 0),
          activeTrackCount: (spark.sequencer.tracks || []).filter((t) =>
            (t.steps || []).some((v) => v > 0)
          ).length,
        }
      : null,
    forgeContext: spark.forge
      ? {
          activeSketchId: spark.forge.activeSketchId || null,
          activeSketchName: spark.forge.activeSketchName || null,
          branchCount: Array.isArray(spark.forge.branches) ? spark.forge.branches.length : 0,
        }
      : null,
    audioAsset: {
      filePath: mixdownPath,
      sampleRate: Number(spark.audio?.sampleRate || 48000),
      bitDepth: Number(spark.audio?.bitDepth || 24),
      channels: Number(spark.audio?.channels || 1),
      durationMs: Number(maxDurationMs),
      losslessFormat: 'PCM_WAV',
      platformContainerMime: spark.audio?.mimeType || 'audio/wav',
      inputDeviceLabel: spark.audio?.inputDeviceLabel || 'Default Microphone (Raw)',
    },
    layers: (spark.layers || []).map((l) => {
      const hasDry = Boolean(l.durationMs > 0 && l.harmonizerApplied && l.dryPcmFloat32 && l.dryPcmFloat32.length > 0);
      return {
        layerIndex: l.index + 1,
        name: l.name,
        filePath: l.durationMs > 0 ? `audio/${slug}_layer_${l.index + 1}.wav` : null,
        dryFilePath: hasDry ? `audio/${slug}_layer_${l.index + 1}_dry.wav` : null,
        gain: Math.round(Number(l.gain ?? 0.85) * 100) / 100,
        muted: Boolean(l.muted),
        solo: Boolean(l.solo),
        durationMs: Number(l.durationMs || 0),
        sampleRate: Number(l.sampleRate || spark.audio?.sampleRate || 48000),
        bitDepth: Number(l.bitDepth || spark.audio?.bitDepth || 24),
        harmonizerApplied: Boolean(l.harmonizerApplied),
        offsetCompensatedMs: Number(l.offsetCompensatedMs || 0),
      };
    }),
    provenance: {
      humanAuthored: true,
      aiOverwritePermitted: false,
      optionalSeedUsed: Boolean(spark.seedUsed),
      seedMetadata: spark.seedUsed
        ? SEED_PROVENANCE_CATALOG[spark.recordedSeedMode || spark.seedMode] || SEED_PROVENANCE_CATALOG.pure
        : null,
    },
    dawPackageArtifacts: [
      'session.phaser.json',
      ...(mixdownPath ? [mixdownPath] : []),
      ...layerArtifacts,
      `midi/${slug}_chords.mid`,
      ...(hasSequencerPattern ? [`midi/${slug}_pattern.mid`] : []),
      ...(hasKeyboardMidi ? [`midi/${slug}_keyboard.mid`] : []),
      ...(hasMelody ? [`midi/${slug}_melody.mid`] : []),
      `notes/${slug}_lyrics.txt`,
    ],
  };
}

/**
 * Validates a Phase 1/2 manifest against locked Contract invariants.
 */
export function validateSessionManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object') {
    return { valid: false, errors: ['Manifest payload must be a JSON object.'], artifactCount: 0 };
  }
  if (!SUPPORTED_CONTRACT_VERSIONS.includes(manifest.schemaVersion)) {
    errors.push(`Unsupported schemaVersion: ${manifest.schemaVersion}`);
  }
  if (!manifest.id || typeof manifest.id !== 'string') {
    errors.push('Missing canonical spark UUID (id).');
  }
  const bpm = manifest.musicalContext?.bpm;
  if (typeof bpm !== 'number' || bpm < 30 || bpm > 260) {
    errors.push('musicalContext.bpm must be between 30 and 260.');
  }
  if (manifest.provenance?.humanAuthored !== true || manifest.provenance?.aiOverwritePermitted !== false) {
    errors.push('Human-First Boundary violation: humanAuthored must be true and aiOverwritePermitted must be false.');
  }
  if (manifest.provenance?.seedMetadata && manifest.provenance.seedMetadata.scrapedSourceMaterial !== false) {
    errors.push('Zero IP Scraping violation: seedMetadata must certify scrapedSourceMaterial === false.');
  }
  const flags = manifest.dspChain?.rawCaptureFlags;
  if (
    !flags ||
    flags.echoCancellation !== false ||
    flags.noiseSuppression !== false ||
    flags.autoGainControl !== false
  ) {
    errors.push('Raw capture flags must disable echoCancellation, noiseSuppression, and autoGainControl.');
  }
  const bitDepth = manifest.audioAsset?.bitDepth;
  if (bitDepth !== 16 && bitDepth !== 24) {
    errors.push('audioAsset.bitDepth must be 16 or 24 for lossless PCM WAV export.');
  }
  if (
    (manifest.schemaVersion === '1.1.0' || manifest.schemaVersion === '1.2.0') &&
    (!Array.isArray(manifest.layers) || manifest.layers.length !== 4)
  ) {
    errors.push(`Contract v${manifest.schemaVersion} requires a 4-slot layers descriptor array.`);
  }
  return {
    valid: errors.length === 0,
    errors,
    artifactCount: Array.isArray(manifest.dawPackageArtifacts) ? manifest.dawPackageArtifacts.length : 0,
  };
}

/**
 * Encodes mono Float32Array PCM samples into true uncompressed 16-bit or 24-bit RIFF/WAVE bytes.
 */
export function encodePcmToWav(floatSamples, sampleRate = 48000, bitDepth = 24) {
  const samples = floatSamples instanceof Float32Array ? floatSamples : new Float32Array(0);
  const bytesPerSample = bitDepth === 24 ? 3 : 2;
  const numChannels = 1;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataByteLength = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  if (bitDepth === 24) {
    for (let i = 0; i < samples.length; i++) {
      const clamped = Math.max(-1, Math.min(1, samples[i]));
      let intVal = clamped < 0 ? Math.round(clamped * 0x800000) : Math.round(clamped * 0x7fffff);
      if (intVal < -0x800000) intVal = -0x800000;
      if (intVal > 0x7fffff) intVal = 0x7fffff;
      view.setUint8(offset, intVal & 0xff);
      view.setUint8(offset + 1, (intVal >> 8) & 0xff);
      view.setUint8(offset + 2, (intVal >> 16) & 0xff);
      offset += 3;
    }
  } else {
    for (let i = 0; i < samples.length; i++) {
      const clamped = Math.max(-1, Math.min(1, samples[i]));
      const intVal = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
      view.setInt16(offset, intVal, true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

/**
 * Decodes a 16-bit or 24-bit mono PCM WAV ArrayBuffer back to Float32Array for playback.
 */
export function decodeWavToFloat32(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  if (view.byteLength < 44) return { samples: new Float32Array(0), sampleRate: 48000, bitDepth: 16 };
  const sampleRate = view.getUint32(24, true);
  const bitDepth = view.getUint16(34, true);
  const dataSize = view.getUint32(40, true);
  const bytesPerSample = bitDepth === 24 ? 3 : 2;
  const count = Math.min(
    Math.floor(dataSize / bytesPerSample),
    Math.floor((view.byteLength - 44) / bytesPerSample)
  );
  const out = new Float32Array(count);

  let offset = 44;
  if (bitDepth === 24) {
    for (let i = 0; i < count; i++) {
      let val = view.getUint8(offset) | (view.getUint8(offset + 1) << 8) | (view.getUint8(offset + 2) << 16);
      if (val & 0x800000) val |= ~0xffffff;
      out[i] = val / 0x800000;
      offset += 3;
    }
  } else {
    for (let i = 0; i < count; i++) {
      out[i] = view.getInt16(offset, true) / 0x8000;
      offset += 2;
    }
  }
  return { samples: out, sampleRate, bitDepth };
}

/**
 * Generates a real Standard MIDI File (SMF Format 1, 480 PPQ).
 */
export function encodeMidiFile({ bpm = 92, trackName = 'Phaser Chords', noteEvents = [] }) {
  const ppq = 480;
  const microsecPerBeat = Math.round(60000000 / Math.max(30, Math.min(260, bpm)));

  const metaTrack = [];
  metaTrack.push(...encodeVlq(0), 0xff, 0x03, ...encodeMidiString('Phaser Tempo Map'));
  metaTrack.push(
    ...encodeVlq(0),
    0xff,
    0x51,
    0x03,
    (microsecPerBeat >> 16) & 0xff,
    (microsecPerBeat >> 8) & 0xff,
    microsecPerBeat & 0xff
  );
  metaTrack.push(...encodeVlq(0), 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08);
  metaTrack.push(...encodeVlq(0), 0xff, 0x2f, 0x00);

  const rawEvents = [];
  for (const ev of noteEvents) {
    const startTick = Math.max(0, Math.round(ev.startTick));
    const endTick = Math.max(startTick + 30, Math.round(ev.endTick));
    const midi = Math.max(0, Math.min(127, Math.round(ev.midi)));
    const vel = Math.max(1, Math.min(127, Math.round(ev.velocity || 88)));
    const ch = ev.channel ? ev.channel & 0x0f : 0;
    rawEvents.push({ tick: startTick, order: 1, bytes: [0x90 | ch, midi, vel] });
    rawEvents.push({ tick: endTick, order: 0, bytes: [0x80 | ch, midi, 0] });
  }

  rawEvents.sort((a, b) => a.tick - b.tick || a.order - b.order);

  const noteTrack = [];
  noteTrack.push(...encodeVlq(0), 0xff, 0x03, ...encodeMidiString(trackName));
  let lastTick = 0;
  for (const ev of rawEvents) {
    const delta = Math.max(0, ev.tick - lastTick);
    lastTick = ev.tick;
    noteTrack.push(...encodeVlq(delta), ...ev.bytes);
  }
  noteTrack.push(...encodeVlq(0), 0xff, 0x2f, 0x00);

  const header = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64,
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x01,
    0x00, 0x02,
    (ppq >> 8) & 0xff,
    ppq & 0xff,
  ]);

  return concatUint8Arrays([header, wrapMidiTrack(metaTrack), wrapMidiTrack(noteTrack)]);
}

export function buildChordsMidiBytes(progression, bpm = 92) {
  const ppq = 480;
  const barTicks = ppq * 4;
  const events = [];
  (progression || []).forEach((chord, idx) => {
    const startTick = idx * barTicks;
    const endTick = startTick + barTicks - 20;
    for (const midi of chord.midi || []) {
      events.push({ startTick, endTick, midi, velocity: 82, channel: 0 });
    }
  });
  return encodeMidiFile({ bpm, trackName: 'Phaser Messina Chords', noteEvents: events });
}

export function buildMelodyMidiBytes(hummedNotes, bpm = 92) {
  const ppq = 480;
  const ticksPerMs = (bpm / 60000) * ppq;
  const events = (hummedNotes || []).map((n) => ({
    startTick: Math.round(n.startMs * ticksPerMs),
    endTick: Math.round((n.startMs + n.durationMs) * ticksPerMs),
    midi: n.midi,
    velocity: n.velocity || 92,
    channel: 0,
  }));
  return encodeMidiFile({ bpm, trackName: 'Phaser Hummed Melody (YIN)', noteEvents: events });
}

export function buildKeyboardMidiBytes(playedMidiNotes, bpm = 92) {
  const ppq = 480;
  const ticksPerMs = (bpm / 60000) * ppq;
  const events = (playedMidiNotes || []).map((n) => ({
    startTick: Math.round(n.startMs * ticksPerMs),
    endTick: Math.round((n.startMs + n.durationMs) * ticksPerMs),
    midi: n.midi,
    velocity: n.velocity || 96,
    channel: n.channel ?? 0,
  }));
  return encodeMidiFile({ bpm, trackName: 'Phaser Play MIDI Performance', noteEvents: events });
}

export function buildSequencerMidiBytes(sequencerNoteEvents, bpm = 92) {
  return encodeMidiFile({
    bpm,
    trackName: 'Phaser Step Sequencer Pattern',
    noteEvents: sequencerNoteEvents || [],
  });
}

/**
 * Pure-JS Uncompressed ZIP Packager (STORE + IEEE 802.3 CRC-32).
 */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipArchive(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const file of files) {
    const nameBytes = encoder.encode(file.path);
    const dataBytes =
      file.data instanceof Uint8Array
        ? file.data
        : typeof file.data === 'string'
          ? encoder.encode(file.data)
          : new Uint8Array(file.data);
    const checksum = crc32(dataBytes);

    const localHeader = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(localHeader);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    new Uint8Array(localHeader, 30).set(nameBytes);

    const localHeaderU8 = new Uint8Array(localHeader);
    localParts.push(localHeaderU8, dataBytes);

    const centralHeader = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(centralHeader);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(centralHeader, 46).set(nameBytes);

    centralParts.push(new Uint8Array(centralHeader));
    offset += localHeaderU8.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);

  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, new Uint8Array(eocd)], {
    type: 'application/zip',
  });
}

export function buildDawNotesText(manifest) {
  const chords =
    (manifest.musicalContext.chordProgression || []).map((c) => c.symbol).join('  |  ') || 'None';
  const activeLayers = (manifest.layers || [])
    .filter((l) => l.durationMs > 0)
    .map((l) => {
      const dryNote = l.dryFilePath ? ` (+ dry safety stem: ${l.dryFilePath})` : '';
      return `  Layer ${l.layerIndex} (${l.name}): ${l.filePath}${dryNote} · Gain ${Math.round(l.gain * 100)}% · Offset -${l.offsetCompensatedMs}ms`;
    });

  const lines = [
    `PHASER PRE-DAW MULTI-STEM SPARK PACKAGE`,
    `========================================`,
    `Title:        ${manifest.title}`,
    `Contract:     v${manifest.schemaVersion}`,
    `Key / Scale:  ${manifest.musicalContext.key}`,
    `Tempo:        ${manifest.musicalContext.bpm} BPM (${manifest.musicalContext.timeSignature})`,
    `Chords:       ${chords}`,
    `Audio Spec:   ${manifest.audioAsset.sampleRate} Hz / ${manifest.audioAsset.bitDepth}-bit Mono PCM WAV`,
    `Input Source: ${manifest.audioAsset.inputDeviceLabel}`,
    `MIDI Input:   ${manifest.dspChain.midiController?.deviceName || 'Built-In MIDI Keyboard & Touch Pads'}`,
    `Provenance:   Human-authored (AI overwrite disabled)`,
    ``,
    `RECORDED STEMS`,
    ...(activeLayers.length ? activeLayers : ['  (No audio stems recorded yet)']),
    ``,
    `DAW IMPORT QUICK-START`,
    `1. Set your DAW project tempo to ${manifest.musicalContext.bpm} BPM.`,
    `2. Drag all audio/*_layer_*.wav files onto separate tracks at Bar 1, Beat 1 (parallel *_dry.wav stems are included for harmonized vocals).`,
    `3. Drag midi/*_chords.mid (plus *_keyboard.mid and *_melody.mid if captured) onto instrument tracks.`,
    ``,
    `LYRICS & ARRANGEMENT NOTES`,
    `----------------------------------------`,
    manifest.humanIntent.lyrics || '(No lyrics written yet)',
    ``,
  ];
  return lines.join('\n');
}

/**
 * Offline-First IndexedDB Vault (v2) storing Sparks + Per-Layer Lossless WAV Blobs.
 */
export class PhaserStore {
  constructor() {
    this.dbName = 'phaser-studio-db';
    this.storeName = 'sparks';
    this.db = null;
  }

  async open() {
    if (this.db) return this.db;
    if (typeof indexedDB === 'undefined') return null;

    this.db = await new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          const store = db.createObjectStore(this.storeName, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.db;
  }

  async saveSpark(record) {
    const db = await this.open();
    if (!db) throw new Error('IndexedDB unavailable');
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      tx.objectStore(this.storeName).put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('Transaction failed'));
    });
  }

  async listSparks() {
    const db = await this.open();
    if (!db) return [];
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readonly');
      const req = tx.objectStore(this.storeName).getAll();
      req.onsuccess = () => {
        const rows = req.result || [];
        rows.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async getSpark(id) {
    const db = await this.open();
    if (!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readonly');
      const req = tx.objectStore(this.storeName).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async deleteSpark(id) {
    const db = await this.open();
    if (!db) return;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      tx.objectStore(this.storeName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

/* Internal binary helpers */
function writeAscii(view, offset, str) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodeVlq(value) {
  let v = Math.max(0, value | 0);
  const bytes = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function encodeMidiString(text) {
  const bytes = Array.from(new TextEncoder().encode(text));
  return [...encodeVlq(bytes.length), ...bytes];
}

function wrapMidiTrack(trackBytes) {
  const out = new Uint8Array(8 + trackBytes.length);
  out[0] = 0x4d;
  out[1] = 0x54;
  out[2] = 0x72;
  out[3] = 0x6b;
  const len = trackBytes.length;
  out[4] = (len >>> 24) & 0xff;
  out[5] = (len >>> 16) & 0xff;
  out[6] = (len >>> 8) & 0xff;
  out[7] = len & 0xff;
  out.set(trackBytes, 8);
  return out;
}

function concatUint8Arrays(arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    merged.set(a, offset);
    offset += a.length;
  }
  return merged;
}
