# Phaser — Phase 2 Architecture & Context Handoff Brief

## 1. Product Vision & Guardrails
**Phaser** is a lightweight, human-first, offline-installable mobile audio capture and 4-layer pre-DAW sketchpad built for catching musical sparks on the go and exporting clean, lossless multi-stem drop-in packages for desktop DAWs (Ableton Live, Logic Pro, FL Studio, Reaper, Pro Tools).

- **Human-First Boundary:** Captures human intent (voice memos, 4-layer overdubs, hummed melodies, tapped rhythms, chord progressions, live MIDI playing, lyrics). Optional procedural seed tones never overwrite human takes (`humanAuthored: true`, `aiOverwritePermitted: false`).
- **Zero IP Scraping:** Procedural seed/reference signals originate strictly from original Web Audio DSP (`license: "CC0-1.0"`, `scrapedSourceMaterial: false`).
- **Zero-Dependency Vanilla Stack:** Pure vanilla HTML, CSS, and native ES modules (Web Audio API, `AudioWorklet`, Web MIDI API, Canvas 2D, IndexedDB, native Service Worker + Web App Manifest). Zero React, Tailwind, or runtime npm dependencies.
- **Mobile Performance Budget:** 60fps DPR-scaled Canvas 2D (max 2x DPR), pre-allocated typed arrays in both Canvas and `AudioWorklet`, explicit iOS `AudioContext` tap-to-unlock, and 44px+ touch targets.

---

## 2. Phase 2 Capabilities Delivered

1. **True Pitch-Shifted 4-Voice Messina Vocal Harmonizer (`dsp-worklet.js`):**
   - Pre-allocated 4096-sample circular vocal delay buffer inside the isolated `AudioWorkletProcessor`.
   - 4 pitch-synchronous dual-window Hann overlap-add vocal pitch-shifters driven dynamically by the live monophonic YIN pitch period ($f_0$) and steered to the active 4-note chord voicing.
   - Voiced/unvoiced sibilant gating (ZCR + YIN clarity bypass) keeps consonants crisp on the dry path without granular smearing, while inverse formant tilt compensation preserves natural vocal timbre across pitch shifts.
   - Parallel raw dry vocal PCM capture (`audio/<slug>_layer_<n>_dry.wav`) runs alongside the harmonized take so singers always retain a clean dry safety stem in their DAW bundle.
2. **4-Layer Synchronized Overdub Deck (`capture-engine.js`, `app.js`, `data-contract.js`):**
   - Layer 1 (Lead Vocal) + Layers 2–4 (Harmony Double, Guitar/Keys, Rhythm/Texture).
   - Sample-accurate overdub sync: backing `AudioBufferSourceNode` playback and the `AudioWorklet` recording arm share a single scheduled `AudioContext.currentTime` timestamp, eliminating `MessagePort` jitter.
   - Mobile RAM optimization: layers store only `Float32Array` PCM in active memory (no duplicate `wavBytes` in JS heap); WAV headers/bytes are encoded on-the-fly during IndexedDB save and `.zip` export, with a live RAM budget readout inside the collapsible calibration drawer.
   - Per-layer Arm, Mute, Solo, live Gain trim, 28-bar amplitude peak envelope strip, optional 4-beat acoustic count-in, and `0–150 ms` Overdub Latency Trim.
3. **Built-In Playable MIDI Keyboard & Numark Web MIDI Compatibility (`capture-engine.js`, `app.js`):**
   - Responsive built-in playable MIDI keyboard: 1 full octave (7 wide keys, ≥48px touch width) on phones (`< 640px`) and 2 full octaves (14 white keys) on tablet/desktop, with polyphonic Web Audio synth (`Warm EP`, `Choir Pad`, `Soft Bell`, `Steer Only`), Octave shift, `Hold` sustain, and QWERTY `A–L` support.
   - Transport-locked MIDI recording: free-play noodling never pollutes `midi/<slug>_keyboard.mid`; MIDI notes record automatically locked to Bar 1 during audio capture or via the explicit `Rec MIDI` toggle.
   - Live `navigator.requestMIDIAccess()` connection for Numark/USB-C controllers with hot-plug detection and persisted 1-tap **MIDI Learn** (`Learn Mix`, `Learn Formant`, `Learn Rec`) tucked cleanly inside a collapsible Studio Hardware drawer, plus an honest compatibility notice on iOS Safari where WebKit blocks USB Web MIDI.
4. **Contract `v1.1.0` Multi-Stem DAW Packager & IndexedDB v2 Vault (`data-contract.js`):**
   - Backward-compatible with Phase 1 (`v1.0.0`) single-take sparks.
   - Exports a single uncompressed CRC-32 `.zip` bundle containing `session.phaser.json` (`v1.1.0`), `audio/<slug>_mixdown.wav`, aligned 16/24-bit PCM stems (`audio/<slug>_layer_1.wav` .. `_layer_4.wav`) plus parallel dry vocal safety stems (`*_dry.wav`), `midi/<slug>_chords.mid`, `midi/<slug>_keyboard.mid`, `midi/<slug>_melody.mid`, and `notes/<slug>_lyrics.txt`.
5. **Full Offline Field PWA (`manifest.webmanifest`, `sw.js`, PNG + SVG icons):**
   - Standalone Web App Manifest (`short_name: "Phaser"`), compliant `192x192` + `512x512` `any` PNG icons, safe-zone padded `512x512` `maskable` PNG icon, and `180x180` PNG `apple-touch-icon.png`.
   - Zero-dependency cache-first Service Worker (`phaser-field-v2.1.0`) precaching the full app shell, CSS, all 5 ES modules, `AudioWorklet`, and icons.
   - In-app `Install App` / `Install on iOS` trigger (handling `beforeinstallprompt` + iOS Safari bottom sheet, hidden automatically in standalone mode) and quiet offline field mode connectivity status.
