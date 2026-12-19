/**
 * Phaser — Forge Musical Sketch Library & Preview Engine (forge-sketches.js)
 * 36 genuinely distinct, playable musical sketches across 9 styles:
 *   House, DnB, Jazz, Folk, Bluegrass, Ambient, Rock, Lo-Fi, Afro / Funk
 * Each sketch carries authentic chord voice leading, bass phrasing, melodic motifs,
 * genre-true 16-step drum grooves, swing, dynamics, mood, and tempo.
 *
 * Includes:
 *  - Isolated ForgePreviewPlayer (listens on the shared AudioContext without modifying session)
 *  - Musical variation engine respecting Part Locks (Chords, Drums, Bass) with Undo & Branching
 *  - Build Around My Session adapter (transposes & fits any sketch to user's key, BPM, or chords)
 */

const NOTE_TO_SEMI = Object.freeze({
  C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4,
  F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
});
const SEMI_TO_NAME = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export const FORGE_STYLES = Object.freeze([
  'All',
  'House',
  'DnB',
  'Jazz',
  'Folk',
  'Bluegrass',
  'Ambient',
  'Rock',
  'Lo-Fi',
  'Afro / Funk',
]);

export const FORGE_MOODS = Object.freeze(['All', 'Warm', 'Bright', 'Moody', 'Driving']);

function parseKeyRoot(keyStr) {
  const parts = String(keyStr || 'C Major').trim().split(/\s+/);
  const semi = NOTE_TO_SEMI[parts[0]] ?? 0;
  const minor = /min/i.test(parts[1] || '');
  return { semi, minor };
}

function buildChordSpec(rootMidi, intervals, symbol, roman) {
  return {
    symbol,
    roman,
    midi: intervals.map((iv) => rootMidi + iv),
  };
}

/**
 * Helper constructing a full 4-bar original arrangement with distinct groove, bassline, chords, and motif.
 */
function makeSketch({
  id,
  name,
  style,
  mood,
  bpm,
  key,
  swing = 0,
  energy = 60,
  chordInst = 'warm-ep',
  bassInst = 'upright-bass',
  leadInst = 'nylon-harp',
  chords,
  kick,
  snare,
  hat,
  perc,
  bassPattern, // 16-step scale degree offsets relative to active bar chord root (null = rest)
  motifSteps,  // 16-step chord-tone index (0..3) or null
  grooveNote,
}) {
  return Object.freeze({
    id,
    name,
    style,
    mood,
    bpm,
    key,
    swing,
    energy,
    chordInst,
    bassInst,
    leadInst,
    chords,
    drums: { kick, snare, hat, perc },
    bassPattern,
    motifSteps,
    grooveNote,
  });
}

// 36 Genuinely Distinct Playable Musical Sketches (4 unique arrangements across 9 styles)
export const FORGE_SKETCHES = Object.freeze([
  // ==================== HOUSE (4) ====================
  makeSketch({
    id: 'house-deep-sunset',
    name: 'Deep Sunset',
    style: 'House',
    mood: 'Warm',
    bpm: 122,
    key: 'A Minor',
    swing: 14,
    energy: 68,
    chordInst: 'warm-ep',
    bassInst: 'sub-808',
    leadInst: 'soft-bell',
    chords: [
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'i7'),
      buildChordSpec(41, [0, 4, 7, 11], 'Fmaj7', 'VImaj7'),
      buildChordSpec(43, [0, 4, 7, 10], 'G7', 'VII7'),
      buildChordSpec(40, [0, 3, 7, 10], 'Em7', 'v7'),
    ],
    kick:  [2,0,0,0, 2,0,0,0, 2,0,0,0, 2,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [0,0,2,0, 0,0,2,1, 0,0,2,0, 0,0,2,1],
    perc:  [0,0,0,1, 0,0,0,0, 0,0,0,1, 0,1,0,0],
    bassPattern: [0,null,null,0, null,null,7,null, 0,null,10,null, null,7,5,null],
    motifSteps:  [0,null,null,2, null,null,3,null, null,null,2,null, null,1,null,0],
    grooveNote: 'Four-on-the-floor warm Rhodes stabs with off-beat hats',
  }),
  makeSketch({
    id: 'house-chicago-jack',
    name: 'Warehouse Jack',
    style: 'House',
    mood: 'Driving',
    bpm: 126,
    key: 'D Minor',
    swing: 20,
    energy: 86,
    chordInst: 'wurlitzer',
    bassInst: 'reese-bass',
    leadInst: 'analog-lead',
    chords: [
      buildChordSpec(50, [0, 3, 7, 10], 'Dm7', 'i7'),
      buildChordSpec(50, [0, 3, 7, 14], 'Dm9', 'i9'),
      buildChordSpec(48, [0, 4, 7, 10], 'C7', 'VII7'),
      buildChordSpec(46, [0, 4, 7, 11], 'Bbmaj7', 'VImaj7'),
    ],
    kick:  [2,0,0,0, 2,0,0,0, 2,0,0,0, 2,0,1,0],
    snare: [0,0,0,0, 2,0,0,1, 0,0,0,0, 2,0,0,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,1, 1,0,2,0],
    perc:  [0,0,0,0, 2,0,0,0, 0,0,1,0, 2,0,0,1],
    bassPattern: [0,null,0,7, null,0,null,10, 0,null,0,7, null,5,3,null],
    motifSteps:  [null,null,1,null, null,2,null,null, 3,null,null,1, null,null,2,null],
    grooveNote: 'Swung Chicago bass bounce and sharp offbeat chord hits',
  }),
  makeSketch({
    id: 'house-uk-garage',
    name: '2-Step Midnight',
    style: 'House',
    mood: 'Moody',
    bpm: 130,
    key: 'E Minor',
    swing: 34,
    energy: 78,
    chordInst: 'warm-ep',
    bassInst: 'sub-808',
    leadInst: 'nylon-harp',
    chords: [
      buildChordSpec(40, [0, 3, 7, 14], 'Em9', 'i9'),
      buildChordSpec(48, [0, 4, 7, 11], 'Cmaj7', 'VImaj7'),
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'iv7'),
      buildChordSpec(47, [0, 3, 7, 10], 'Bm7', 'v7'),
    ],
    kick:  [2,0,0,0, 0,0,0,1, 0,0,2,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,1],
    hat:   [0,1,2,0, 0,1,2,0, 0,1,2,0, 0,1,2,1],
    perc:  [0,0,0,1, 0,0,1,0, 0,0,0,1, 0,1,0,0],
    bassPattern: [0,null,null,null, null,null,null,0, null,null,7,null, null,5,null,3],
    motifSteps:  [0,null,2,null, null,null,3,null, 1,null,null,2, null,3,null,null],
    grooveNote: 'Syncopated UK 2-step skip beat with deep sub glides',
  }),
  makeSketch({
    id: 'house-melodic-terrace',
    name: 'Terrace Morning',
    style: 'House',
    mood: 'Bright',
    bpm: 120,
    key: 'G Major',
    swing: 8,
    energy: 72,
    chordInst: 'felt-piano',
    bassInst: 'sub-808',
    leadInst: 'soft-bell',
    chords: [
      buildChordSpec(43, [0, 4, 7, 11], 'Gmaj7', 'Imaj7'),
      buildChordSpec(40, [0, 3, 7, 10], 'Em7', 'vi7'),
      buildChordSpec(48, [0, 4, 7, 11], 'Cmaj7', 'IVmaj7'),
      buildChordSpec(50, [0, 4, 7, 14], 'Dadd9', 'Vadd9'),
    ],
    kick:  [2,0,0,0, 2,0,0,0, 2,0,0,0, 2,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1],
    perc:  [0,0,1,0, 0,0,0,1, 0,0,1,0, 0,1,0,0],
    bassPattern: [0,null,null,7, null,null,0,null, 0,null,null,7, null,4,7,null],
    motifSteps:  [0,2,3,null, 2,null,1,2, 3,null,2,0, null,1,2,3],
    grooveNote: 'Uplifting melodic piano arp over rolling 16th hats',
  }),

  // ==================== DnB (4) ====================
  makeSketch({
    id: 'dnb-liquid-dawn',
    name: 'Liquid Dawn',
    style: 'DnB',
    mood: 'Warm',
    bpm: 172,
    key: 'F Major',
    swing: 4,
    energy: 82,
    chordInst: 'choir-pad',
    bassInst: 'sub-808',
    leadInst: 'warm-ep',
    chords: [
      buildChordSpec(41, [0, 4, 7, 11], 'Fmaj7', 'Imaj7'),
      buildChordSpec(43, [0, 3, 7, 10], 'Gm7', 'ii7'),
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'iii7'),
      buildChordSpec(46, [0, 4, 7, 11], 'Bbmaj7', 'IVmaj7'),
    ],
    kick:  [2,0,0,0, 0,0,0,0, 0,0,2,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,1, 0,1,0,0, 2,0,0,0],
    hat:   [1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1],
    perc:  [0,0,0,0, 0,0,0,1, 0,0,0,0, 0,0,1,0],
    bassPattern: [0,null,null,null, null,null,null,null, null,null,0,null, null,null,7,null],
    motifSteps:  [0,null,null,2, null,null,3,null, null,2,null,null, 1,null,2,null],
    grooveNote: 'Rolling 172 BPM liquid two-step with silky vocal pads',
  }),
  makeSketch({
    id: 'dnb-jungle-break',
    name: 'Amen Terrace',
    style: 'DnB',
    mood: 'Driving',
    bpm: 168,
    key: 'C Minor',
    swing: 6,
    energy: 92,
    chordInst: 'tape-strings',
    bassInst: 'sub-808',
    leadInst: 'soft-bell',
    chords: [
      buildChordSpec(48, [0, 3, 7, 10], 'Cm7', 'i7'),
      buildChordSpec(44, [0, 4, 7, 11], 'Abmaj7', 'VImaj7'),
      buildChordSpec(41, [0, 3, 7, 10], 'Fm7', 'iv7'),
      buildChordSpec(43, [0, 3, 7, 10], 'Gm7', 'v7'),
    ],
    kick:  [2,0,2,0, 0,0,0,0, 0,0,2,1, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,1, 0,1,0,0, 2,0,1,1],
    hat:   [2,0,1,1, 2,0,1,1, 2,0,1,1, 2,1,1,1],
    perc:  [0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0],
    bassPattern: [0,null,0,null, null,null,null,null, null,null,0,null, null,7,null,5],
    motifSteps:  [3,null,null,null, null,null,2,null, null,null,1,null, null,null,0,null],
    grooveNote: 'Chopped jungle ghost-snare rhythm with heavy sub weight',
  }),
  makeSketch({
    id: 'dnb-roller-sub',
    name: 'Tunnel Roller',
    style: 'DnB',
    mood: 'Moody',
    bpm: 174,
    key: 'E Minor',
    swing: 0,
    energy: 88,
    chordInst: 'vinyl-drift',
    bassInst: 'reese-bass',
    leadInst: 'analog-lead',
    chords: [
      buildChordSpec(40, [0, 3, 7, 10], 'Em7', 'i7'),
      buildChordSpec(40, [0, 3, 7, 14], 'Em9', 'i9'),
      buildChordSpec(43, [0, 4, 7, 11], 'Gmaj7', 'IIImaj7'),
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'iv7'),
    ],
    kick:  [2,0,0,0, 0,0,0,0, 0,0,2,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,1],
    hat:   [1,0,1,1, 1,0,1,1, 1,0,1,1, 1,0,1,1],
    perc:  [0,0,1,0, 0,0,0,0, 0,0,1,0, 0,1,0,0],
    bassPattern: [0,null,null,3, null,null,5,null, 0,null,null,7, null,null,3,null],
    motifSteps:  [null,null,null,null, 2,null,null,null, null,null,null,null, 3,null,1,null],
    grooveNote: 'Dark minimal drum & bass roller with Reese bass movement',
  }),
  makeSketch({
    id: 'dnb-halftime-drift',
    name: 'Cloud Halftime',
    style: 'DnB',
    mood: 'Bright',
    bpm: 164,
    key: 'Eb Major',
    swing: 10,
    energy: 64,
    chordInst: 'tape-strings',
    bassInst: 'sub-808',
    leadInst: 'nylon-harp',
    chords: [
      buildChordSpec(51, [0, 4, 7, 11], 'Ebmaj7', 'Imaj7'),
      buildChordSpec(48, [0, 3, 7, 10], 'Cm7', 'vi7'),
      buildChordSpec(44, [0, 4, 7, 11], 'Abmaj7', 'IVmaj7'),
      buildChordSpec(46, [0, 4, 7, 14], 'Bbadd9', 'Vadd9'),
    ],
    kick:  [2,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,1],
    hat:   [1,1,1,0, 1,1,2,0, 1,1,1,0, 1,1,2,1],
    perc:  [0,0,0,1, 0,0,0,0, 0,0,0,1, 0,0,1,0],
    bassPattern: [0,null,null,null, null,null,7,null, null,null,null,null, 5,null,null,null],
    motifSteps:  [0,null,2,3, null,2,null,null, 1,null,3,null, 2,null,0,null],
    grooveNote: 'Spacious half-time snare on Beat 3 with fluttering top hats',
  }),

  // ==================== JAZZ (4) ====================
  makeSketch({
    id: 'jazz-blue-note',
    name: 'Late Blue Note',
    style: 'Jazz',
    mood: 'Warm',
    bpm: 108,
    key: 'F Major',
    swing: 44,
    energy: 54,
    chordInst: 'warm-ep',
    bassInst: 'upright-bass',
    leadInst: 'felt-piano',
    chords: [
      buildChordSpec(43, [0, 3, 7, 10], 'Gm7', 'ii7'),
      buildChordSpec(48, [0, 4, 7, 10], 'C7', 'V7'),
      buildChordSpec(41, [0, 4, 7, 11], 'Fmaj7', 'Imaj7'),
      buildChordSpec(50, [0, 3, 7, 10], 'Dm7', 'vi7'),
    ],
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 0,0,1,0, 0,0,0,0, 0,0,0,1],
    hat:   [2,0,0,0, 2,0,1,0, 2,0,0,0, 2,0,1,0],
    perc:  [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    bassPattern: [0,null,null,null, 4,null,null,null, 7,null,null,null, 10,null,null,null],
    motifSteps:  [null,null,2,null, null,3,null,null, 1,null,null,2, null,null,3,null],
    grooveNote: 'Classic ii-V-I-vi walking upright bass and swung ride pulse',
  }),
  makeSketch({
    id: 'jazz-bossa-breeze',
    name: 'Ipanema Breeze',
    style: 'Jazz',
    mood: 'Bright',
    bpm: 118,
    key: 'C Major',
    swing: 6,
    energy: 56,
    chordInst: 'nylon-harp',
    bassInst: 'upright-bass',
    leadInst: 'warm-ep',
    chords: [
      buildChordSpec(48, [0, 4, 7, 11], 'Cmaj7', 'Imaj7'),
      buildChordSpec(50, [0, 4, 7, 10], 'D7', 'II7'),
      buildChordSpec(50, [0, 3, 7, 10], 'Dm7', 'ii7'),
      buildChordSpec(43, [0, 4, 7, 10], 'G7', 'V7'),
    ],
    kick:  [2,0,0,1, 2,0,0,1, 2,0,0,1, 2,0,0,1],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
    perc:  [2,0,0,2, 0,0,2,0, 0,0,2,0, 0,2,0,0],
    bassPattern: [0,null,null,7, 0,null,null,7, 0,null,null,7, 0,null,5,null],
    motifSteps:  [0,null,null,2, null,null,3,null, null,null,1,null, null,2,null,null],
    grooveNote: 'Authentic 3-2 Bossa Nova clave cross-stick with nylon guitar comping',
  }),
  makeSketch({
    id: 'jazz-neosoul-pocket',
    name: 'Velvet Pocket',
    style: 'Jazz',
    mood: 'Moody',
    bpm: 84,
    key: 'Eb Major',
    swing: 32,
    energy: 52,
    chordInst: 'wurlitzer',
    bassInst: 'sub-808',
    leadInst: 'warm-ep',
    chords: [
      buildChordSpec(48, [0, 3, 7, 14], 'Cm9', 'vi9'),
      buildChordSpec(41, [0, 3, 7, 10], 'Fm7', 'ii7'),
      buildChordSpec(46, [0, 4, 7, 10], 'Bb7', 'V7'),
      buildChordSpec(51, [0, 4, 7, 11], 'Ebmaj7', 'Imaj7'),
    ],
    kick:  [2,0,0,0, 0,0,0,1, 0,1,0,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,1],
    hat:   [1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,0],
    perc:  [0,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    bassPattern: [0,null,null,null, null,null,null,7, null,0,null,null, null,5,3,null],
    motifSteps:  [3,null,2,null, null,1,null,0, null,2,null,3, null,1,null,null],
    grooveNote: 'Laid-back neo-soul pocket with lush 9th chords',
  }),
  makeSketch({
    id: 'jazz-modal-waltz',
    name: 'Nocturne Modal',
    style: 'Jazz',
    mood: 'Moody',
    bpm: 96,
    key: 'D Minor',
    swing: 38,
    energy: 46,
    chordInst: 'felt-piano',
    bassInst: 'upright-bass',
    leadInst: 'choir-pad',
    chords: [
      buildChordSpec(50, [0, 3, 7, 10], 'Dm7', 'i7'),
      buildChordSpec(50, [0, 3, 7, 14], 'Dm9', 'i9'),
      buildChordSpec(52, [0, 3, 7, 10], 'Em7', 'ii7'),
      buildChordSpec(50, [0, 3, 7, 10], 'Dm7', 'i7'),
    ],
    kick:  [2,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0],
    hat:   [2,0,0,1, 0,0,2,0, 0,1,0,0, 2,0,0,1],
    perc:  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    bassPattern: [0,null,null,null, null,null,7,null, null,null,5,null, null,null,3,null],
    motifSteps:  [0,null,null,3, null,null,2,null, null,null,1,null, null,null,null,null],
    grooveNote: 'Bill Evans-inspired Dorian voicings with sparse brush swing',
  }),

  // ==================== FOLK (4) ====================
  makeSketch({
    id: 'folk-porch-fingerpick',
    name: 'Porch Fingerpick',
    style: 'Folk',
    mood: 'Warm',
    bpm: 94,
    key: 'G Major',
    swing: 8,
    energy: 44,
    chordInst: 'nylon-harp',
    bassInst: 'upright-bass',
    leadInst: 'nylon-harp',
    chords: [
      buildChordSpec(43, [0, 4, 7, 12], 'G', 'I'),
      buildChordSpec(48, [0, 4, 7, 14], 'Cadd9', 'IVadd9'),
      buildChordSpec(40, [0, 3, 7, 10], 'Em7', 'vi7'),
      buildChordSpec(50, [0, 4, 7, 12], 'D', 'V'),
    ],
    kick:  [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    perc:  [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    bassPattern: [0,null,null,null, 7,null,null,null, 0,null,null,null, 7,null,null,null],
    motifSteps:  [0,null,2,null, 1,null,3,null, 0,null,2,null, 1,null,3,null],
    grooveNote: 'Rolling Travis-picked acoustic pattern with soft foot-stomp',
  }),
  makeSketch({
    id: 'folk-mountain-ballad',
    name: 'Cedar Ballad',
    style: 'Folk',
    mood: 'Moody',
    bpm: 78,
    key: 'A Minor',
    swing: 12,
    energy: 36,
    chordInst: 'felt-piano',
    bassInst: 'upright-bass',
    leadInst: 'nylon-harp',
    chords: [
      buildChordSpec(45, [0, 3, 7, 12], 'Am', 'i'),
      buildChordSpec(41, [0, 4, 7, 11], 'Fmaj7', 'VImaj7'),
      buildChordSpec(48, [0, 4, 7, 12], 'C', 'III'),
      buildChordSpec(43, [0, 4, 7, 12], 'G', 'VII'),
    ],
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    perc:  [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    bassPattern: [0,null,null,null, null,null,null,null, 7,null,null,null, null,null,null,null],
    motifSteps:  [0,null,null,1, null,null,2,null, 3,null,null,2, null,null,1,null],
    grooveNote: 'Intimate Bon Iver-style acoustic space built for lead vocals',
  }),
  makeSketch({
    id: 'folk-autumn-stride',
    name: 'Autumn Freight',
    style: 'Folk',
    mood: 'Bright',
    bpm: 112,
    key: 'C Major',
    swing: 10,
    energy: 62,
    chordInst: 'muted-guitar',
    bassInst: 'upright-bass',
    leadInst: 'banjo-pick',
    chords: [
      buildChordSpec(48, [0, 4, 7, 12], 'C', 'I'),
      buildChordSpec(41, [0, 4, 7, 12], 'F', 'IV'),
      buildChordSpec(45, [0, 3, 7, 12], 'Am', 'vi'),
      buildChordSpec(43, [0, 4, 7, 12], 'G', 'V'),
    ],
    kick:  [2,0,0,0, 1,0,0,0, 2,0,0,0, 1,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
    hat:   [1,0,1,1, 1,0,1,1, 1,0,1,1, 1,0,1,1],
    perc:  [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    bassPattern: [0,null,null,null, 7,null,null,null, 0,null,null,null, 7,null,5,null],
    motifSteps:  [0,null,1,2, null,3,2,null, 0,null,1,2, null,3,1,null],
    grooveNote: 'Boom-chick indie folk stride with palm-muted guitar chug',
  }),
  makeSketch({
    id: 'folk-campfire-waltz',
    name: 'Lantern Sway',
    style: 'Folk',
    mood: 'Warm',
    bpm: 88,
    key: 'D Minor',
    swing: 18,
    energy: 42,
    chordInst: 'nylon-harp',
    bassInst: 'upright-bass',
    leadInst: 'felt-piano',
    chords: [
      buildChordSpec(50, [0, 3, 7, 12], 'Dm', 'i'),
      buildChordSpec(46, [0, 4, 7, 12], 'Bb', 'VI'),
      buildChordSpec(41, [0, 4, 7, 12], 'F', 'III'),
      buildChordSpec(48, [0, 4, 7, 12], 'C', 'VII'),
    ],
    kick:  [2,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    perc:  [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    bassPattern: [0,null,null,null, 7,null,null,null, 0,null,null,null, 5,null,null,null],
    motifSteps:  [0,null,2,null, 3,null,2,null, 1,null,2,null, 0,null,null,null],
    grooveNote: 'Gentle folk sway leaving wide center room for harmonies',
  }),

  // ==================== BLUEGRASS (4) ====================
  makeSketch({
    id: 'bluegrass-appalachian-roll',
    name: 'Appalachian Roll',
    style: 'Bluegrass',
    mood: 'Bright',
    bpm: 132,
    key: 'G Major',
    swing: 16,
    energy: 78,
    chordInst: 'muted-guitar',
    bassInst: 'upright-bass',
    leadInst: 'banjo-pick',
    chords: [
      buildChordSpec(43, [0, 4, 7, 12], 'G', 'I'),
      buildChordSpec(43, [0, 4, 7, 12], 'G', 'I'),
      buildChordSpec(48, [0, 4, 7, 12], 'C', 'IV'),
      buildChordSpec(50, [0, 4, 7, 12], 'D', 'V'),
    ],
    kick:  [2,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,0],
    perc:  [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    bassPattern: [0,null,null,null, null,null,null,null, 7,null,null,null, null,null,5,null],
    motifSteps:  [0,1,2,3, 1,2,3,2, 0,1,2,3, 2,1,0,2],
    grooveNote: 'Forward-reverse Scruggs banjo roll with upright boom-chuck',
  }),
  makeSketch({
    id: 'bluegrass-high-lonesome',
    name: 'High Lonesome',
    style: 'Bluegrass',
    mood: 'Moody',
    bpm: 124,
    key: 'D Minor',
    swing: 12,
    energy: 74,
    chordInst: 'muted-guitar',
    bassInst: 'upright-bass',
    leadInst: 'banjo-pick',
    chords: [
      buildChordSpec(50, [0, 3, 7, 12], 'Dm', 'i'),
      buildChordSpec(48, [0, 4, 7, 12], 'C', 'VII'),
      buildChordSpec(46, [0, 4, 7, 12], 'Bb', 'VI'),
      buildChordSpec(45, [0, 4, 7, 10], 'A7', 'V7'),
    ],
    kick:  [2,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [1,0,1,0, 2,0,1,0, 1,0,1,0, 2,0,1,0],
    perc:  [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    bassPattern: [0,null,null,null, 7,null,null,null, 0,null,null,null, 7,null,null,null],
    motifSteps:  [0,2,1,3, 0,2,3,1, 0,2,1,3, 2,1,0,null],
    grooveNote: 'Minor mountain modal drive with sharp mandolin-style backbeat chop',
  }),
  makeSketch({
    id: 'bluegrass-creekside',
    name: 'Creekside Banjo',
    style: 'Bluegrass',
    mood: 'Warm',
    bpm: 116,
    key: 'C Major',
    swing: 22,
    energy: 64,
    chordInst: 'nylon-harp',
    bassInst: 'upright-bass',
    leadInst: 'banjo-pick',
    chords: [
      buildChordSpec(48, [0, 4, 7, 12], 'C', 'I'),
      buildChordSpec(41, [0, 4, 7, 12], 'F', 'IV'),
      buildChordSpec(48, [0, 4, 7, 12], 'C', 'I'),
      buildChordSpec(43, [0, 4, 7, 12], 'G', 'V'),
    ],
    kick:  [2,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    perc:  [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    bassPattern: [0,null,null,null, null,null,null,null, 7,null,null,null, null,null,4,null],
    motifSteps:  [0,null,2,3, 1,null,2,3, 0,null,2,3, 2,1,0,null],
    grooveNote: 'Clawhammer-inspired porch pickin groove with warm upright bass',
  }),
  makeSketch({
    id: 'bluegrass-breakdown',
    name: 'Foggy Breakdown',
    style: 'Bluegrass',
    mood: 'Driving',
    bpm: 146,
    key: 'G Major',
    swing: 10,
    energy: 90,
    chordInst: 'muted-guitar',
    bassInst: 'upright-bass',
    leadInst: 'banjo-pick',
    chords: [
      buildChordSpec(43, [0, 4, 7, 12], 'G', 'I'),
      buildChordSpec(40, [0, 3, 7, 12], 'Em', 'vi'),
      buildChordSpec(48, [0, 4, 7, 12], 'C', 'IV'),
      buildChordSpec(50, [0, 4, 7, 10], 'D7', 'V7'),
    ],
    kick:  [2,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [1,1,2,1, 1,1,2,1, 1,1,2,1, 1,1,2,1],
    perc:  [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    bassPattern: [0,null,null,null, 7,null,null,null, 0,null,null,null, 7,null,5,null],
    motifSteps:  [0,1,2,3, 2,1,2,3, 0,1,2,3, 3,2,1,0],
    grooveNote: 'Fast 146 BPM festival breakdown with continuous 16th rolls',
  }),

  // ==================== AMBIENT (4) ====================
  makeSketch({
    id: 'ambient-glass-horizon',
    name: 'Glass Horizon',
    style: 'Ambient',
    mood: 'Bright',
    bpm: 72,
    key: 'C Major',
    swing: 0,
    energy: 24,
    chordInst: 'tape-strings',
    bassInst: 'sub-808',
    leadInst: 'soft-bell',
    chords: [
      buildChordSpec(48, [0, 4, 7, 11], 'Cmaj7', 'Imaj7'),
      buildChordSpec(41, [0, 4, 7, 11], 'Fmaj7', 'IVmaj7'),
      buildChordSpec(45, [0, 3, 7, 14], 'Am9', 'vi9'),
      buildChordSpec(43, [0, 4, 7, 14], 'Gadd9', 'Vadd9'),
    ],
    kick:  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    perc:  [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    bassPattern: [0,null,null,null, null,null,null,null, null,null,null,null, null,null,null,null],
    motifSteps:  [0,null,null,null, 2,null,null,null, 3,null,null,null, null,null,1,null],
    grooveNote: 'Beatless luminous string bed with crystalline bell overtones',
  }),
  makeSketch({
    id: 'ambient-tape-drift',
    name: 'Tape Drift',
    style: 'Ambient',
    mood: 'Warm',
    bpm: 66,
    key: 'Eb Major',
    swing: 0,
    energy: 20,
    chordInst: 'vinyl-drift',
    bassInst: 'sub-808',
    leadInst: 'felt-piano',
    chords: [
      buildChordSpec(51, [0, 4, 7, 11], 'Ebmaj7', 'Imaj7'),
      buildChordSpec(44, [0, 4, 7, 14], 'Abadd9', 'IVadd9'),
      buildChordSpec(48, [0, 3, 7, 10], 'Cm7', 'vi7'),
      buildChordSpec(46, [0, 5, 7, 12], 'Bbsus4', 'Vsus4'),
    ],
    kick:  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    perc:  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    bassPattern: [0,null,null,null, null,null,null,null, 7,null,null,null, null,null,null,null],
    motifSteps:  [null,null,2,null, null,null,null,null, 3,null,null,null, null,1,null,null],
    grooveNote: 'Slow cassette-loop harmonic swells with sparse felt piano notes',
  }),
  makeSketch({
    id: 'ambient-rain-conservatory',
    name: 'Rain Conservatory',
    style: 'Ambient',
    mood: 'Moody',
    bpm: 76,
    key: 'E Minor',
    swing: 8,
    energy: 30,
    chordInst: 'choir-pad',
    bassInst: 'upright-bass',
    leadInst: 'nylon-harp',
    chords: [
      buildChordSpec(40, [0, 3, 7, 14], 'Em9', 'i9'),
      buildChordSpec(48, [0, 4, 7, 11], 'Cmaj7', 'VImaj7'),
      buildChordSpec(43, [0, 4, 7, 11], 'Gmaj7', 'IIImaj7'),
      buildChordSpec(47, [0, 3, 7, 10], 'Bm7', 'v7'),
    ],
    kick:  [1,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,1],
    perc:  [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0],
    bassPattern: [0,null,null,null, null,null,null,null, null,null,7,null, null,null,null,null],
    motifSteps:  [0,null,1,null, 3,null,2,null, null,null,1,null, 2,null,null,null],
    grooveNote: 'Breathy choral wash with delicate raindrop harp plucks',
  }),
  makeSketch({
    id: 'ambient-solar-pulse',
    name: 'Solar Pulse',
    style: 'Ambient',
    mood: 'Driving',
    bpm: 98,
    key: 'A Minor',
    swing: 0,
    energy: 48,
    chordInst: 'tape-strings',
    bassInst: 'reese-bass',
    leadInst: 'soft-bell',
    chords: [
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'i7'),
      buildChordSpec(41, [0, 4, 7, 11], 'Fmaj7', 'VImaj7'),
      buildChordSpec(48, [0, 4, 7, 11], 'Cmaj7', 'IIImaj7'),
      buildChordSpec(43, [0, 4, 7, 14], 'Gadd9', 'VIIadd9'),
    ],
    kick:  [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    perc:  [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    bassPattern: [0,null,0,null, 0,null,0,null, 0,null,0,null, 7,null,5,null],
    motifSteps:  [0,2,3,2, 0,2,3,2, 1,2,3,2, 1,3,2,0],
    grooveNote: 'Hypnotic Krautrock-ambient arpeggio pulse for long vocal takes',
  }),

  // ==================== ROCK (4) ====================
  makeSketch({
    id: 'rock-indie-drive',
    name: 'Indie Drive',
    style: 'Rock',
    mood: 'Driving',
    bpm: 134,
    key: 'G Major',
    swing: 0,
    energy: 84,
    chordInst: 'muted-guitar',
    bassInst: 'reese-bass',
    leadInst: 'analog-lead',
    chords: [
      buildChordSpec(43, [0, 4, 7, 12], 'G', 'I'),
      buildChordSpec(40, [0, 3, 7, 12], 'Em', 'vi'),
      buildChordSpec(48, [0, 4, 7, 12], 'C', 'IV'),
      buildChordSpec(50, [0, 4, 7, 12], 'D', 'V'),
    ],
    kick:  [2,0,0,0, 0,0,1,0, 2,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [2,0,1,0, 2,0,1,0, 2,0,1,0, 2,0,1,0],
    perc:  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,1,0],
    bassPattern: [0,null,0,null, 0,null,0,null, 0,null,0,null, 7,null,5,null],
    motifSteps:  [0,null,2,null, 3,null,2,null, 1,null,2,null, 3,null,0,null],
    grooveNote: 'Tight 8th-note indie guitar chug with punchy snare backbeat',
  }),
  makeSketch({
    id: 'rock-shoegaze-swell',
    name: 'Velvet Shoegaze',
    style: 'Rock',
    mood: 'Moody',
    bpm: 112,
    key: 'E Minor',
    swing: 6,
    energy: 70,
    chordInst: 'tape-strings',
    bassInst: 'reese-bass',
    leadInst: 'vinyl-drift',
    chords: [
      buildChordSpec(40, [0, 3, 7, 14], 'Em9', 'i9'),
      buildChordSpec(48, [0, 4, 7, 11], 'Cmaj7', 'VImaj7'),
      buildChordSpec(45, [0, 3, 7, 14], 'Am9', 'iv9'),
      buildChordSpec(43, [0, 4, 7, 14], 'Gadd9', 'IIIadd9'),
    ],
    kick:  [2,0,0,1, 0,0,0,0, 2,0,1,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,1],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,2,0],
    perc:  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    bassPattern: [0,null,0,null, null,0,null,null, 0,null,0,null, null,7,null,null],
    motifSteps:  [3,null,null,null, 2,null,null,null, 1,null,null,null, 2,null,3,null],
    grooveNote: 'Washed-out dreamy chord wall with big tom/snare sway',
  }),
  makeSketch({
    id: 'rock-post-punk',
    name: 'Concrete Pulse',
    style: 'Rock',
    mood: 'Driving',
    bpm: 144,
    key: 'A Minor',
    swing: 0,
    energy: 90,
    chordInst: 'wurlitzer',
    bassInst: 'reese-bass',
    leadInst: 'muted-guitar',
    chords: [
      buildChordSpec(45, [0, 3, 7, 12], 'Am', 'i'),
      buildChordSpec(43, [0, 4, 7, 12], 'G', 'VII'),
      buildChordSpec(41, [0, 4, 7, 12], 'F', 'VI'),
      buildChordSpec(40, [0, 3, 7, 12], 'Em', 'v'),
    ],
    kick:  [2,0,0,0, 2,0,0,0, 2,0,0,0, 2,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,1,0],
    hat:   [2,1,2,1, 2,1,2,1, 2,1,2,1, 2,1,2,1],
    perc:  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    bassPattern: [0,0,7,0, 0,0,5,0, 0,0,7,0, 3,0,5,0],
    motifSteps:  [2,null,2,null, 3,null,1,null, 2,null,2,null, 0,null,1,null],
    grooveNote: 'Motorik post-punk bassline with relentless straight 16th hats',
  }),
  makeSketch({
    id: 'rock-acoustic-anthem',
    name: 'Rooftop Anthem',
    style: 'Rock',
    mood: 'Bright',
    bpm: 118,
    key: 'Bb Major',
    swing: 4,
    energy: 76,
    chordInst: 'felt-piano',
    bassInst: 'upright-bass',
    leadInst: 'muted-guitar',
    chords: [
      buildChordSpec(46, [0, 4, 7, 12], 'Bb', 'I'),
      buildChordSpec(41, [0, 4, 7, 12], 'F', 'V'),
      buildChordSpec(43, [0, 3, 7, 12], 'Gm', 'vi'),
      buildChordSpec(51, [0, 4, 7, 12], 'Eb', 'IV'),
    ],
    kick:  [2,0,0,0, 0,0,2,0, 2,0,0,0, 0,0,1,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [2,0,1,0, 2,0,1,0, 2,0,1,0, 2,0,1,1],
    perc:  [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    bassPattern: [0,null,null,null, 0,null,7,null, 0,null,null,null, 5,null,7,null],
    motifSteps:  [0,null,1,null, 2,null,3,null, 2,null,1,null, 0,null,2,null],
    grooveNote: 'Stadium-ready piano & clap anthem with lifting chord progression',
  }),

  // ==================== LO-FI (4) ====================
  makeSketch({
    id: 'lofi-dusty-boombap',
    name: 'Dusty Boom-Bap',
    style: 'Lo-Fi',
    mood: 'Warm',
    bpm: 86,
    key: 'A Minor',
    swing: 36,
    energy: 54,
    chordInst: 'warm-ep',
    bassInst: 'sub-808',
    leadInst: 'vinyl-drift',
    chords: [
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'i7'),
      buildChordSpec(50, [0, 3, 7, 10], 'Dm7', 'iv7'),
      buildChordSpec(43, [0, 4, 7, 10], 'G7', 'VII7'),
      buildChordSpec(48, [0, 4, 7, 11], 'Cmaj7', 'IIImaj7'),
    ],
    kick:  [2,0,0,0, 0,0,0,1, 0,0,2,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,0],
    perc:  [0,0,0,0, 0,0,0,0, 0,0,0,1, 0,0,0,0],
    bassPattern: [0,null,null,null, null,null,null,5, null,null,7,null, null,null,3,null],
    motifSteps:  [null,null,2,null, null,3,null,null, 1,null,null,null, null,2,null,null],
    grooveNote: 'Head-nodding 90s boom-bap swing with dusty Rhodes chords',
  }),
  makeSketch({
    id: 'lofi-midnight-rhodes',
    name: '3AM Train Car',
    style: 'Lo-Fi',
    mood: 'Moody',
    bpm: 78,
    key: 'D Minor',
    swing: 28,
    energy: 42,
    chordInst: 'felt-piano',
    bassInst: 'upright-bass',
    leadInst: 'warm-ep',
    chords: [
      buildChordSpec(50, [0, 3, 7, 14], 'Dm9', 'i9'),
      buildChordSpec(46, [0, 4, 7, 11], 'Bbmaj7', 'VImaj7'),
      buildChordSpec(43, [0, 3, 7, 10], 'Gm7', 'iv7'),
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'v7'),
    ],
    kick:  [2,0,0,0, 0,0,0,0, 0,1,0,0, 0,0,1,0],
    snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
    hat:   [1,0,0,1, 1,0,0,1, 1,0,0,1, 1,0,1,0],
    perc:  [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,1],
    bassPattern: [0,null,null,null, null,null,null,null, 7,null,null,null, null,5,null,null],
    motifSteps:  [0,null,null,null, 3,null,2,null, null,null,1,null, null,null,0,null],
    grooveNote: 'Sleepy late-night lo-fi felt piano with lazy snare placement',
  }),
  makeSketch({
    id: 'lofi-dilla-bounce',
    name: 'Detroit Bounce',
    style: 'Lo-Fi',
    mood: 'Bright',
    bpm: 92,
    key: 'F Major',
    swing: 48,
    energy: 64,
    chordInst: 'wurlitzer',
    bassInst: 'sub-808',
    leadInst: 'soft-bell',
    chords: [
      buildChordSpec(41, [0, 4, 7, 11], 'Fmaj7', 'Imaj7'),
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'iii7'),
      buildChordSpec(43, [0, 3, 7, 10], 'Gm7', 'ii7'),
      buildChordSpec(48, [0, 4, 7, 10], 'C7', 'V7'),
    ],
    kick:  [2,0,0,1, 0,0,0,0, 0,0,2,0, 0,1,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [1,1,1,0, 1,1,1,0, 1,1,1,0, 1,1,2,0],
    perc:  [0,0,0,0, 1,0,0,1, 0,0,0,0, 1,0,0,0],
    bassPattern: [0,null,null,0, null,null,null,7, null,null,0,null, null,5,3,null],
    motifSteps:  [2,null,3,null, null,1,null,2, 3,null,null,0, null,2,null,null],
    grooveNote: 'Heavy unquantized-feel Dilla swing with bouncy Wurlitzer stabs',
  }),
  makeSketch({
    id: 'lofi-cassette-soul',
    name: 'Cassette Soul',
    style: 'Lo-Fi',
    mood: 'Warm',
    bpm: 82,
    key: 'C Major',
    swing: 22,
    energy: 50,
    chordInst: 'choir-pad',
    bassInst: 'upright-bass',
    leadInst: 'nylon-harp',
    chords: [
      buildChordSpec(48, [0, 4, 7, 11], 'Cmaj7', 'Imaj7'),
      buildChordSpec(40, [0, 3, 7, 10], 'Em7', 'iii7'),
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'vi7'),
      buildChordSpec(41, [0, 4, 7, 11], 'Fmaj7', 'IVmaj7'),
    ],
    kick:  [2,0,0,0, 0,0,1,0, 2,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,1],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    perc:  [0,0,1,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],
    bassPattern: [0,null,null,null, null,null,7,null, 0,null,null,null, 5,null,4,null],
    motifSteps:  [0,null,2,null, 3,null,null,2, 1,null,2,null, 0,null,null,null],
    grooveNote: 'Soulful choir-pad sample flip feel with crisp acoustic plucks',
  }),

  // ==================== AFRO / FUNK (4) ====================
  makeSketch({
    id: 'funk-pocket-clav',
    name: 'Pocket Clav',
    style: 'Afro / Funk',
    mood: 'Bright',
    bpm: 108,
    key: 'E Minor',
    swing: 18,
    energy: 82,
    chordInst: 'wurlitzer',
    bassInst: 'reese-bass',
    leadInst: 'muted-guitar',
    chords: [
      buildChordSpec(40, [0, 3, 7, 10], 'Em7', 'i7'),
      buildChordSpec(45, [0, 4, 7, 10], 'A7', 'IV7'),
      buildChordSpec(40, [0, 3, 7, 10], 'Em7', 'i7'),
      buildChordSpec(47, [0, 3, 7, 10], 'Bm7', 'v7'),
    ],
    kick:  [2,0,0,0, 0,0,0,1, 0,0,2,0, 0,0,0,0],
    snare: [0,0,0,0, 2,0,0,1, 0,1,0,0, 2,0,0,1],
    hat:   [2,1,1,1, 2,1,1,1, 2,1,1,1, 2,1,1,1],
    perc:  [0,0,1,0, 2,0,0,0, 0,0,1,0, 2,0,0,0],
    bassPattern: [0,null,0,3, null,5,null,7, 0,null,10,null, 7,null,5,3],
    motifSteps:  [0,null,1,2, null,3,null,1, 0,null,2,null, 3,1,null,2],
    grooveNote: 'Syncopated James Brown-inspired 16th funk pocket on the One',
  }),
  makeSketch({
    id: 'afro-lagos-pulse',
    name: 'Lagos Pulse',
    style: 'Afro / Funk',
    mood: 'Warm',
    bpm: 114,
    key: 'F Major',
    swing: 16,
    energy: 78,
    chordInst: 'warm-ep',
    bassInst: 'sub-808',
    leadInst: 'nylon-harp',
    chords: [
      buildChordSpec(41, [0, 4, 7, 11], 'Fmaj7', 'Imaj7'),
      buildChordSpec(43, [0, 3, 7, 10], 'Gm7', 'ii7'),
      buildChordSpec(48, [0, 4, 7, 10], 'C7', 'V7'),
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'iii7'),
    ],
    kick:  [2,0,0,0, 2,0,0,0, 2,0,0,0, 2,0,0,0],
    snare: [0,0,0,1, 0,0,1,0, 0,0,0,1, 0,0,1,0],
    hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
    perc:  [0,0,0,2, 0,0,2,0, 0,0,0,2, 0,0,2,0],
    bassPattern: [0,null,null,7, null,null,0,null, 0,null,null,7, null,5,null,3],
    motifSteps:  [0,null,2,null, null,3,null,1, 0,null,2,null, null,3,2,null],
    grooveNote: 'Modern Afrobeats log-drum syncopation with warm Rhodes bed',
  }),
  makeSketch({
    id: 'funk-disco-strut',
    name: 'Mirrorball Strut',
    style: 'Afro / Funk',
    mood: 'Driving',
    bpm: 120,
    key: 'G Major',
    swing: 8,
    energy: 86,
    chordInst: 'tape-strings',
    bassInst: 'upright-bass',
    leadInst: 'muted-guitar',
    chords: [
      buildChordSpec(43, [0, 4, 7, 11], 'Gmaj7', 'Imaj7'),
      buildChordSpec(40, [0, 3, 7, 10], 'Em7', 'vi7'),
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'ii7'),
      buildChordSpec(50, [0, 4, 7, 10], 'D7', 'V7'),
    ],
    kick:  [2,0,0,0, 2,0,0,0, 2,0,0,0, 2,0,0,0],
    snare: [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,1],
    perc:  [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,1,0],
    bassPattern: [0,null,12,null, 0,null,12,null, 0,null,12,null, 7,null,10,null],
    motifSteps:  [0,null,2,3, null,2,1,null, 0,null,2,3, null,1,2,3],
    grooveNote: 'Classic octave disco bassline with soaring tape strings',
  }),
  makeSketch({
    id: 'afro-dub-skank',
    name: 'Kingston Dub',
    style: 'Afro / Funk',
    mood: 'Moody',
    bpm: 84,
    key: 'D Minor',
    swing: 24,
    energy: 58,
    chordInst: 'wurlitzer',
    bassInst: 'sub-808',
    leadInst: 'soft-bell',
    chords: [
      buildChordSpec(50, [0, 3, 7, 10], 'Dm7', 'i7'),
      buildChordSpec(50, [0, 3, 7, 10], 'Dm7', 'i7'),
      buildChordSpec(43, [0, 3, 7, 10], 'Gm7', 'iv7'),
      buildChordSpec(45, [0, 3, 7, 10], 'Am7', 'v7'),
    ],
    kick:  [0,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
    snare: [0,0,0,0, 0,0,0,0, 2,0,0,0, 0,0,0,0],
    hat:   [1,0,2,0, 1,0,2,0, 1,0,2,0, 1,0,2,0],
    perc:  [0,0,0,0, 2,0,0,0, 0,0,0,0, 2,0,0,0],
    bassPattern: [0,null,null,0, null,7,null,null, 0,null,null,null, 5,null,3,null],
    motifSteps:  [null,null,null,null, 2,null,null,null, null,null,null,null, 3,null,null,null],
    grooveNote: 'One-drop reggae dub groove with offbeat skank chords and deep sub',
  }),
]);

/**
 * Transposes a Forge sketch cleanly to match a target session Key and optionally user Chords.
 */
export function adaptSketchToSession(sketch, { targetKey, targetBpm, userChords = null, locks = {} } = {}) {
  const srcKey = parseKeyRoot(sketch.key);
  const dstKey = parseKeyRoot(targetKey || sketch.key);
  let delta = dstKey.semi - srcKey.semi;
  while (delta > 6) delta -= 12;
  while (delta < -6) delta += 12;

  const transposedChords =
    userChords && userChords.length >= 2 && !locks.chords
      ? userChords.slice(0, 4).map((ch) => ({
          symbol: ch.symbol,
          roman: ch.roman || 'I',
          midi: [...ch.midi],
        }))
      : sketch.chords.map((ch) => {
          const shiftedMidi = ch.midi.map((m) => m + delta);
          const rootName = SEMI_TO_NAME[((shiftedMidi[0] % 12) + 12) % 12];
          const suffix = ch.symbol.replace(/^[A-G][#b]?/, '');
          return {
            symbol: `${rootName}${suffix}`,
            roman: ch.roman,
            midi: shiftedMidi,
          };
        });

  return {
    ...sketch,
    key: targetKey || sketch.key,
    bpm: Number(targetBpm) || sketch.bpm,
    chords: transposedChords,
    drums: {
      kick: [...sketch.drums.kick],
      snare: [...sketch.drums.snare],
      hat: [...sketch.drums.hat],
      perc: [...sketch.drums.perc],
    },
    bassPattern: [...sketch.bassPattern],
    motifSteps: [...sketch.motifSteps],
  };
}

/**
 * Creates a bounded, musically coherent variation of a sketch while strictly preserving locked parts.
 */
export function createMusicalVariation(currentSketch, { locks = {}, energy = 65, variantSeed = 1 } = {}) {
  const next = {
    ...currentSketch,
    id: `${currentSketch.id}-v${variantSeed}`,
    chords: currentSketch.chords.map((c) => ({ ...c, midi: [...c.midi] })),
    drums: {
      kick: [...currentSketch.drums.kick],
      snare: [...currentSketch.drums.snare],
      hat: [...currentSketch.drums.hat],
      perc: [...currentSketch.drums.perc],
    },
    bassPattern: [...currentSketch.bassPattern],
    motifSteps: [...currentSketch.motifSteps],
  };

  // 1. Harmonic voice-leading inversion / passing chord lift (unless Chords locked)
  if (!locks.chords) {
    next.chords = next.chords.map((ch, idx) => {
      const m = [...ch.midi];
      if ((idx + variantSeed) % 2 === 1 && m.length >= 4) {
        // Smooth first inversion voice-leading: move lowest chord tone up an octave or drop top note
        if (m[0] < 50) {
          m[0] += 12;
          m.sort((a, b) => a - b);
        } else {
          m[m.length - 1] -= 12;
          m.sort((a, b) => a - b);
        }
      }
      return { ...ch, midi: m };
    });
  }

  // 2. Bounded groove variation (syncopation ghost notes & fills scaled by energy, unless Drums locked)
  if (!locks.drums) {
    const hiDensity = energy > 65;
    // Rotate or embellish end-of-bar turnaround cleanly without destroying downbeats
    if (variantSeed % 2 === 1) {
      next.drums.snare[15] = hiDensity ? 1 : next.drums.snare[15];
      next.drums.perc[14] = next.drums.perc[14] ? 0 : 1;
      if (hiDensity && next.drums.kick[14] === 0) next.drums.kick[14] = 1;
    } else {
      next.drums.hat[7] = next.drums.hat[7] ? 2 : 1;
      next.drums.kick[10] = next.drums.kick[10] || (hiDensity ? 1 : 0);
      next.drums.snare[15] = 0;
    }
  }

  // 3. Bass phrasing pickup variation (unless Bass locked)
  if (!locks.bass) {
    const bassPickup = variantSeed % 2 === 1 ? 7 : 5;
    next.bassPattern[14] = next.bassPattern[14] === null ? bassPickup : null;
    next.bassPattern[6] = next.bassPattern[6] === null && energy > 55 ? 7 : next.bassPattern[6];
  }

  // 4. Motif phrasing contour shift
  const shift = variantSeed % 3;
  next.motifSteps = next.motifSteps.map((deg, idx) => {
    if (deg === null) return idx === 11 && energy > 60 ? 2 : null;
    return (deg + shift) % 4;
  });

  return next;
}

/**
 * Isolated Forge Preview Player:
 * Schedules the 4-bar sketch (Chords + Bass + Motif + Drums) on the shared AudioContext
 * with bounded human micro-timing & velocity dynamics without overwriting the active session.
 */
export class ForgePreviewPlayer {
  constructor(callbacks = {}) {
    this.onStateChange = callbacks.onStateChange || (() => {});
    this.onBarStep = callbacks.onBarStep || (() => {});

    this.audioCtx = null;
    this.instruments = null;
    this.isPlaying = false;
    this.sketch = null;
    this.humanFeel = 0.35;
    this.energy = 0.65;
    this.locks = { chords: false, drums: false, bass: false };

    this.stepIndex = 0;
    this.barIndex = 0;
    this.nextTime = 0;
    this.timerId = null;
  }

  attach(audioCtx, instruments) {
    this.audioCtx = audioCtx;
    this.instruments = instruments;
  }

  updateControls({ humanFeel, energy, sketch }) {
    if (typeof humanFeel === 'number') this.humanFeel = Math.max(0, Math.min(1, humanFeel));
    if (typeof energy === 'number') this.energy = Math.max(0, Math.min(1, energy));
    if (sketch) this.sketch = sketch;
  }

  start(sketch, { humanFeel = 0.35, energy = 0.65 } = {}) {
    if (!this.audioCtx || !this.instruments || !sketch) return;
    this.stop();
    this.sketch = sketch;
    this.humanFeel = humanFeel;
    this.energy = energy;
    this.isPlaying = true;
    this.stepIndex = 0;
    this.barIndex = 0;
    this.nextTime = this.audioCtx.currentTime + 0.04;
    this.timerId = setInterval(() => this._tick(), 25);
    this.onStateChange({ playing: true, sketchId: sketch.id });
  }

  stop() {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    const wasPlaying = this.isPlaying;
    this.isPlaying = false;
    if (wasPlaying) {
      this.onStateChange({ playing: false, sketchId: null });
      this.onBarStep({ bar: -1, step: -1 });
    }
  }

  _tick() {
    if (!this.isPlaying || !this.audioCtx || !this.sketch) return;
    while (this.nextTime < this.audioCtx.currentTime + 0.1) {
      this._scheduleStep(this.barIndex, this.stepIndex, this.nextTime);
      const bpm = Math.max(40, Math.min(220, Number(this.sketch.bpm) || 100));
      const sixteenth = 60 / bpm / 4;
      const swingDelta = sixteenth * ((this.sketch.swing || 0) / 100) * 0.45;
      const dur = this.stepIndex % 2 === 0 ? sixteenth + swingDelta : sixteenth - swingDelta;
      this.nextTime += Math.max(0.035, dur);

      this.stepIndex++;
      if (this.stepIndex >= 16) {
        this.stepIndex = 0;
        this.barIndex = (this.barIndex + 1) % Math.max(1, this.sketch.chords.length);
      }
    }
  }

  _scheduleStep(barIdx, stepIdx, baseTime) {
    const sk = this.sketch;
    const bpm = Math.max(40, Math.min(220, Number(sk.bpm) || 100));
    const sixteenth = 60 / bpm / 4;
    const chord = sk.chords[barIdx % sk.chords.length];

    // Bounded musical humanization: max +/- 12ms micro-timing & gentle velocity phrasing
    const jitter = () => (Math.random() - 0.5) * 0.022 * this.humanFeel;
    const dynVel = (base) => {
      const phraseLift = stepIdx === 0 ? 8 : stepIdx === 8 ? 4 : -4;
      const energyShift = Math.round((this.energy - 0.5) * 26);
      const rand = Math.round((Math.random() - 0.5) * 14 * this.humanFeel);
      return Math.max(28, Math.min(122, base + phraseLift + energyShift + rand));
    };

    const t = Math.max(this.audioCtx.currentTime + 0.005, baseTime + jitter());

    // 1. Drums
    const drumMap = [
      { id: 'kick', arr: sk.drums.kick },
      { id: 'snare', arr: sk.drums.snare },
      { id: 'hat-closed', arr: sk.drums.hat },
      { id: 'clap', arr: sk.drums.perc },
    ];
    for (const d of drumMap) {
      const lvl = d.arr[stepIdx] || 0;
      if (lvl > 0) {
        this.instruments.triggerDrum(d.id, dynVel(lvl === 2 ? 104 : 72), t);
      }
    }

    // 2. Chord voicing with gentle strum/human roll on Beat 1 (and Beat 3 when energy > 0.55)
    if (chord && (stepIdx === 0 || (stepIdx === 8 && this.energy > 0.58 && sk.style !== 'Ambient'))) {
      const strum = 0.014 * this.humanFeel;
      const chordDur = stepIdx === 0 ? sixteenth * (this.energy > 0.58 ? 7.5 : 15) : sixteenth * 7;
      chord.midi.forEach((m, vIdx) => {
        this.instruments.noteOn(m, dynVel(stepIdx === 0 ? 78 : 64), {
          instrumentId: sk.chordInst,
          atTime: t + vIdx * strum,
          durationSec: Math.min(2.4, chordDur),
        });
      });
    }

    // 3. Bassline anchored to chord root
    const bassOffset = sk.bassPattern[stepIdx];
    if (chord && bassOffset !== null && bassOffset !== undefined) {
      const bassMidi = Math.max(28, chord.midi[0] - 12 + bassOffset);
      this.instruments.noteOn(bassMidi, dynVel(92), {
        instrumentId: sk.bassInst,
        atTime: t,
        durationSec: sixteenth * 1.9,
      });
    }

    // 4. Melodic motif phrasing (active when energy >= 0.28)
    const motifDeg = sk.motifSteps[stepIdx];
    if (chord && motifDeg !== null && motifDeg !== undefined && this.energy >= 0.22) {
      const noteMidi = chord.midi[motifDeg % chord.midi.length] + 12;
      this.instruments.noteOn(noteMidi, dynVel(70), {
        instrumentId: sk.leadInst,
        atTime: t + 0.004,
        durationSec: sixteenth * 1.75,
      });
    }

    this.onBarStep({ bar: barIdx, step: stepIdx, chordSymbol: chord?.symbol || '' });
  }
}
