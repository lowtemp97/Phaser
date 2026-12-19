# Phaser — Complete Shareable Context & Source Bundle
Generated from the current workspace. Contains the architecture brief and all zero-dependency vanilla source files.

---

## File: `PHASER_GEMINI_BRIEF.md`

```markdown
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

```

## File: `metadata.json`

```json
{
  "name": "Phaser",
  "description": "A lightweight, human-first mobile audio capture and pre-DAW sketchpad with real-time YIN pitch tracking, 4-voice Messina vocal harmonizer, Lumen Canvas visualizer, IndexedDB storage, and lossless DAW package export.",
  "requestFramePermissions": ["microphone"],
  "majorCapabilities": []
}

```

## File: `index.html`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="theme-color" content="#0e0f12" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Phaser" />
    <title>Phaser — Mobile Audio Capture & Pre-DAW Sketchpad</title>
    <meta
      name="description"
      content="A lightweight, human-first offline mobile capture and 4-layer pre-DAW sketchpad with pitch-shifted Messina vocal harmonization, Numark Web MIDI control, Lumen visualizer, and lossless DAW export."
    />
    <meta property="og:title" content="Phaser — Mobile Audio Capture & Pre-DAW Sketchpad" />
    <meta
      property="og:description"
      content="Catch musical sparks on the go with 4-layer overdubs, pitch-shifted Messina harmony, Web MIDI support, and lossless DAW pack export."
    />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="icon" type="image/svg+xml" href="/icon.svg" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,600;12..96,700&family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="/css/styles.css" />
  </head>
  <body>
    <div class="app-shell">
      <!-- Top Bar: strict 3-zone contract -->
      <header class="top-bar" role="banner">
        <a href="#capture-stage" class="brand-wordmark" id="brandHomeLink">Phaser</a>

        <nav class="top-nav" aria-label="Primary studio sections">
          <a href="#capture-stage" class="top-nav-link is-active" data-view="capture">Capture</a>
          <a href="#chords-panel" class="top-nav-link" data-view="chords">Chords</a>
          <a href="#lyrics-panel" class="top-nav-link" data-view="lyrics">Lyrics</a>
          <a href="#takes-panel" class="top-nav-link" data-view="takes">Sparks</a>
          <a href="#contract-panel" class="top-nav-link" data-view="contract">Contract</a>
        </nav>

        <div class="top-bar-action">
          <button type="button" class="btn-primary btn-compact" id="topExportBtn">
            Export DAW Pack
          </button>
        </div>
      </header>

      <!-- Main Responsive Studio Workbench -->
      <main class="studio-main" id="capture-stage">
        <!-- Left Primary Column: Lumen Canvas + Transport + 4-Layer Overdubs + Messina & MIDI -->
        <section class="stage-column" aria-label="Audio Capture and Visualizer Stage">
          <!-- Session Title, Key Context & Field PWA Install Trigger -->
          <div class="spark-header">
            <div class="spark-title-group">
              <label for="sparkTitleInput" class="sr-only">Spark title</label>
              <input
                type="text"
                id="sparkTitleInput"
                class="spark-title-input"
                value="Late Train Vocal Sketch"
                maxlength="80"
                autocomplete="off"
                spellcheck="false"
                aria-label="Current spark title"
              />
              <div class="spark-meta-line" id="sparkMetaLine">
                <span id="metaKeyDisplay">C Major</span>
                <span aria-hidden="true">·</span>
                <span id="metaBpmDisplay" class="mono-num">92 BPM</span>
                <span aria-hidden="true">·</span>
                <span id="metaFormatDisplay" class="mono-num">48 kHz / 24-bit WAV</span>
                <span aria-hidden="true" id="offlineSep" class="is-hidden">·</span>
                <span id="offlineStatusText" class="offline-note is-hidden">Offline Field Mode</span>
              </div>
            </div>

            <div class="spark-header-actions">
              <button
                type="button"
                class="btn-secondary btn-compact is-hidden"
                id="pwaInstallBtn"
                title="Install Phaser to your home screen for offline field capture"
              >
                Install App
              </button>
              <button
                type="button"
                class="btn-secondary btn-compact"
                id="newSparkBtn"
                title="Start a fresh musical spark"
              >
                New Spark
              </button>
            </div>
          </div>

          <!-- Lumen 60fps Canvas 2D Visualizer Stage -->
          <div class="lumen-stage" id="lumenStage">
            <canvas
              id="lumenCanvas"
              class="lumen-canvas"
              aria-label="Lumen real-time audio waveform, YIN pitch contour, and harmonizer spectrum"
            ></canvas>

            <div class="lumen-hud-top" aria-live="polite">
              <div class="pitch-readout">
                <span class="pitch-note mono-num" id="yinNoteDisplay">--</span>
                <span class="pitch-detail mono-num" id="yinDetailDisplay">0.0 Hz · 0¢</span>
              </div>
              <div class="harmony-readout">
                <span class="harmony-chord" id="activeChordDisplay">Cmaj7</span>
                <span class="harmony-voices mono-num" id="activeVoicesDisplay">C3 · E3 · G3 · B3</span>
              </div>
            </div>

            <div class="lumen-hud-bottom">
              <span class="timecode mono-num" id="recordTimecode">00:00.0</span>
              <span class="input-meter-text mono-num" id="inputLevelDb">-∞ dBFS</span>
            </div>

            <!-- Explicit iOS AudioContext Tap-to-Unlock Bar -->
            <div class="audio-unlock-bar" id="audioUnlockBar">
              <div class="unlock-copy">
                <span class="unlock-title">Audio Engine Locked</span>
                <span class="unlock-sub">Tap to unlock Web Audio &amp; pitch-shifted Messina Worklet.</span>
              </div>
              <button type="button" class="btn-accent btn-compact" id="unlockAudioBtn">
                Unlock Audio
              </button>
            </div>
          </div>

          <!-- Primary Ergonomic Transport Deck -->
          <div class="transport-deck" role="region" aria-label="Capture Transport Controls">
            <div class="transport-primary-row">
              <button
                type="button"
                class="record-trigger"
                id="recordBtn"
                aria-pressed="false"
                aria-label="Start recording armed layer"
              >
                <span class="record-icon" aria-hidden="true"></span>
                <span class="record-label" id="recordBtnLabel">Rec Layer 1</span>
              </button>

              <button
                type="button"
                class="transport-btn"
                id="playTakeBtn"
                disabled
                aria-label="Play all active layers"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5.14v14l11-7-11-7z" />
                </svg>
                <span id="playTakeLabel">Play Mix</span>
              </button>

              <button
                type="button"
                class="transport-btn"
                id="tapTempoBtn"
                aria-label="Tap tempo and capture rhythm"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                <span>Tap Beat</span>
              </button>

              <button
                type="button"
                class="transport-btn"
                id="monitorToggleBtn"
                aria-pressed="false"
                aria-label="Toggle live input monitoring"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                  <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
                </svg>
                <span id="monitorBtnLabel">Monitor Off</span>
              </button>
            </div>

            <!-- Hardware Input & Lossless Format Strip -->
            <div class="capture-config-grid">
              <div class="config-field">
                <label for="audioInputSelect" class="field-label">Input Source</label>
                <select id="audioInputSelect" class="studio-select" aria-label="Audio input device">
                  <option value="default">Default Microphone (Raw)</option>
                  <option value="seed-voice">Internal Vocal Reference (No Mic)</option>
                </select>
              </div>

              <div class="config-field">
                <label for="bitDepthSelect" class="field-label">Lossless WAV</label>
                <select id="bitDepthSelect" class="studio-select" aria-label="WAV bit depth">
                  <option value="24">24-bit PCM WAV</option>
                  <option value="16">16-bit PCM WAV</option>
                </select>
              </div>

              <div class="config-field">
                <label for="keySelect" class="field-label">Key &amp; Scale</label>
                <select id="keySelect" class="studio-select" aria-label="Musical key">
                  <option value="C Major">C Major</option>
                  <option value="A Minor">A Minor</option>
                  <option value="F Major">F Major</option>
                  <option value="D Minor">D Minor</option>
                  <option value="G Major">G Major</option>
                  <option value="E Minor">E Minor</option>
                  <option value="Eb Major">E♭ Major</option>
                  <option value="Bb Major">B♭ Major</option>
                </select>
              </div>

              <div class="config-field">
                <label for="bpmInput" class="field-label">Tempo (BPM)</label>
                <input
                  type="number"
                  id="bpmInput"
                  class="studio-input mono-num"
                  value="92"
                  min="40"
                  max="220"
                  step="1"
                  aria-label="Tempo in beats per minute"
                />
              </div>
            </div>

            <div class="raw-flags-line" id="captureStatusLine">
              <span>Raw capture: echo cancellation off · noise suppression off · AGC off</span>
              <span aria-hidden="true">·</span>
              <span id="mimeSupportLabel" class="mono-num">Container ready</span>
            </div>
          </div>

          <!-- 4-Layer Synchronized Overdub Deck -->
          <section class="dsp-panel" aria-label="4-Layer Overdub Deck">
            <div class="panel-header-row">
              <div>
                <h2 class="section-heading">4-Layer Overdub Deck</h2>
                <p class="section-sub">
                  Arm any slot to record synchronized lossless stems. All layers export aligned inside your DAW pack.
                </p>
              </div>
              <div class="overdub-header-controls">
                <button
                  type="button"
                  class="btn-secondary btn-compact"
                  id="countInToggleBtn"
                  aria-pressed="false"
                  title="Play a 4-beat metronome click before recording"
                >
                  Count-In Off
                </button>
              </div>
            </div>

            <div class="layers-deck" id="layersDeck" role="list" aria-label="4 audio overdub layers">
              <!-- Populated dynamically by app.js -->
            </div>

            <details class="studio-disclosure" id="overdubSettingsDisclosure">
              <summary class="studio-disclosure-summary">
                <span>Overdub Calibration &amp; Memory</span>
                <span class="mono-num disclosure-meta" id="memoryBudgetText">0.0 MB RAM</span>
              </summary>
              <div class="studio-disclosure-body">
                <div class="overdub-calibration-row">
                  <div class="slider-label-row">
                    <label for="overdubOffsetSlider" class="field-label">Overdub Latency Trim</label>
                    <span class="mono-num slider-val" id="overdubOffsetVal">35 ms</span>
                  </div>
                  <input
                    type="range"
                    id="overdubOffsetSlider"
                    min="0"
                    max="150"
                    step="5"
                    value="35"
                    class="studio-slider"
                    aria-label="Overdub latency offset compensation in milliseconds"
                  />
                </div>
                <p class="disclosure-note" id="overdubHardwareTip">
                  Use wired headphones for low-latency overdubs — Bluetooth headsets switch to 16 kHz call mode during duplex mic capture.
                </p>
              </div>
            </details>
          </section>

          <!-- Pitch-Shifted Messina 4-Voice Vocal Harmonizer & Numark Web MIDI Panel -->
          <section class="dsp-panel" aria-label="Messina Pitch-Shifted Harmonizer and Web MIDI">
            <div class="panel-header-row">
              <div>
                <h2 class="section-heading">Messina Pitch-Shifted Harmonizer</h2>
                <p class="section-sub">
                  Pitch-synchronous 4-voice shifter with sibilant bypass &amp; parallel dry safety stem.
                </p>
              </div>
              <div class="segmented-control" role="group" aria-label="Harmonizer state">
                <button type="button" class="seg-btn is-active" id="harmOnBtn" data-harm="on">
                  Active
                </button>
                <button type="button" class="seg-btn" id="harmOffBtn" data-harm="off">
                  Bypass
                </button>
              </div>
            </div>

            <div class="dsp-sliders-grid dsp-sliders-4">
              <div class="slider-control">
                <div class="slider-label-row">
                  <label for="harmMixSlider" class="field-label">Harmony Mix</label>
                  <span class="mono-num slider-val" id="harmMixVal">52%</span>
                </div>
                <input type="range" id="harmMixSlider" min="0" max="100" value="52" class="studio-slider" />
              </div>

              <div class="slider-control">
                <div class="slider-label-row">
                  <label for="formantSlider" class="field-label">Formant Focus</label>
                  <span class="mono-num slider-val" id="formantVal">1.15 kHz</span>
                </div>
                <input type="range" id="formantSlider" min="450" max="2400" value="1150" step="10" class="studio-slider" />
              </div>

              <div class="slider-control">
                <div class="slider-label-row">
                  <label for="spreadSlider" class="field-label">Voice Spread</label>
                  <span class="mono-num slider-val" id="spreadVal">65%</span>
                </div>
                <input type="range" id="spreadSlider" min="0" max="100" value="65" class="studio-slider" />
              </div>

              <div class="slider-control">
                <div class="slider-label-row">
                  <label for="warbleSlider" class="field-label">Tape Warble</label>
                  <span class="mono-num slider-val" id="warbleVal">16%</span>
                </div>
                <input type="range" id="warbleSlider" min="0" max="100" value="16" class="studio-slider" />
              </div>
            </div>

            <!-- Collapsible Studio Hardware Drawer: Numark Web MIDI & Procedural Seed Reference -->
            <details class="studio-disclosure" id="studioHardwareDisclosure">
              <summary class="studio-disclosure-summary">
                <span>Hardware MIDI (Numark) &amp; Seed Reference</span>
                <span class="mono-num disclosure-meta" id="hardwareSummaryMeta">Optional</span>
              </summary>
              <div class="studio-disclosure-body">
                <div class="midi-hardware-bar">
                  <div class="midi-meta">
                    <span class="seed-title">Hardware MIDI (Numark &amp; USB-C Controllers)</span>
                    <span class="seed-provenance mono-num" id="midiStatusText">
                      Not connected · Plug in Numark or USB MIDI to play live chords &amp; knobs
                    </span>
                  </div>
                  <div class="midi-actions">
                    <button type="button" class="btn-secondary btn-compact" id="connectMidiBtn">
                      Connect MIDI
                    </button>
                    <button type="button" class="btn-secondary btn-compact" id="midiLearnMixBtn" aria-pressed="false">
                      Learn Mix
                    </button>
                    <button type="button" class="btn-secondary btn-compact" id="midiLearnFormantBtn" aria-pressed="false">
                      Learn Formant
                    </button>
                    <button type="button" class="btn-secondary btn-compact" id="midiLearnRecBtn" aria-pressed="false">
                      Learn Rec
                    </button>
                  </div>
                </div>

                <div class="seed-bar">
                  <div class="seed-meta">
                    <span class="seed-title">Optional Procedural Seed Tone</span>
                    <span class="seed-provenance">CC0-1.0 · Original Web Audio DSP · Never overwrites human takes</span>
                  </div>
                  <div class="seed-actions">
                    <select id="seedModeSelect" class="studio-select studio-select-compact" aria-label="Reference tone mode">
                      <option value="pure">Pure Sine Reference</option>
                      <option value="warble">Warm Tape Warble</option>
                      <option value="choir-hum">Vocal Hum Test Signal</option>
                    </select>
                    <button type="button" class="btn-secondary btn-compact" id="auditionSeedBtn" aria-pressed="false">
                      Audition
                    </button>
                  </div>
                </div>
              </div>
            </details>
          </section>
        </section>

        <!-- Right Studio Column: Chords, Lyrics, Sparks Library, Contract v1.1.0 -->
        <aside class="workspace-column" aria-label="Musical Intent and Export Workspace">
          <div class="workspace-tabs" role="tablist" aria-label="Workspace panels">
            <button
              type="button"
              role="tab"
              class="ws-tab is-active"
              id="tabChords"
              aria-selected="true"
              aria-controls="chords-panel"
              data-panel="chords"
            >
              MIDI &amp; Chords
            </button>
            <button
              type="button"
              role="tab"
              class="ws-tab"
              id="tabLyrics"
              aria-selected="false"
              aria-controls="lyrics-panel"
              data-panel="lyrics"
            >
              Lyrics
            </button>
            <button
              type="button"
              role="tab"
              class="ws-tab"
              id="tabTakes"
              aria-selected="false"
              aria-controls="takes-panel"
              data-panel="takes"
            >
              Sparks (<span id="sparkCountBadge" class="mono-num">0</span>)
            </button>
            <button
              type="button"
              role="tab"
              class="ws-tab"
              id="tabContract"
              aria-selected="false"
              aria-controls="contract-panel"
              data-panel="contract"
            >
              Contract
            </button>
          </div>

          <!-- Panel 1: Chord Progression & Rhythm Tap -->
          <section class="ws-panel is-active" id="chords-panel" role="tabpanel" aria-labelledby="tabChords">
            <div class="panel-header-row">
              <div>
                <h2 class="section-heading">Chord Pads &amp; Progression</h2>
                <p class="section-sub">
                  Tap pads or play keys on your Numark/USB MIDI controller to steer Messina harmonies.
                </p>
              </div>
              <button type="button" class="btn-text" id="playProgressionBtn">
                Play Chords
              </button>
            </div>

            <div class="chord-pad-grid" id="chordPadGrid" role="group" aria-label="Diatonic chord pads"></div>

            <div class="progression-section">
              <div class="progression-header">
                <span class="field-label">Active Progression</span>
                <div class="progression-actions">
                  <button type="button" class="btn-text" id="clearProgressionBtn">Clear</button>
                </div>
              </div>
              <div class="progression-strip" id="progressionStrip" aria-label="Chord progression sequence"></div>
            </div>

            <!-- Built-In Playable MIDI Keyboard (1-Octave Mobile / 2-Octave Desktop) -->
            <div class="midi-kb-section">
              <div class="midi-kb-header">
                <div>
                  <span class="field-label">Built-In MIDI Keyboard</span>
                  <span class="midi-kb-range mono-num" id="midiKbRangeLabel">C3–B4</span>
                </div>
                <div class="midi-kb-controls">
                  <button type="button" class="kb-ctrl-btn mono-num" id="midiOctDownBtn" aria-label="Octave down">
                    −Oct
                  </button>
                  <button type="button" class="kb-ctrl-btn mono-num" id="midiOctUpBtn" aria-label="Octave up">
                    +Oct
                  </button>
                  <button
                    type="button"
                    class="kb-ctrl-btn"
                    id="midiHoldBtn"
                    aria-pressed="false"
                    title="Hold played notes hands-free for Messina harmonization"
                  >
                    Hold
                  </button>
                  <button
                    type="button"
                    class="kb-ctrl-btn kb-rec-btn"
                    id="midiRecToggleBtn"
                    aria-pressed="false"
                    title="Record standalone MIDI notes locked to Bar 1 (auto-records during audio capture)"
                  >
                    Rec MIDI
                  </button>
                  <select id="midiSynthSelect" class="studio-select studio-select-compact" aria-label="Built-in MIDI synth timbre">
                    <option value="warm-ep">Warm EP</option>
                    <option value="choir-pad">Choir Pad</option>
                    <option value="soft-bell">Soft Bell</option>
                    <option value="steer-only">Silent (Steer Only)</option>
                  </select>
                </div>
              </div>

              <div
                class="midi-keyboard"
                id="midiKeyboard"
                role="group"
                aria-label="Playable built-in MIDI keyboard"
              ></div>

              <div class="midi-kb-footer">
                <span class="rhythm-caption mono-num" id="midiKbSummary">
                  Free play · Press Rec or Rec MIDI to capture · 0 notes
                </span>
                <button type="button" class="btn-text" id="clearMidiNotesBtn">Clear MIDI</button>
              </div>
            </div>

            <div class="rhythm-section">
              <div class="progression-header">
                <span class="field-label">Tapped Rhythm Onsets</span>
                <button type="button" class="btn-text" id="clearRhythmBtn">Reset Taps</button>
              </div>
              <div class="rhythm-grid" id="rhythmGrid" aria-label="16-step captured rhythm grid"></div>
              <p class="rhythm-caption mono-num" id="rhythmSummary">
                0 taps captured · Tap "Tap Beat" or press Space to record rhythm and tempo
              </p>
            </div>
          </section>

          <!-- Panel 2: Human Lyrics & Arrangement Notes -->
          <section class="ws-panel" id="lyrics-panel" role="tabpanel" aria-labelledby="tabLyrics">
            <div class="panel-header-row">
              <div>
                <h2 class="section-heading">Lyrics &amp; Human Notes</h2>
                <p class="section-sub">
                  Plain-text lyrics and arrangement cues exported directly into your DAW bundle.
                </p>
              </div>
              <button type="button" class="btn-text" id="insertMarkerBtn">
                + Timestamp
              </button>
            </div>

            <div class="section-shortcuts" role="group" aria-label="Insert song section markers">
              <button type="button" class="shortcut-btn" data-marker="[Verse]">Verse</button>
              <button type="button" class="shortcut-btn" data-marker="[Chorus]">Chorus</button>
              <button type="button" class="shortcut-btn" data-marker="[Bridge]">Bridge</button>
              <button type="button" class="shortcut-btn" data-marker="[Harmony Cue]">Harmony Cue</button>
            </div>

            <label for="lyricsTextarea" class="sr-only">Lyrics and arrangement notes</label>
            <textarea
              id="lyricsTextarea"
              class="lyrics-editor"
              placeholder="Write vocal phrases, chord transitions, or production notes before the spark fades..."
            >[Verse]
Half-light on the platform glass
Holding one note till the freight rolls past

[Harmony Cue]
Drop into Cmaj7 -> Am7 Messina swell on Layer 2 double</textarea>

            <div class="lyrics-footer">
              <span class="mono-num" id="lyricsWordCount">27 words</span>
              <span id="autoSaveStatus">Stored locally in IndexedDB</span>
            </div>
          </section>

          <!-- Panel 3: Saved Sparks (IndexedDB v2) -->
          <section class="ws-panel" id="takes-panel" role="tabpanel" aria-labelledby="tabTakes">
            <div class="panel-header-row">
              <div>
                <h2 class="section-heading">Saved Sparks</h2>
                <p class="section-sub">
                  Offline-first IndexedDB vault storing all 4 lossless layers per spark.
                </p>
              </div>
              <button type="button" class="btn-secondary btn-compact" id="saveCurrentSparkBtn">
                Save Spark
              </button>
            </div>

            <div class="takes-list" id="takesList" aria-live="polite"></div>
          </section>

          <!-- Panel 4: Data & Export Contract Inspector (v1.1.0) -->
          <section class="ws-panel" id="contract-panel" role="tabpanel" aria-labelledby="tabContract">
            <div class="panel-header-row">
              <div>
                <h2 class="section-heading">Data &amp; Export Contract</h2>
                <p class="section-sub">
                  Validated multi-stem lossless handoff schema (<span class="mono-num">v1.1.0</span>).
                </p>
              </div>
              <button type="button" class="btn-text" id="copyContractBtn">
                Copy JSON
              </button>
            </div>

            <div class="contract-validation-row" id="contractValidationRow">
              <span class="validation-state" id="contractValidLabel">Schema Valid</span>
              <span aria-hidden="true">·</span>
              <span class="mono-num" id="contractPackageSummary">4 files in DAW bundle</span>
            </div>

            <div class="export-actions-grid">
              <button type="button" class="btn-accent" id="exportZipBtn">
                Export Multi-Stem DAW Pack (.zip)
              </button>
              <button type="button" class="btn-secondary" id="exportWavBtn">
                Mixdown WAV
              </button>
              <button type="button" class="btn-secondary" id="exportMidiBtn">
                Chords &amp; Melody MIDI
              </button>
              <button type="button" class="btn-secondary" id="exportJsonBtn">
                Contract JSON
              </button>
            </div>

            <div class="manifest-preview-wrap">
              <div class="manifest-preview-header">
                <span class="field-label">session.phaser.json</span>
                <span class="mono-num" id="manifestByteSize">0 B</span>
              </div>
              <pre class="manifest-code mono-num" id="contractJsonPreview" tabindex="0"></pre>
            </div>
          </section>
        </aside>
      </main>

      <!-- Mobile Ergonomic Bottom Navigation Bar -->
      <nav class="mobile-bottom-nav" aria-label="Mobile navigation">
        <button type="button" class="mob-nav-btn is-active" data-mobile-view="capture">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="23" />
          </svg>
          <span>Capture</span>
        </button>
        <button type="button" class="mob-nav-btn" data-mobile-view="chords">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <line x1="9" y1="4" x2="9" y2="20" />
            <line x1="15" y1="4" x2="15" y2="20" />
          </svg>
          <span>Chords</span>
        </button>
        <button type="button" class="mob-nav-btn" data-mobile-view="lyrics">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="8" y1="13" x2="16" y2="13" />
            <line x1="8" y1="17" x2="13" y2="17" />
          </svg>
          <span>Lyrics</span>
        </button>
        <button type="button" class="mob-nav-btn" data-mobile-view="takes">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
            <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
          </svg>
          <span>Sparks</span>
        </button>
        <button type="button" class="mob-nav-btn" data-mobile-view="contract">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>Export</span>
        </button>
      </nav>

      <!-- iOS Safari Guided Install Sheet (only shown when user taps Install on iOS Safari) -->
      <div class="sheet-backdrop is-hidden" id="iosInstallSheet" role="dialog" aria-modal="true" aria-labelledby="iosSheetTitle">
        <div class="bottom-sheet">
          <div class="sheet-handle" aria-hidden="true"></div>
          <h2 class="section-heading" id="iosSheetTitle">Install Phaser on iPhone or iPad</h2>
          <p class="section-sub">
            Add Phaser to your Home Screen for full-screen standalone launch and offline field recording.
          </p>
          <ol class="ios-steps">
            <li>Tap the <strong>Share</strong> icon in the Safari toolbar.</li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong> in the top-right corner.</li>
          </ol>
          <button type="button" class="btn-primary sheet-close-btn" id="closeIosSheetBtn">
            Got It
          </button>
        </div>
      </div>

      <!-- Subtle Toast Feedback Banner -->
      <div class="toast-region" id="toastRegion" role="status" aria-live="polite"></div>
    </div>

    <script type="module" src="/js/app.js"></script>
  </body>
</html>

```

## File: `public/css/styles.css`

```css
/* Phaser — Zero-Dependency Vanilla Studio Design System */

:root {
  --bg-canvas: #0e0f12;
  --bg-surface: #15171c;
  --bg-surface-elevated: #1c1f26;
  --bg-input: #111318;
  --border-hairline: rgba(255, 255, 255, 0.085);
  --border-strong: rgba(255, 255, 255, 0.16);

  --ink-primary: #f2f1ec;
  --ink-secondary: #b5b7af;
  --ink-muted: #8a8d85;

  --accent-record: #e85d3f;
  --accent-record-hover: #f16e51;
  --accent-record-soft: rgba(232, 93, 63, 0.16);

  --accent-lumen: #e5b567;
  --accent-lumen-soft: rgba(229, 181, 103, 0.15);

  --semantic-ok: #78c295;
  --semantic-warn: #e5b567;
  --semantic-err: #eb6f63;

  --font-display: 'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-mono: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace;

  --radius-outer: 16px;
  --radius-inner: 10px;
  --radius-sm: 8px;

  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --header-h: 54px;
  --mobile-nav-h: 58px;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

html {
  background-color: var(--bg-canvas);
  color: var(--ink-primary);
  font-family: var(--font-sans);
  font-size: 15px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}

body {
  margin: 0;
  min-height: 100dvh;
  background-color: var(--bg-canvas);
  color: var(--ink-primary);
  letter-spacing: 0.01em;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.mono-num {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

/* Focus Accessibility */
:focus-visible {
  outline: 2px solid var(--accent-lumen);
  outline-offset: 2px;
}

/* App Shell */
.app-shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
}

/* Top Bar — Strict 3-Zone Contract */
.top-bar {
  position: sticky;
  top: 0;
  z-index: 30;
  height: var(--header-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2rem;
  padding: 0 clamp(1rem, 2.5vw, 2rem);
  background: rgba(14, 15, 18, 0.9);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border-hairline);
}

.brand-wordmark {
  font-family: var(--font-display);
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--ink-primary);
  text-decoration: none;
  white-space: nowrap;
  flex-shrink: 0;
}

.top-nav {
  display: none;
  align-items: center;
  gap: 1.75rem;
}

.top-nav-link {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--ink-secondary);
  text-decoration: none;
  white-space: nowrap;
  flex-shrink: 0;
  padding: 0.35rem 0;
  border-bottom: 1.5px solid transparent;
  transition: color 150ms var(--ease-out), border-color 150ms var(--ease-out);
}

.top-nav-link:hover {
  color: var(--ink-primary);
}

.top-nav-link.is-active {
  color: var(--ink-primary);
  border-bottom-color: var(--accent-lumen);
}

.top-bar-action {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

/* Buttons */
button {
  font-family: inherit;
  cursor: pointer;
}

button:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.btn-primary,
.btn-accent,
.btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0.625rem 1.25rem;
  border-radius: var(--radius-inner);
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  border: 1px solid transparent;
  transition: transform 140ms var(--ease-out), background-color 150ms var(--ease-out),
    border-color 150ms var(--ease-out), color 150ms var(--ease-out);
}

.btn-compact {
  min-height: 38px;
  padding: 0.5rem 1rem;
  font-size: 0.82rem;
}

.btn-primary {
  background-color: var(--ink-primary);
  color: var(--bg-canvas);
}

.btn-primary:hover:not(:disabled) {
  background-color: #ffffff;
}

.btn-accent {
  background-color: var(--accent-record);
  color: #ffffff;
}

.btn-accent:hover:not(:disabled) {
  background-color: var(--accent-record-hover);
}

.btn-secondary {
  background-color: var(--bg-surface-elevated);
  color: var(--ink-primary);
  border-color: var(--border-hairline);
}

.btn-secondary:hover:not(:disabled) {
  border-color: var(--border-strong);
  background-color: #242831;
}

.btn-secondary[aria-pressed='true'] {
  border-color: var(--accent-lumen);
  color: var(--accent-lumen);
  background-color: var(--accent-lumen-soft);
}

.btn-primary:active:not(:disabled),
.btn-accent:active:not(:disabled),
.btn-secondary:active:not(:disabled) {
  transform: scale(0.98);
}

.btn-text {
  background: transparent;
  border: none;
  color: var(--accent-lumen);
  font-size: 0.82rem;
  font-weight: 600;
  min-height: 36px;
  padding: 0.25rem 0.5rem;
  border-radius: var(--radius-sm);
  white-space: nowrap;
  flex-shrink: 0;
  transition: color 140ms var(--ease-out), background-color 140ms var(--ease-out);
}

.btn-text:hover:not(:disabled) {
  background-color: var(--accent-lumen-soft);
}

/* Main Workbench Layout */
.studio-main {
  flex: 1;
  width: 100%;
  max-width: 1360px;
  margin: 0 auto;
  padding: 1.25rem clamp(1rem, 2.5vw, 2rem) calc(var(--mobile-nav-h) + 1.5rem);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}

/* Stage Column */
.stage-column {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  min-width: 0;
}

/* Spark Title & Metadata */
.spark-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.spark-title-group {
  flex: 1;
  min-width: 0;
}

.spark-title-input {
  width: 100%;
  background: transparent;
  border: none;
  border-bottom: 1px solid transparent;
  padding: 0.1rem 0 0.2rem;
  font-family: var(--font-display);
  font-size: clamp(1.35rem, 2.4vw, 1.85rem);
  font-weight: 600;
  color: var(--ink-primary);
  letter-spacing: -0.02em;
  transition: border-color 150ms var(--ease-out);
}

.spark-title-input:hover {
  border-bottom-color: var(--border-hairline);
}

.spark-title-input:focus {
  outline: none;
  border-bottom-color: var(--accent-lumen);
}

.spark-meta-line {
  margin-top: 0.25rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  color: var(--ink-muted);
}

/* Lumen Canvas 2D Visualizer Stage */
.lumen-stage {
  position: relative;
  width: 100%;
  height: clamp(230px, 34vh, 330px);
  border-radius: var(--radius-outer);
  background: radial-gradient(circle at 50% 45%, #191c23 0%, #101216 78%);
  border: 1px solid var(--border-hairline);
  overflow: hidden;
}

.lumen-stage.is-recording {
  border-color: rgba(232, 93, 63, 0.55);
}

.lumen-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.lumen-hud-top {
  position: absolute;
  top: 0.85rem;
  left: 1rem;
  right: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  pointer-events: none;
}

.pitch-readout,
.harmony-readout {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.harmony-readout {
  text-align: right;
}

.pitch-note {
  font-size: 1.45rem;
  font-weight: 600;
  line-height: 1.1;
  color: var(--ink-primary);
}

.pitch-detail,
.harmony-voices {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.harmony-chord {
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--accent-lumen);
}

.lumen-hud-bottom {
  position: absolute;
  bottom: 0.75rem;
  left: 1rem;
  right: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  pointer-events: none;
}

.timecode {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--ink-primary);
}

.input-meter-text {
  font-size: 0.76rem;
  color: var(--ink-muted);
}

/* iOS AudioContext Unlock Bar */
.audio-unlock-bar {
  position: absolute;
  left: 0.75rem;
  right: 0.75rem;
  bottom: 0.75rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 0.75rem 0.9rem;
  border-radius: var(--radius-inner);
  background: rgba(18, 20, 26, 0.94);
  border: 1px solid var(--border-strong);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  transition: opacity 180ms var(--ease-out), transform 180ms var(--ease-out);
}

.audio-unlock-bar.is-hidden {
  opacity: 0;
  pointer-events: none;
  transform: translateY(8px);
}

.unlock-copy {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  min-width: 0;
}

.unlock-title {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--ink-primary);
}

.unlock-sub {
  font-size: 0.75rem;
  color: var(--ink-secondary);
}

/* Transport Deck */
.transport-deck,
.dsp-panel {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-outer);
  padding: 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.transport-primary-row {
  display: grid;
  grid-template-columns: 1.35fr 1fr 1fr 1fr;
  gap: 0.65rem;
}

.record-trigger {
  min-height: 52px;
  padding: 0.6rem 1rem;
  border-radius: var(--radius-inner);
  border: 1px solid rgba(232, 93, 63, 0.45);
  background-color: var(--accent-record);
  color: #ffffff;
  font-size: 0.9rem;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  white-space: nowrap;
  transition: transform 140ms var(--ease-out), background-color 150ms var(--ease-out);
}

.record-trigger:hover {
  background-color: var(--accent-record-hover);
}

.record-trigger:active {
  transform: scale(0.98);
}

.record-icon {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background-color: #ffffff;
  flex-shrink: 0;
  transition: border-radius 160ms var(--ease-out), transform 160ms var(--ease-out);
}

.record-trigger[aria-pressed='true'] {
  background-color: #c23f24;
  border-color: #ff8e75;
}

.record-trigger[aria-pressed='true'] .record-icon {
  border-radius: 2px;
  transform: scale(0.92);
}

.transport-btn {
  min-height: 52px;
  padding: 0.55rem 0.75rem;
  border-radius: var(--radius-inner);
  border: 1px solid var(--border-hairline);
  background-color: var(--bg-surface-elevated);
  color: var(--ink-primary);
  font-size: 0.82rem;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  white-space: nowrap;
  transition: transform 130ms var(--ease-out), background-color 150ms var(--ease-out),
    border-color 150ms var(--ease-out), color 150ms var(--ease-out);
}

.transport-btn:hover:not(:disabled) {
  border-color: var(--border-strong);
  background-color: #242831;
}

.transport-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.transport-btn[aria-pressed='true'],
.transport-btn.is-flash {
  border-color: var(--accent-lumen);
  color: var(--accent-lumen);
  background-color: var(--accent-lumen-soft);
}

/* Capture Configuration Strip */
.capture-config-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.config-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
}

.field-label {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.studio-select,
.studio-input {
  width: 100%;
  min-height: 44px;
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hairline);
  background-color: var(--bg-input);
  color: var(--ink-primary);
  font-family: inherit;
  font-size: 0.85rem;
  transition: border-color 150ms var(--ease-out);
}

.studio-select-compact {
  min-height: 38px;
  padding: 0.4rem 0.65rem;
  font-size: 0.8rem;
  width: auto;
}

.studio-select:hover,
.studio-input:hover {
  border-color: var(--border-strong);
}

.raw-flags-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--border-hairline);
  font-size: 0.76rem;
  color: var(--ink-muted);
}

/* DSP Panel */
.panel-header-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.section-heading {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--ink-primary);
  letter-spacing: -0.01em;
}

.section-sub {
  margin: 0.2rem 0 0;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.segmented-control {
  display: inline-flex;
  padding: 3px;
  border-radius: var(--radius-inner);
  background-color: var(--bg-input);
  border: 1px solid var(--border-hairline);
  flex-shrink: 0;
}

.seg-btn {
  min-height: 34px;
  padding: 0.3rem 0.75rem;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--ink-muted);
  font-size: 0.78rem;
  font-weight: 600;
  white-space: nowrap;
  transition: background-color 140ms var(--ease-out), color 140ms var(--ease-out);
}

.seg-btn.is-active {
  background-color: var(--bg-surface-elevated);
  color: var(--accent-lumen);
}

.dsp-sliders-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
}

.slider-control {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.slider-label-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.5rem;
}

.slider-val {
  font-size: 0.78rem;
  color: var(--ink-primary);
}

.studio-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  border-radius: 3px;
  background: var(--bg-input);
  border: 1px solid var(--border-hairline);
  cursor: pointer;
}

.studio-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--accent-lumen);
  border: 2px solid var(--bg-surface);
  cursor: pointer;
}

.studio-slider::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--accent-lumen);
  border: 2px solid var(--bg-surface);
  cursor: pointer;
}

.seed-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--border-hairline);
}

.seed-meta {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}

.seed-title {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--ink-primary);
}

.seed-provenance {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.seed-actions {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

/* Right Workspace Column */
.workspace-column {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-outer);
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.workspace-tabs {
  display: flex;
  align-items: stretch;
  border-bottom: 1px solid var(--border-hairline);
  background-color: var(--bg-input);
  overflow-x: auto;
}

.ws-tab {
  flex: 1;
  min-height: 46px;
  padding: 0.65rem 0.75rem;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--ink-muted);
  font-size: 0.82rem;
  font-weight: 600;
  white-space: nowrap;
  transition: color 140ms var(--ease-out), border-color 140ms var(--ease-out);
}

.ws-tab:hover {
  color: var(--ink-primary);
}

.ws-tab.is-active {
  color: var(--ink-primary);
  border-bottom-color: var(--accent-lumen);
  background-color: var(--bg-surface);
}

.ws-panel {
  display: none;
  padding: 1.2rem;
  flex-direction: column;
  gap: 1.15rem;
}

.ws-panel.is-active {
  display: flex;
}

/* Chord Pads */
.chord-pad-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.6rem;
}

.chord-pad {
  min-height: 66px;
  padding: 0.65rem 0.75rem;
  border-radius: var(--radius-inner);
  border: 1px solid var(--border-hairline);
  background-color: var(--bg-surface-elevated);
  color: var(--ink-primary);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: space-between;
  text-align: left;
  transition: transform 120ms var(--ease-out), border-color 140ms var(--ease-out),
    background-color 140ms var(--ease-out);
}

.chord-pad:hover {
  border-color: var(--border-strong);
}

.chord-pad:active {
  transform: scale(0.97);
}

.chord-pad.is-selected {
  border-color: var(--accent-lumen);
  background-color: var(--accent-lumen-soft);
}

.chord-pad-roman {
  font-size: 0.72rem;
  color: var(--ink-muted);
}

.chord-pad-symbol {
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--ink-primary);
}

.chord-pad.is-selected .chord-pad-symbol {
  color: var(--accent-lumen);
}

/* Progression Strip */
.progression-section,
.rhythm-section {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--border-hairline);
}

.progression-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.progression-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  min-height: 44px;
  align-items: center;
}

.prog-step-btn {
  min-height: 40px;
  padding: 0.4rem 0.75rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hairline);
  background-color: var(--bg-input);
  color: var(--ink-primary);
  font-family: var(--font-mono);
  font-size: 0.82rem;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  transition: border-color 140ms var(--ease-out), background-color 140ms var(--ease-out);
}

.prog-step-btn.is-playing {
  border-color: var(--accent-lumen);
  color: var(--accent-lumen);
  background-color: var(--accent-lumen-soft);
}

.prog-step-remove {
  color: var(--ink-muted);
  font-size: 0.85rem;
  line-height: 1;
}

/* Rhythm 16-Step Grid */
.rhythm-grid {
  display: grid;
  grid-template-columns: repeat(16, minmax(0, 1fr));
  gap: 4px;
}

.rhythm-step {
  height: 28px;
  border-radius: 4px;
  border: 1px solid var(--border-hairline);
  background-color: var(--bg-input);
  padding: 0;
  transition: background-color 120ms var(--ease-out), border-color 120ms var(--ease-out);
}

.rhythm-step.is-downbeat {
  border-color: var(--border-strong);
}

.rhythm-step.is-hit {
  background-color: var(--accent-record);
  border-color: var(--accent-record);
}

.rhythm-caption {
  margin: 0;
  font-size: 0.76rem;
  color: var(--ink-muted);
}

/* Lyrics Panel */
.section-shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.shortcut-btn {
  min-height: 36px;
  padding: 0.35rem 0.7rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hairline);
  background-color: var(--bg-input);
  color: var(--ink-secondary);
  font-size: 0.78rem;
  font-weight: 500;
  white-space: nowrap;
  transition: color 140ms var(--ease-out), border-color 140ms var(--ease-out);
}

.shortcut-btn:hover {
  color: var(--ink-primary);
  border-color: var(--border-strong);
}

.lyrics-editor {
  width: 100%;
  min-height: 260px;
  resize: vertical;
  padding: 0.9rem;
  border-radius: var(--radius-inner);
  border: 1px solid var(--border-hairline);
  background-color: var(--bg-input);
  color: var(--ink-primary);
  font-family: var(--font-sans);
  font-size: 0.94rem;
  line-height: 1.65;
}

.lyrics-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.76rem;
  color: var(--ink-muted);
}

/* Saved Sparks List */
.takes-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.take-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 0.9rem 0;
  border-bottom: 1px solid var(--border-hairline);
}

.take-row:last-child {
  border-bottom: none;
}

.take-info {
  min-width: 0;
  flex: 1;
}

.take-title {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--ink-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.take-meta {
  margin-top: 0.2rem;
  font-size: 0.76rem;
  color: var(--ink-muted);
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.take-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}

.empty-state {
  padding: 2rem 0.5rem;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.86rem;
}

/* Contract & Export Panel */
.contract-validation-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  color: var(--ink-secondary);
}

.validation-state {
  font-weight: 600;
  color: var(--semantic-ok);
}

.validation-state.is-invalid {
  color: var(--semantic-err);
}

.export-actions-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6rem;
}

.export-actions-grid .btn-accent {
  grid-column: 1 / -1;
}

.manifest-preview-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--border-hairline);
}

.manifest-preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.manifest-code {
  margin: 0;
  padding: 0.9rem;
  max-height: 290px;
  overflow: auto;
  border-radius: var(--radius-inner);
  border: 1px solid var(--border-hairline);
  background-color: var(--bg-input);
  color: var(--ink-secondary);
  font-size: 0.74rem;
  line-height: 1.55;
  white-space: pre;
}

/* Mobile Bottom Nav */
.mobile-bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 40;
  height: var(--mobile-nav-h);
  padding-bottom: env(safe-area-inset-bottom, 0px);
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  background: rgba(14, 15, 18, 0.94);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-top: 1px solid var(--border-hairline);
}

.mob-nav-btn {
  min-height: 48px;
  border: none;
  background: transparent;
  color: var(--ink-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.2rem;
  font-size: 0.66rem;
  font-weight: 500;
  transition: color 140ms var(--ease-out);
}

.mob-nav-btn.is-active {
  color: var(--accent-lumen);
}

/* Toast Feedback */
.toast-region {
  position: fixed;
  bottom: calc(var(--mobile-nav-h) + 0.85rem);
  left: 50%;
  transform: translateX(-50%);
  z-index: 50;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  pointer-events: none;
  max-width: calc(100vw - 2rem);
}

.toast-item {
  padding: 0.65rem 1.05rem;
  border-radius: var(--radius-inner);
  background: #20232b;
  border: 1px solid var(--border-strong);
  color: var(--ink-primary);
  font-size: 0.82rem;
  font-weight: 500;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
  animation: toast-in 180ms var(--ease-out);
}

@keyframes toast-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Responsive Mobile View Switching (< 1024px) */
@media (max-width: 1023px) {
  .studio-main[data-mobile-view='capture'] .workspace-column {
    display: none;
  }

  .studio-main:not([data-mobile-view='capture']) .stage-column {
    display: none;
  }

  .workspace-tabs {
    display: none;
  }

  .transport-primary-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dsp-sliders-grid {
    grid-template-columns: 1fr;
  }
}

/* Desktop Studio Workbench (>= 1024px) */
@media (min-width: 1024px) {
  .top-nav {
    display: flex;
  }

  .mobile-bottom-nav {
    display: none;
  }

  .studio-main {
    padding-bottom: 2.5rem;
    grid-template-columns: minmax(0, 1.32fr) minmax(380px, 0.88fr);
    gap: 1.75rem;
  }

  .capture-config-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .toast-region {
    bottom: 1.5rem;
  }
}

/* Phase 2: Utility Visibility, Header Actions & Offline Field Mode */
.is-hidden {
  display: none !important;
}

.spark-header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.offline-note {
  color: var(--accent-lumen);
  font-weight: 500;
}

/* 4-Layer Overdub Deck */
.overdub-header-controls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.layers-deck {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--border-hairline);
  border-bottom: 1px solid var(--border-hairline);
}

.layer-row {
  display: grid;
  grid-template-columns: minmax(120px, 1.15fr) minmax(80px, 1fr) auto;
  align-items: center;
  gap: 0.75rem;
  padding: 0.7rem 0.5rem;
  border-bottom: 1px solid var(--border-hairline);
  transition: background-color 140ms var(--ease-out);
}

.layer-row:last-child {
  border-bottom: none;
}

.layer-row.is-armed {
  background-color: rgba(229, 181, 103, 0.08);
}

.layer-arm-btn {
  min-height: 44px;
  padding: 0.35rem 0.5rem;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-primary);
  text-align: left;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.12rem;
  min-width: 0;
  transition: border-color 140ms var(--ease-out), background-color 140ms var(--ease-out);
}

.layer-arm-btn:hover {
  background-color: var(--bg-surface-elevated);
}

.layer-row.is-armed .layer-arm-btn {
  border-color: rgba(229, 181, 103, 0.45);
}

.layer-title-line {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.84rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.layer-arm-tag {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--accent-lumen);
}

.layer-sub-line {
  font-size: 0.72rem;
  color: var(--ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.layer-wave {
  height: 30px;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 0 0.25rem;
}

.layer-wave-bar {
  flex: 1;
  min-height: 3px;
  border-radius: 2px;
  background-color: rgba(229, 181, 103, 0.55);
}

.layer-row.is-muted .layer-wave-bar {
  background-color: rgba(138, 141, 133, 0.25);
}

.layer-wave-empty {
  font-size: 0.72rem;
  color: var(--ink-muted);
}

.layer-controls {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
}

.layer-mini-btn {
  min-width: 44px;
  min-height: 44px;
  padding: 0 0.5rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hairline);
  background-color: var(--bg-input);
  color: var(--ink-secondary);
  font-family: var(--font-mono);
  font-size: 0.74rem;
  font-weight: 600;
  transition: border-color 140ms var(--ease-out), color 140ms var(--ease-out),
    background-color 140ms var(--ease-out);
}

.layer-mini-btn:hover:not(:disabled) {
  border-color: var(--border-strong);
  color: var(--ink-primary);
}

.layer-mini-btn.is-mute-on {
  border-color: var(--accent-record);
  color: var(--accent-record);
  background-color: var(--accent-record-soft);
}

.layer-mini-btn.is-solo-on {
  border-color: var(--accent-lumen);
  color: var(--accent-lumen);
  background-color: var(--accent-lumen-soft);
}

.layer-gain-slider {
  width: 68px;
}

.overdub-calibration-row {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

/* 4-slider Messina Grid + Hardware MIDI Strip */
.dsp-sliders-4 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.midi-hardware-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--border-hairline);
}

.midi-meta {
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
  min-width: 0;
}

.midi-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

/* iOS Safari Guided Install Bottom Sheet */
.sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(0, 0, 0, 0.62);
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 1rem;
}

.bottom-sheet {
  width: 100%;
  max-width: 420px;
  border-radius: 20px;
  background-color: var(--bg-surface);
  border: 1px solid var(--border-strong);
  padding: 1rem 1.35rem 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.sheet-handle {
  width: 40px;
  height: 4px;
  border-radius: 99px;
  background-color: var(--border-strong);
  margin: 0 auto 0.2rem;
}

.ios-steps {
  margin: 0;
  padding-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  font-size: 0.88rem;
  color: var(--ink-secondary);
}

.sheet-close-btn {
  width: 100%;
}

@media (max-width: 640px) {
  .layer-row {
    grid-template-columns: 1fr;
    gap: 0.5rem;
  }

  .layer-controls {
    justify-content: space-between;
  }

  .layer-gain-slider {
    flex: 1;
    width: auto;
  }

  .dsp-sliders-4 {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 1024px) {
  .dsp-sliders-4 {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

/* Built-In 2-Octave Playable MIDI Keyboard */
.midi-kb-section {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--border-hairline);
}

.midi-kb-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.midi-kb-range {
  margin-left: 0.45rem;
  font-size: 0.74rem;
  color: var(--accent-lumen);
}

.midi-kb-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
}

.kb-ctrl-btn {
  min-height: 36px;
  min-width: 44px;
  padding: 0.3rem 0.6rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-hairline);
  background-color: var(--bg-input);
  color: var(--ink-secondary);
  font-size: 0.74rem;
  font-weight: 600;
  white-space: nowrap;
  transition: border-color 140ms var(--ease-out), color 140ms var(--ease-out),
    background-color 140ms var(--ease-out);
}

.kb-ctrl-btn:hover {
  border-color: var(--border-strong);
  color: var(--ink-primary);
}

.kb-ctrl-btn[aria-pressed='true'] {
  border-color: var(--accent-lumen);
  color: var(--accent-lumen);
  background-color: var(--accent-lumen-soft);
}

.midi-keyboard {
  position: relative;
  display: flex;
  width: 100%;
  height: 118px;
  border-radius: var(--radius-inner);
  overflow: hidden;
  border: 1px solid var(--border-strong);
  background-color: #0b0c0f;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}

.midi-key-white {
  position: relative;
  flex: 1;
  height: 100%;
  border: none;
  border-right: 1px solid rgba(14, 15, 18, 0.35);
  background: linear-gradient(180deg, #eae8e0 0%, #f5f4ee 100%);
  color: #5b5e57;
  padding: 0 0 6px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  font-family: var(--font-mono);
  font-size: 0.64rem;
  font-weight: 600;
  transition: background-color 80ms var(--ease-out), transform 80ms var(--ease-out);
}

.midi-key-white:last-of-type {
  border-right: none;
}

.midi-key-white.is-active {
  background: linear-gradient(180deg, #e5b567 0%, #f1cc8c 100%);
  color: #141519;
}

.midi-key-black {
  position: absolute;
  top: 0;
  width: 5.2%;
  height: 62%;
  transform: translateX(-50%);
  z-index: 2;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-top: none;
  border-radius: 0 0 5px 5px;
  background: linear-gradient(180deg, #1f2229 0%, #111318 100%);
  color: transparent;
  padding: 0;
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.45);
  transition: background-color 80ms var(--ease-out);
}

.midi-key-black.is-active {
  background: linear-gradient(180deg, #e85d3f 0%, #c9462a 100%);
  border-color: rgba(255, 196, 180, 0.45);
}

.midi-keyboard.is-one-octave {
  height: 132px;
}

.midi-keyboard.is-one-octave .midi-key-black {
  width: 9.8%;
}

.kb-rec-btn[aria-pressed='true'] {
  border-color: var(--accent-record);
  color: #ffffff;
  background-color: var(--accent-record);
}

.midi-kb-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

/* Collapsible Studio Settings Disclosure */
.studio-disclosure {
  border-top: 1px solid var(--border-hairline);
  padding-top: 0.55rem;
}

.studio-disclosure-summary {
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: 44px;
  padding: 0.25rem 0;
  cursor: pointer;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--ink-secondary);
  user-select: none;
  transition: color 140ms var(--ease-out);
}

.studio-disclosure-summary::-webkit-details-marker {
  display: none;
}

.studio-disclosure-summary::before {
  content: '▸';
  display: inline-block;
  margin-right: 0.4rem;
  color: var(--ink-muted);
  transition: transform 150ms var(--ease-out);
}

.studio-disclosure[open] > .studio-disclosure-summary {
  color: var(--ink-primary);
}

.studio-disclosure[open] > .studio-disclosure-summary::before {
  transform: rotate(90deg);
  color: var(--accent-lumen);
}

.studio-disclosure-summary > span:first-child {
  flex: 1;
}

.disclosure-meta {
  font-size: 0.74rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.disclosure-meta.is-warn {
  color: var(--semantic-warn);
}

.studio-disclosure-body {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding-top: 0.65rem;
}

.studio-disclosure-body > .midi-hardware-bar {
  padding-top: 0;
  border-top: none;
}

.disclosure-note {
  margin: 0;
  font-size: 0.75rem;
  line-height: 1.45;
  color: var(--ink-muted);
}

/* Reduced Motion Compliance */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}

```

## File: `public/js/dsp-worklet.js`

```javascript
/**
 * Phaser — Phase 2 Isolated AudioWorkletProcessor (dsp-worklet.js)
 * Zero-dependency Web Audio DSP (zero allocations in process()):
 *  1. Monophonic YIN Pitch Tracking (65–980 Hz, parabolic interpolation)
 *  2. True Pitch-Shifted 4-Voice Messina Vocal Harmonizer:
 *     - Pre-allocated 4096-sample circular vocal delay buffer
 *     - 4 pitch-synchronous dual-window Hann overlap-add vocal pitch-shifters
 *       tracked dynamically to YIN f0 and steered to the active 4-note chord
 *     - Preserves the singer's real consonants, breath, and vocal timbre
 *     - Stereo voice spread, dual-band formant focus, tape warble, soft saturation
 *  3. Pure / Tape-Warble / Vocal-Hum Procedural Seed Reference (CC0-1.0 DSP)
 *  4. Lossless PCM Recording Tap for 4-layer 16/24-bit WAV export
 */

class PhaserDspProcessor extends AudioWorkletProcessor {
  constructor() {
    super();

    this.sr = typeof sampleRate === 'number' && sampleRate > 0 ? sampleRate : 48000;

    // Pre-allocated YIN analysis buffers
    this.yinSize = 1024;
    this.yinHalf = 512;
    this.yinRing = new Float32Array(this.yinSize);
    this.yinWriteIdx = 0;
    this.yinDiff = new Float32Array(this.yinHalf);
    this.yinSampleCounter = 0;
    this.yinHop = Math.max(512, Math.floor(this.sr / 28));

    // Pre-allocated 4096-sample circular buffer for real-time vocal pitch shifting
    this.delaySize = 4096;
    this.delayMask = 4095;
    this.delayBuf = new Float32Array(this.delaySize);
    this.delayWriteIdx = 0;

    // Pre-allocated 4-voice TD-PSOLA / dual-window granular pitch-shifter states
    this.voiceTargetFreqs = new Float32Array([130.81, 164.81, 196.0, 246.94]);
    this.voiceSmoothRatios = new Float32Array([1.0, 1.25, 1.5, 1.875]);
    this.voiceGrainPhase = new Float64Array([0.0, 0.25, 0.5, 0.75]);
    this.voiceDetune = new Float32Array([-0.0024, 0.0018, -0.0015, 0.0026]);
    this.voicePanBase = new Float32Array([-0.75, -0.25, 0.25, 0.75]);

    // Momentary chord-pad preview oscillator phases (for auditioning chords without singing)
    this.padPhases = new Float64Array(4);
    this.padPulseEnv = 0.0;

    // Pre-allocated parallel Wet & Dry PCM capture accumulators
    this.pcmBatchSize = 2048;
    this.pcmBuffer = new Float32Array(this.pcmBatchSize);
    this.dryPcmBuffer = new Float32Array(this.pcmBatchSize);
    this.pcmWriteIdx = 0;
    this.isRecording = false;
    this.recordArmed = false;
    this.recordStartTime = 0.0;
    this.recordProcessedSignal = true;

    // Messina harmonizer user parameters
    this.harmonizerEnabled = true;
    this.harmonyMix = 0.52;
    this.formantHz = 1150;
    this.warbleAmount = 0.16;
    this.voiceSpread = 0.65;
    this.monitorEnabled = false;

    // Live YIN pitch tracking, voiced/unvoiced sibilant gating & smoothing
    this.envFollower = 0.0;
    this.detectedFreq = 0.0;
    this.smoothYinFreq = 220.0;
    this.detectedClarity = 0.0;
    this.yinLocked = false;
    this.pitchWindowSamples = 960;
    this.prevDrySample = 0.0;
    this.blockZcr = 0.0;
    this.voicedGate = 1.0;

    // Dual-band SVF formant sculpt filters (L & R channels)
    this.f1LowL = 0.0;
    this.f1BandL = 0.0;
    this.f1LowR = 0.0;
    this.f1BandR = 0.0;
    this.f2LowL = 0.0;
    this.f2BandL = 0.0;
    this.f2LowR = 0.0;
    this.f2BandR = 0.0;

    // Tape warble LFO
    this.lfoPhase = 0.0;

    // Optional procedural seed / vocal-hum reference signal (CC0-1.0)
    this.seedActive = false;
    this.seedMode = 'pure';
    this.seedPhase = 0.0;
    this.seedHumTime = 0.0;
    this.seedFreq = 261.63;
    this.seedGainSmooth = 0.0;
    this.humLow = 0.0;
    this.humBand = 0.0;

    this.port.onmessage = (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      switch (msg.type) {
        case 'set-chord':
          if (Array.isArray(msg.freqs) && msg.freqs.length >= 4) {
            for (let i = 0; i < 4; i++) {
              this.voiceTargetFreqs[i] = Math.max(55, Math.min(1200, Number(msg.freqs[i]) || 196));
            }
            if (msg.rootFreq) {
              this.seedFreq = Math.max(82, Math.min(660, Number(msg.rootFreq)));
            }
            if (msg.pulse) {
              this.padPulseEnv = 0.88;
            }
          }
          break;
        case 'set-params':
          if (typeof msg.harmonizerEnabled === 'boolean') this.harmonizerEnabled = msg.harmonizerEnabled;
          if (typeof msg.harmonyMix === 'number') this.harmonyMix = Math.max(0, Math.min(1, msg.harmonyMix));
          if (typeof msg.formantHz === 'number') this.formantHz = Math.max(420, Math.min(2600, msg.formantHz));
          if (typeof msg.warbleAmount === 'number') this.warbleAmount = Math.max(0, Math.min(1, msg.warbleAmount));
          if (typeof msg.voiceSpread === 'number') this.voiceSpread = Math.max(0, Math.min(1, msg.voiceSpread));
          if (typeof msg.monitorEnabled === 'boolean') this.monitorEnabled = msg.monitorEnabled;
          break;
        case 'set-seed':
          if (typeof msg.active === 'boolean') this.seedActive = msg.active;
          if (typeof msg.mode === 'string') this.seedMode = msg.mode;
          if (typeof msg.freq === 'number') this.seedFreq = Math.max(82, Math.min(880, msg.freq));
          break;
        case 'set-recording': {
          const active = Boolean(msg.active);
          if (active) {
            this.pcmWriteIdx = 0;
            const nowTime = typeof currentTime === 'number' ? currentTime : 0;
            if (typeof msg.startTime === 'number' && msg.startTime > nowTime) {
              this.recordStartTime = msg.startTime;
              this.recordArmed = true;
              this.isRecording = false;
            } else {
              this.recordStartTime = nowTime;
              this.recordArmed = false;
              this.isRecording = true;
            }
          } else {
            this.recordArmed = false;
            this.isRecording = false;
            if (this.pcmWriteIdx > 0) {
              const wetTail = this.pcmBuffer.slice(0, this.pcmWriteIdx);
              const dryTail = this.dryPcmBuffer.slice(0, this.pcmWriteIdx);
              this.port.postMessage(
                { type: 'pcm-chunk', samples: wetTail, drySamples: dryTail },
                [wetTail.buffer, dryTail.buffer]
              );
              this.pcmWriteIdx = 0;
            }
          }
          break;
        }
        default:
          break;
      }
    };
  }

  /**
   * Monophonic YIN fundamental pitch estimator (de Cheveigne & Kawahara).
   */
  runYinAnalysis(rms) {
    if (rms < 0.007) {
      this.detectedFreq = 0;
      this.detectedClarity = 0;
      this.yinLocked = false;
      return;
    }

    const half = this.yinHalf;
    const size = this.yinSize;
    const ring = this.yinRing;
    const diff = this.yinDiff;
    const startIdx = this.yinWriteIdx;

    const minTau = Math.max(16, Math.floor(this.sr / 980));
    const maxTau = Math.min(half - 2, Math.floor(this.sr / 65));

    diff[0] = 1.0;
    let runningSum = 0.0;

    for (let tau = 1; tau <= maxTau; tau++) {
      let sum = 0.0;
      for (let j = 0; j < half; j++) {
        const idxA = (startIdx + j) & (size - 1);
        const idxB = (startIdx + j + tau) & (size - 1);
        const delta = ring[idxA] - ring[idxB];
        sum += delta * delta;
      }
      runningSum += sum;
      diff[tau] = runningSum > 1e-9 ? (sum * tau) / runningSum : 1.0;
    }

    const threshold = 0.15;
    let tauEstimate = -1;
    let minVal = 1.0;
    let minIndex = -1;

    for (let tau = minTau; tau <= maxTau; tau++) {
      const val = diff[tau];
      if (val < minVal) {
        minVal = val;
        minIndex = tau;
      }
      if (val < threshold) {
        while (tau + 1 <= maxTau && diff[tau + 1] < diff[tau]) {
          tau++;
        }
        tauEstimate = tau;
        break;
      }
    }

    if (tauEstimate === -1 && minVal < 0.28) {
      tauEstimate = minIndex;
    }

    if (tauEstimate <= minTau || tauEstimate >= maxTau) {
      this.detectedFreq = 0;
      this.detectedClarity = 0;
      this.yinLocked = false;
      return;
    }

    const s0 = diff[tauEstimate - 1];
    const s1 = diff[tauEstimate];
    const s2 = diff[tauEstimate + 1];
    const denom = 2 * s1 - s2 - s0;
    const betterTau = Math.abs(denom) > 1e-7 ? tauEstimate + (s2 - s0) / (2 * denom) : tauEstimate;

    const freq = this.sr / betterTau;
    const clarity = Math.max(0, Math.min(1, 1 - s1));

    if (freq >= 65 && freq <= 980 && clarity > 0.6) {
      this.detectedFreq = freq;
      this.detectedClarity = clarity;
      this.yinLocked = true;
      // Smooth tracked pitch for glitch-free vocal ratio transitions
      this.smoothYinFreq += (freq - this.smoothYinFreq) * 0.35;
      // Pitch-synchronous window = 3 vocal periods clamped to [640, 1536] samples (~13-32ms)
      const periodSamples = this.sr / Math.max(70, this.smoothYinFreq);
      this.pitchWindowSamples = Math.max(640, Math.min(1536, Math.round(periodSamples * 3)));
    } else {
      this.detectedFreq = 0;
      this.detectedClarity = 0;
      this.yinLocked = false;
    }
  }

  /**
   * Reads a linearly interpolated sample at `delaySamples` behind `delayWriteIdx`.
   */
  readDelayLinear(delaySamples) {
    let readPos = this.delayWriteIdx - delaySamples;
    while (readPos < 0) readPos += this.delaySize;
    const idx0 = Math.floor(readPos) & this.delayMask;
    const idx1 = (idx0 + 1) & this.delayMask;
    const frac = readPos - Math.floor(readPos);
    return this.delayBuf[idx0] * (1 - frac) + this.delayBuf[idx1] * frac;
  }

  /**
   * Computes a musical vocal pitch ratio (0.5x to 2.0x) mapping sung pitch f0 -> target chord note.
   */
  computeVocalRatio(targetFreq, baseFreq) {
    if (!baseFreq || baseFreq < 60) return 1.0;
    let ratio = targetFreq / baseFreq;
    // Fold octave so each harmony stays in natural vocal range (+/- 1 octave)
    while (ratio < 0.56) ratio *= 2.0;
    while (ratio > 1.85) ratio *= 0.5;
    return Math.max(0.5, Math.min(2.0, ratio));
  }

  /**
   * Procedural CC0-1.0 reference or vocal-hum test signal.
   */
  generateSeedSample(twoPiOverSr) {
    const targetGain = this.seedActive ? 1.0 : 0.0;
    this.seedGainSmooth += (targetGain - this.seedGainSmooth) * 0.0025;
    if (this.seedGainSmooth < 0.0001) return 0.0;

    this.seedHumTime += 1 / this.sr;
    const lfo = Math.sin(this.lfoPhase * 2 * Math.PI);

    if (this.seedMode === 'pure') {
      this.seedPhase += this.seedFreq * twoPiOverSr;
      if (this.seedPhase > Math.PI * 2) this.seedPhase -= Math.PI * 2;
      return Math.sin(this.seedPhase) * 0.24 * this.seedGainSmooth;
    }

    if (this.seedMode === 'warble') {
      const freq = this.seedFreq * (1 + lfo * (0.003 + this.warbleAmount * 0.011));
      this.seedPhase += freq * twoPiOverSr;
      if (this.seedPhase > Math.PI * 2) this.seedPhase -= Math.PI * 2;
      const body =
        Math.sin(this.seedPhase) * 0.68 +
        Math.sin(this.seedPhase * 2) * 0.22 +
        Math.sin(this.seedPhase * 3) * 0.1;
      return body * 0.23 * this.seedGainSmooth;
    }

    // 'choir-hum': Expressive pentatonic vocal-hum phrase to test true pitch shifting without a mic
    const phraseRatios = [1.0, 1.12246, 1.25992, 1.4983, 1.25992, 1.0];
    const step = Math.floor(this.seedHumTime * 0.6) % phraseRatios.length;
    const vibrato = 1 + Math.sin(this.seedHumTime * 2 * Math.PI * 5.1) * 0.006;
    const humFreq = this.seedFreq * phraseRatios[step] * vibrato;
    this.seedPhase += humFreq * twoPiOverSr;
    if (this.seedPhase > Math.PI * 2) this.seedPhase -= Math.PI * 2;

    const rawHum =
      Math.sin(this.seedPhase) * 0.58 +
      Math.sin(this.seedPhase * 2) * 0.28 +
      Math.sin(this.seedPhase * 3) * 0.16 +
      Math.sin(this.seedPhase * 4) * 0.09 +
      Math.sin(this.seedPhase * 5) * 0.05;

    const fHum = Math.min(0.45, 2 * Math.sin((Math.PI * 760) / this.sr));
    const hp = rawHum - this.humLow - 0.4 * this.humBand;
    this.humBand += fHum * hp;
    this.humLow += fHum * this.humBand;

    const phrasePos = (this.seedHumTime * 0.6) % 1.0;
    const breathEnv = Math.sin(Math.PI * Math.min(1, phrasePos / 0.92));
    return (this.humLow * 0.62 + this.humBand * 0.48) * 0.36 * Math.max(0.2, breathEnv) * this.seedGainSmooth;
  }

  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    const outLeft = output && output[0];
    const outRight = output && output[1];
    const inChan = input && input[0];
    const frameCount = outLeft ? outLeft.length : 128;

    const twoPi = Math.PI * 2;
    const twoPiOverSr = twoPi / this.sr;
    const invSr = 1 / this.sr;
    const blockStartTime = typeof currentTime === 'number' ? currentTime : 0;
    const lfoInc = (0.42 + this.warbleAmount * 2.0) / this.sr;
    const envAttack = 1 - Math.exp(-1 / (0.006 * this.sr));
    const envRelease = 1 - Math.exp(-1 / (0.075 * this.sr));
    const gateSmoothCoeff = 1 - Math.exp(-1 / (0.014 * this.sr));
    const padDecay = Math.exp(-1 / (0.5 * this.sr));

    // Formant tilt compensation: gently counter-shift vocal tract formants against average pitch ratio
    const avgRatio =
      (this.voiceSmoothRatios[0] +
        this.voiceSmoothRatios[1] +
        this.voiceSmoothRatios[2] +
        this.voiceSmoothRatios[3]) *
      0.25;
    const formantTiltComp = Math.max(0.76, Math.min(1.28, 1.0 / Math.pow(Math.max(0.5, avgRatio), 0.35)));
    const compF1Hz = Math.max(380, Math.min(2600, this.formantHz * formantTiltComp));
    const compF2Hz = Math.max(850, Math.min(3700, compF1Hz * 2.1));

    // Dual-band vocal formant sculpt coefficients
    const f1 = Math.min(0.47, 2 * Math.sin((Math.PI * compF1Hz) / this.sr));
    const f2 = Math.min(0.47, 2 * Math.sin((Math.PI * compF2Hz) / this.sr));
    const q1 = 0.45;
    const q2 = 0.52;

    // Voiced/unvoiced sibilant bypass target (unvoiced s/t/sh bursts have high ZCR and low YIN lock)
    const isUnvoicedSibilant = this.blockZcr > 0.21 || (!this.yinLocked && this.detectedClarity < 0.42);
    const voicedTarget = isUnvoicedSibilant ? 0.16 : 1.0;

    const winLen = this.pitchWindowSamples;
    const baseYinFreq = this.smoothYinFreq;

    let blockEnergy = 0.0;
    let zeroCrossings = 0;

    for (let i = 0; i < frameCount; i++) {
      const micSample = inChan ? inChan[i] : 0.0;
      const seedSample = this.generateSeedSample(twoPiOverSr);
      const dryInput = micSample + seedSample;

      // Zero-crossing counter for next-block sibilant detection
      if ((dryInput >= 0 && this.prevDrySample < 0) || (dryInput < 0 && this.prevDrySample >= 0)) {
        zeroCrossings++;
      }
      this.prevDrySample = dryInput;

      // Smooth voiced/unvoiced sibilant gate
      this.voicedGate += (voicedTarget - this.voicedGate) * gateSmoothCoeff;

      // Track RMS & vocal envelope
      const absIn = Math.abs(dryInput);
      blockEnergy += dryInput * dryInput;
      if (absIn > this.envFollower) {
        this.envFollower += (absIn - this.envFollower) * envAttack;
      } else {
        this.envFollower += (absIn - this.envFollower) * envRelease;
      }

      // Push dry vocal into YIN analysis ring AND pitch-shifter circular delay buffer
      this.yinRing[this.yinWriteIdx] = dryInput;
      this.yinWriteIdx = (this.yinWriteIdx + 1) & (this.yinSize - 1);

      this.delayBuf[this.delayWriteIdx] = dryInput;
      this.delayWriteIdx = (this.delayWriteIdx + 1) & this.delayMask;

      // Update analog tape warble LFO
      this.lfoPhase += lfoInc;
      if (this.lfoPhase >= 1.0) this.lfoPhase -= 1.0;
      const warble = Math.sin(this.lfoPhase * twoPi) * (this.warbleAmount * 0.008);

      // Decay momentary chord-pad audition envelope
      this.padPulseEnv *= padDecay;
      if (this.padPulseEnv < 0.0005) this.padPulseEnv = 0.0;

      // 1. TRUE PITCH-SHIFTED 4-VOICE MESSINA VOCAL HARMONIZER
      let wetL = 0.0;
      let wetR = 0.0;

      if (this.harmonizerEnabled && this.envFollower > 0.002) {
        for (let v = 0; v < 4; v++) {
          const targetRatio =
            this.computeVocalRatio(this.voiceTargetFreqs[v], baseYinFreq) *
            (1 + this.voiceDetune[v] + warble);

          // Smooth Messina portamento glide on pitch ratio
          this.voiceSmoothRatios[v] += (targetRatio - this.voiceSmoothRatios[v]) * 0.0028;
          const ratio = this.voiceSmoothRatios[v];

          // Advance dual-window granular read phase
          let pA = this.voiceGrainPhase[v] + (1.0 - ratio) / winLen;
          if (pA >= 1.0) pA -= 1.0;
          else if (pA < 0.0) pA += 1.0;
          this.voiceGrainPhase[v] = pA;

          const pB = pA >= 0.5 ? pA - 0.5 : pA + 0.5;

          // Complementary Hann windows: wA + wB === 1.0 (unity gain, click-free overlap-add)
          const wA = 0.5 - 0.5 * Math.cos(twoPi * pA);
          const wB = 0.5 - 0.5 * Math.cos(twoPi * pB);

          const sampleA = this.readDelayLinear(pA * winLen + 24);
          const sampleB = this.readDelayLinear(pB * winLen + 24);
          const shiftedVoice = (sampleA * wA + sampleB * wB) * 0.42;

          // Stereo spread panning
          const pan = this.voicePanBase[v] * this.voiceSpread;
          const gainL = 0.707 * (1 - pan * 0.5);
          const gainR = 0.707 * (1 + pan * 0.5);

          wetL += shiftedVoice * gainL;
          wetR += shiftedVoice * gainR;
        }

        // Gentle formant-compensated vocal resonance sculpt
        const hp1L = wetL - this.f1LowL - q1 * this.f1BandL;
        this.f1BandL += f1 * hp1L;
        this.f1LowL += f1 * this.f1BandL;

        const hp2L = wetL - this.f2LowL - q2 * this.f2BandL;
        this.f2BandL += f2 * hp2L;
        this.f2LowL += f2 * this.f2BandL;

        const hp1R = wetR - this.f1LowR - q1 * this.f1BandR;
        this.f1BandR += f1 * hp1R;
        this.f1LowR += f1 * this.f1BandR;

        const hp2R = wetR - this.f2LowR - q2 * this.f2BandR;
        this.f2BandR += f2 * hp2R;
        this.f2LowR += f2 * this.f2BandR;

        // Blend direct shifted body + formant warmth, gated by voicedGate so sibilants stay crisp
        const vg = this.voicedGate;
        wetL = Math.tanh((wetL * 0.52 + this.f1BandL * 0.36 + this.f2BandL * 0.22 + this.f1LowL * 0.18) * 1.32) * vg;
        wetR = Math.tanh((wetR * 0.52 + this.f1BandR * 0.36 + this.f2BandR * 0.22 + this.f1LowR * 0.18) * 1.32) * vg;
      }

      // 2. Momentary Chord Pad Audition (audible pulse when tapping chord pads without singing)
      let padSig = 0.0;
      if (this.padPulseEnv > 0.001) {
        let sum = 0.0;
        for (let v = 0; v < 4; v++) {
          this.padPhases[v] += this.voiceTargetFreqs[v] * (1 + warble) * twoPiOverSr;
          if (this.padPhases[v] > twoPi) this.padPhases[v] -= twoPi;
          sum += Math.sin(this.padPhases[v]) * 0.65 + Math.sin(this.padPhases[v] * 2) * 0.22;
        }
        padSig = Math.tanh(sum * 0.17 * this.padPulseEnv);
      }

      const dryMix = this.harmonizerEnabled ? 1 - this.harmonyMix * 0.38 * this.voicedGate : 1.0;
      const wetMix = this.harmonizerEnabled ? this.harmonyMix * 0.92 : 0.0;

      const renderedL = Math.tanh((dryInput * dryMix + wetL * wetMix) * 0.95);
      const renderedR = Math.tanh((dryInput * dryMix + wetR * wetMix) * 0.95);
      const renderedMono = (renderedL + renderedR) * 0.5;

      // Sample-accurate scheduled recording arm trigger (0 ms MessagePort sync jitter)
      if (this.recordArmed && blockStartTime + i * invSr >= this.recordStartTime) {
        this.recordArmed = false;
        this.isRecording = true;
      }

      // Stream parallel lossless Wet + Dry PCM samples to active recording layer
      if (this.isRecording) {
        const wIdx = this.pcmWriteIdx++;
        this.pcmBuffer[wIdx] = this.recordProcessedSignal ? renderedMono : dryInput;
        this.dryPcmBuffer[wIdx] = dryInput;
        if (this.pcmWriteIdx >= this.pcmBatchSize) {
          const wetCopy = new Float32Array(this.pcmBuffer);
          const dryCopy = new Float32Array(this.dryPcmBuffer);
          this.port.postMessage(
            { type: 'pcm-chunk', samples: wetCopy, drySamples: dryCopy },
            [wetCopy.buffer, dryCopy.buffer]
          );
          this.pcmWriteIdx = 0;
        }
      }

      // Output bus (live mic routed only if monitor enabled; seed & chord pad pulses always audible)
      let outL = 0.0;
      let outR = 0.0;
      if (this.monitorEnabled) {
        outL = Math.tanh(renderedL + padSig * 0.7);
        outR = Math.tanh(renderedR + padSig * 0.7);
      } else {
        const nonMicDry = seedSample * dryMix;
        const seedWetL = this.seedActive ? wetL * wetMix : 0.0;
        const seedWetR = this.seedActive ? wetR * wetMix : 0.0;
        outL = Math.tanh(nonMicDry + seedWetL + padSig * 0.75);
        outR = Math.tanh(nonMicDry + seedWetR + padSig * 0.75);
      }

      if (outLeft) outLeft[i] = outL;
      if (outRight) outRight[i] = outR;
    }

    this.blockZcr = zeroCrossings / frameCount;

    // Periodic YIN pitch tracking & level telemetry
    this.yinSampleCounter += frameCount;
    if (this.yinSampleCounter >= this.yinHop) {
      this.yinSampleCounter = 0;
      const rms = Math.sqrt(blockEnergy / frameCount);
      this.runYinAnalysis(rms);

      this.port.postMessage({
        type: 'telemetry',
        rms,
        frequency: this.detectedFreq,
        clarity: this.detectedClarity,
        envelope: this.envFollower,
        padPulse: this.padPulseEnv,
        yinLocked: this.yinLocked,
      });
    }

    return true;
  }
}

registerProcessor('phaser-dsp-processor', PhaserDspProcessor);

```

## File: `public/js/capture-engine.js`

```javascript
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

    // Current DSP parameters
    this.dspParams = {
      harmonizerEnabled: true,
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
  async unlockAudio() {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('Web Audio API is not supported in this browser.');
      }
      this.audioCtx = new AudioCtx({ latencyHint: 'interactive' });
    }

    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    if (!this.workletNode) {
      if (!this.audioCtx.audioWorklet) {
        throw new Error('AudioWorklet requires a secure HTTPS or localhost context.');
      }
      await this.audioCtx.audioWorklet.addModule('/js/dsp-worklet.js');

      this.workletNode = new AudioWorkletNode(this.audioCtx, 'phaser-dsp-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      });

      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.78;

      this.workletNode.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);

      // Keep-alive silent oscillator so Safari keeps AudioWorklet process() running cleanly
      this.silentInputNode = this.audioCtx.createGain();
      this.silentInputNode.gain.value = 0;
      const constantOsc = this.audioCtx.createOscillator();
      constantOsc.connect(this.silentInputNode);
      this.silentInputNode.connect(this.workletNode);
      constantOsc.start();

      this.workletNode.port.onmessage = (event) => this._handleWorkletMessage(event.data);
      this.workletNode.port.postMessage({ type: 'set-params', ...this.dspParams });
    }

    this.isUnlocked = true;
    this.onStateChange({ unlocked: true, sampleRate: this.sampleRate });

    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.removeEventListener('devicechange', this._onDeviceChangeBound);
      this._onDeviceChangeBound = () => this.enumerateAudioInputs();
      navigator.mediaDevices.addEventListener('devicechange', this._onDeviceChangeBound);
    }

    await this.enumerateAudioInputs();
    return { sampleRate: this.sampleRate, mimeType: this.preferredMimeType };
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

  async connectInputDevice(deviceId = this.selectedDeviceId, deviceLabel = '') {
    await this.unlockAudio();
    this.selectedDeviceId = deviceId;
    if (deviceLabel) this.selectedDeviceLabel = deviceLabel;

    this._disconnectMic();

    if (deviceId === 'seed-voice') {
      this.selectedDeviceLabel = 'Internal Vocal Reference (CC0-1.0 DSP)';
      return { mode: 'seed-voice', label: this.selectedDeviceLabel };
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.selectedDeviceId = 'seed-voice';
      this.selectedDeviceLabel = 'Internal Vocal Reference (Mic Unavailable)';
      throw new Error('Microphone capture is unavailable; switched to Internal Vocal Reference.');
    }

    const audioConstraints = {
      ...RAW_AUDIO_FLAGS,
      channelCount: { ideal: 1 },
      sampleRate: { ideal: 48000 },
    };

    if (deviceId && deviceId !== 'default') {
      audioConstraints.deviceId = { exact: deviceId };
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: audioConstraints,
      video: false,
    });

    this.mediaStream = stream;
    this.sourceNode = this.audioCtx.createMediaStreamSource(stream);
    this.sourceNode.connect(this.workletNode);

    const track = stream.getAudioTracks()[0];
    if (track && track.label) {
      this.selectedDeviceLabel = track.label;
    }

    await this.enumerateAudioInputs();

    return {
      mode: 'microphone',
      label: this.selectedDeviceLabel,
      settings: track && track.getSettings ? track.getSettings() : {},
    };
  }

  _disconnectMic() {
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

  setHarmonizerChord(freqs, rootFreq, pulse = false) {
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
    await this.unlockAudio();
    this.cancelCountIn();
    this.isCountingIn = true;

    const beatSec = 60 / Math.max(40, Math.min(220, bpm));
    const now = this.audioCtx.currentTime + 0.04;

    return new Promise((resolve) => {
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
        resolve(completed);
      }, endDelayMs);
      this.countInTimers.push(endTimer);
    });
  }

  cancelCountIn() {
    this.isCountingIn = false;
    for (const id of this.countInTimers) clearTimeout(id);
    this.countInTimers = [];
  }

  /**
   * Starts lossless PCM recording via AudioWorklet, optionally playing back backing overdub layers in sync.
   */
  async startRecording({ backingLayers = [], armedIndex = 0 } = {}) {
    await this.unlockAudio();

    if (this.selectedDeviceId !== 'seed-voice' && !this.mediaStream) {
      try {
        await this.connectInputDevice(this.selectedDeviceId);
      } catch {
        this.selectedDeviceId = 'seed-voice';
        this.selectedDeviceLabel = 'Internal Vocal Reference (Mic Fallback)';
        this.setSeedTone({ active: true, mode: 'choir-hum' });
        this.onError('Mic permission unavailable — recording Internal Vocal Hum Reference instead.');
      }
    } else if (this.selectedDeviceId === 'seed-voice') {
      this.setSeedTone({ active: true, mode: 'choir-hum' });
    }

    this.pcmChunks = [];
    this.totalPcmSamples = 0;
    this.dryPcmChunks = [];
    this.totalDryPcmSamples = 0;
    this.compressedChunks = [];
    this.capturedNotes = [];
    this.activeNote = null;

    // Shared AudioContext clock timestamp eliminates MessagePort jitter between backing playback and recording
    const syncLeadSec = 0.045;
    const syncStartAt = this.audioCtx.currentTime + syncLeadSec;
    this.recordStartMs = performance.now() + syncLeadSec * 1000;
    this.isRecording = true;

    // Play back unmuted backing layers scheduled to exact sample zero when overdubbing
    const playableBacking = backingLayers.filter(
      (l) => l.index !== armedIndex && l.pcmFloat32 && l.pcmFloat32.length > 0
    );
    if (playableBacking.length > 0) {
      await this.playLayers(backingLayers, {
        excludeIndex: armedIndex,
        startAt: syncStartAt,
        onEnded: () => {},
      });
    }

    this.workletNode.port.postMessage({
      type: 'set-recording',
      active: true,
      startTime: syncStartAt,
    });

    if (this.mediaStream && typeof MediaRecorder !== 'undefined' && this.preferredMimeType !== 'audio/wav') {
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

  /**
   * Stops recording, trims optional overdub latency offset, and returns contiguous lossless Float32 PCM.
   */
  async stopRecording({ overdubOffsetMs = 0, isOverdub = false } = {}) {
    this.cancelCountIn();
    if (!this.isRecording) return null;
    this.isRecording = false;
    this.stopPlayback();

    this.workletNode.port.postMessage({ type: 'set-recording', active: false });

    let compressedBlob = null;
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      compressedBlob = await new Promise((resolve) => {
        this.mediaRecorder.onstop = () => {
          resolve(
            this.compressedChunks.length
              ? new Blob(this.compressedChunks, { type: this.preferredMimeType })
              : null
          );
        };
        this.mediaRecorder.stop();
      });
    }
    this.mediaRecorder = null;

    await new Promise((r) => setTimeout(r, 45));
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
      sampleRate: this.sampleRate,
      channels: 1,
      durationMs,
      offsetCompensatedMs: appliedOffsetMs,
      compressedBlob,
      mimeType: compressedBlob ? this.preferredMimeType : 'audio/wav',
      inputDeviceLabel: this.selectedDeviceLabel,
      hummedNotes: [...this.capturedNotes],
    };
  }

  /**
   * Plays all active layers synchronously with per-layer Mute, Solo, and Gain routing.
   */
  async playLayers(layers, { excludeIndex = -1, startAt = null, onEnded = () => {} } = {}) {
    await this.unlockAudio();
    this.stopPlayback();

    const anySolo = layers.some((l) => l.solo && l.pcmFloat32 && l.pcmFloat32.length > 0 && l.index !== excludeIndex);
    const scheduledStart =
      typeof startAt === 'number' && startAt > this.audioCtx.currentTime
        ? startAt
        : this.audioCtx.currentTime + 0.03;
    let longestDuration = 0;
    let longestSource = null;

    for (const layer of layers) {
      if (layer.index === excludeIndex) continue;
      if (!layer.pcmFloat32 || layer.pcmFloat32.length === 0) continue;

      const sr = layer.sampleRate || this.sampleRate;
      const buf = this.audioCtx.createBuffer(1, layer.pcmFloat32.length, sr);
      buf.getChannelData(0).set(layer.pcmFloat32);

      const src = this.audioCtx.createBufferSource();
      src.buffer = buf;

      const gainNode = this.audioCtx.createGain();
      const audible = anySolo ? layer.solo : !layer.muted;
      gainNode.gain.setValueAtTime(audible ? Number(layer.gain ?? 0.85) : 0, scheduledStart);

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
      return;
    }

    this.isPlaying = true;
    longestSource.onended = () => {
      if (this.activeLayerSources.some((item) => item.source === longestSource)) {
        this.isPlaying = false;
        this.activeLayerSources = [];
        onEnded();
      }
    };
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
      try {
        entry.source.stop();
        entry.source.disconnect();
        entry.gainNode.disconnect();
      } catch {
        // already stopped
      }
    }
    this.activeLayerSources = [];
    this.isPlaying = false;
  }

  _handleWorkletMessage(msg) {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'pcm-chunk' && msg.samples) {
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

```

## File: `public/js/lumen-renderer.js`

```javascript
/**
 * Phaser — Lumen Canvas 2D Renderer (lumen-renderer.js)
 * High-performance mobile acoustic visualizer:
 *  - 60fps frame-delta capped requestAnimationFrame loop
 *  - DPR scaling (capped at 2x for mobile thermal/GPU budget)
 *  - Pre-allocated Uint8Array / Float32Array buffers (zero per-frame GC churn)
 *  - Real-time waveform ribbon, 64-band harmonic horizon, YIN pitch contour trail,
 *    4-voice Messina chord rail markers, and tap-tempo pulse ring.
 */

export class LumenRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.analyser = null;

    // Pre-allocated audio analysis buffers (zero allocations in draw loop)
    this.fftBuffer = new Uint8Array(512);
    this.timeBuffer = new Float32Array(1024);
    this.smoothBins = new Float32Array(64);

    // Pre-allocated YIN pitch history ring buffer
    this.trailLength = 96;
    this.pitchMidiTrail = new Float32Array(this.trailLength);
    this.pitchClarityTrail = new Float32Array(this.trailLength);
    this.trailWriteIdx = 0;

    // Live reactive state
    this.isRecording = false;
    this.harmonizerEnabled = true;
    this.rms = 0;
    this.smoothRms = 0;
    this.chordMidiNotes = [48, 52, 55, 59]; // C3, E3, G3, B3
    this.tapPulse = 0;
    this.chordPulse = 0;
    this.countInBeat = 0;
    this.countInPulse = 0;

    // Timing & layout
    this.rafId = null;
    this.lastFrameTime = 0;
    this.frameInterval = 1000 / 60; // Strict 60fps cap
    this.phase = 0;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this._bindResize();
    this.resize();
  }

  _bindResize() {
    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.canvas);
    } else {
      window.addEventListener('resize', () => this.resize());
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setAnalyser(analyserNode) {
    this.analyser = analyserNode;
    if (analyserNode) {
      if (this.fftBuffer.length !== analyserNode.frequencyBinCount) {
        this.fftBuffer = new Uint8Array(analyserNode.frequencyBinCount);
      }
      if (this.timeBuffer.length !== analyserNode.fftSize) {
        this.timeBuffer = new Float32Array(analyserNode.fftSize);
      }
    }
  }

  setRecording(active) {
    this.isRecording = Boolean(active);
  }

  setHarmonizerEnabled(enabled) {
    this.harmonizerEnabled = Boolean(enabled);
  }

  setChordMidi(midiNotes) {
    if (Array.isArray(midiNotes) && midiNotes.length >= 4) {
      this.chordMidiNotes = midiNotes.slice(0, 4);
      this.chordPulse = 1.0;
    }
  }

  triggerTapPulse() {
    this.tapPulse = 1.0;
  }

  triggerCountInBeat(beatNumber) {
    this.countInBeat = beatNumber;
    this.countInPulse = 1.0;
  }

  pushTelemetry({ rms = 0, midi = null, clarity = 0 }) {
    this.rms = rms;
    this.pitchMidiTrail[this.trailWriteIdx] = midi !== null ? midi : 0;
    this.pitchClarityTrail[this.trailWriteIdx] = midi !== null ? clarity : 0;
    this.trailWriteIdx = (this.trailWriteIdx + 1) % this.trailLength;
  }

  start() {
    if (this.rafId !== null) return;
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const delta = now - this.lastFrameTime;
      const targetInterval = this.reducedMotion ? 1000 / 20 : this.frameInterval;
      if (delta < targetInterval - 0.5) return;
      this.lastFrameTime = now;
      this._render(delta / 1000);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _midiToY(midi, h) {
    // Map vocal pitch range C2 (36) -> C6 (84) cleanly into middle canvas band
    const minMidi = 36;
    const maxMidi = 84;
    const norm = Math.max(0, Math.min(1, (midi - minMidi) / (maxMidi - minMidi)));
    const topPad = h * 0.2;
    const bottomPad = h * 0.2;
    return h - bottomPad - norm * (h - topPad - bottomPad);
  }

  _render(dt) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    if (w <= 0 || h <= 0) return;

    this.phase += dt * (this.reducedMotion ? 0.35 : 1.15);
    this.smoothRms += (this.rms - this.smoothRms) * 0.2;
    this.tapPulse *= Math.pow(0.08, dt);
    this.chordPulse *= Math.pow(0.18, dt);
    this.countInPulse *= Math.pow(0.06, dt);

    // Pull live analyser frames into pre-allocated typed arrays
    let hasLiveAudio = false;
    if (this.analyser) {
      this.analyser.getByteFrequencyData(this.fftBuffer);
      this.analyser.getFloatTimeDomainData(this.timeBuffer);
      hasLiveAudio = true;
    }

    // 1. Deep matte studio obsidian backdrop
    ctx.fillStyle = '#111318';
    ctx.fillRect(0, 0, w, h);

    // 2. Radial Lumen phosphor aura (amber during harmony/monitor, vermilion during recording)
    const energy = Math.min(1, this.smoothRms * 5.2 + this.chordPulse * 0.35 + 0.08);
    const centerX = w * 0.5;
    const centerY = h * 0.5;
    const auraRadius = Math.min(w, h) * (0.42 + energy * 0.34);

    const grad = ctx.createRadialGradient(centerX, centerY, 4, centerX, centerY, auraRadius);
    if (this.isRecording) {
      grad.addColorStop(0, `rgba(232, 93, 63, ${0.22 + energy * 0.22})`);
      grad.addColorStop(0.55, `rgba(232, 93, 63, ${0.06 + energy * 0.08})`);
      grad.addColorStop(1, 'rgba(17, 19, 24, 0)');
    } else {
      grad.addColorStop(0, `rgba(229, 181, 103, ${0.14 + energy * 0.2})`);
      grad.addColorStop(0.55, `rgba(229, 181, 103, ${0.04 + energy * 0.06})`);
      grad.addColorStop(1, 'rgba(17, 19, 24, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 3. Messina 4-voice chord guide rails (subtle horizontal pitch targets)
    if (this.harmonizerEnabled) {
      ctx.lineWidth = 1;
      for (let i = 0; i < this.chordMidiNotes.length; i++) {
        const y = this._midiToY(this.chordMidiNotes[i], h);
        const alpha = 0.09 + this.chordPulse * 0.22 + this.smoothRms * 0.25;
        ctx.strokeStyle = `rgba(229, 181, 103, ${Math.min(0.45, alpha)})`;
        ctx.beginPath();
        ctx.moveTo(w * 0.06, y);
        ctx.lineTo(w * 0.94, y);
        ctx.stroke();
      }
    }

    // 4. 64-bin smoothed harmonic horizon spectrum
    const binCount = this.smoothBins.length;
    const barStep = w / binCount;
    ctx.fillStyle = this.isRecording ? 'rgba(232, 93, 63, 0.22)' : 'rgba(229, 181, 103, 0.16)';
    for (let i = 0; i < binCount; i++) {
      let rawVal = 0;
      if (hasLiveAudio) {
        const srcIdx = Math.min(this.fftBuffer.length - 1, Math.floor(i * 3.5));
        rawVal = this.fftBuffer[srcIdx] / 255;
      } else {
        rawVal = 0.03 + 0.025 * Math.sin(this.phase + i * 0.22);
      }
      this.smoothBins[i] += (rawVal - this.smoothBins[i]) * 0.24;
      const barH = Math.max(2, this.smoothBins[i] * h * 0.34);
      ctx.fillRect(i * barStep + 1, h - barH, Math.max(1.5, barStep - 2), barH);
    }

    // 5. Primary acoustic waveform ribbon
    ctx.beginPath();
    const waveSamples = 180;
    const stepX = w / (waveSamples - 1);
    const ampScale = h * 0.36;

    for (let i = 0; i < waveSamples; i++) {
      const x = i * stepX;
      let sample = 0;
      if (hasLiveAudio) {
        const idx = Math.floor((i / waveSamples) * this.timeBuffer.length);
        sample = this.timeBuffer[idx] || 0;
      }
      const idleWave =
        Math.sin(this.phase * 1.4 + i * 0.065) * 0.012 +
        Math.sin(this.phase * 0.7 - i * 0.03) * 0.008;
      const y = centerY + (sample + idleWave) * ampScale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = this.isRecording ? 'rgba(241, 121, 95, 0.92)' : 'rgba(242, 241, 236, 0.82)';
    ctx.stroke();

    // 6. Monophonic YIN Pitch Contour Ribbon
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    let inStroke = false;
    const trailLeft = w * 0.08;
    const trailW = w * 0.84;

    for (let i = 0; i < this.trailLength; i++) {
      const idx = (this.trailWriteIdx + i) % this.trailLength;
      const midi = this.pitchMidiTrail[idx];
      const clarity = this.pitchClarityTrail[idx];

      if (midi > 0 && clarity > 0.62) {
        const x = trailLeft + (i / (this.trailLength - 1)) * trailW;
        const y = this._midiToY(midi, h);
        if (!inStroke) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          inStroke = true;
        } else {
          ctx.lineTo(x, y);
        }
      } else if (inStroke) {
        ctx.strokeStyle = '#e5b567';
        ctx.stroke();
        inStroke = false;
      }
    }
    if (inStroke) {
      ctx.strokeStyle = '#e5b567';
      ctx.stroke();
    }

    // 7. Tap-tempo pulse ring
    if (this.tapPulse > 0.03) {
      const ringRadius = 18 + (1 - this.tapPulse) * Math.min(w, h) * 0.36;
      ctx.beginPath();
      ctx.arc(centerX, centerY, ringRadius, 0, Math.PI * 2);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = `rgba(232, 93, 63, ${this.tapPulse * 0.7})`;
      ctx.stroke();
    }

    // 8. Overdub count-in beat numeral & ring
    if (this.countInPulse > 0.05 && this.countInBeat > 0) {
      const r = 24 + (1 - this.countInPulse) * 44;
      ctx.beginPath();
      ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = `rgba(229, 181, 103, ${this.countInPulse * 0.85})`;
      ctx.stroke();

      ctx.font = '600 32px "IBM Plex Mono", monospace';
      ctx.fillStyle = `rgba(242, 241, 236, ${Math.min(1, this.countInPulse * 1.25)})`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(this.countInBeat), centerX, centerY);
    }
  }
}

```

## File: `public/js/data-contract.js`

```javascript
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

export const CONTRACT_VERSION = '1.1.0';
export const SUPPORTED_CONTRACT_VERSIONS = Object.freeze(['1.0.0', '1.1.0']);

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
        builtInKeyboardEnabled: true,
      },
      rawCaptureFlags: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    },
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
        ? SEED_PROVENANCE_CATALOG[spark.seedMode] || SEED_PROVENANCE_CATALOG.pure
        : null,
    },
    dawPackageArtifacts: [
      'session.phaser.json',
      ...(mixdownPath ? [mixdownPath] : []),
      ...layerArtifacts,
      `midi/${slug}_chords.mid`,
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
  if (manifest.schemaVersion === '1.1.0' && (!Array.isArray(manifest.layers) || manifest.layers.length !== 4)) {
    errors.push('Contract v1.1.0 requires a 4-slot layers descriptor array.');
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
    channel: 0,
  }));
  return encodeMidiFile({ bpm, trackName: 'Phaser Built-In MIDI Performance', noteEvents: events });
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
    if (!db) return record;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readwrite');
      tx.objectStore(this.storeName).put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(tx.error);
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

```

## File: `public/js/app.js`

```javascript
/**
 * Phaser — Phase 2 Studio Controller (app.js)
 * Coordinates:
 *  - CaptureEngine (raw audio, 4-layer synchronized overdubbing, count-in, Web MIDI / Numark)
 *  - True Pitch-Shifted 4-Voice Messina AudioWorklet DSP
 *  - 60fps DPR Lumen Canvas Renderer
 *  - Contract v1.1.0 Multi-Stem Lossless DAW Packager & IndexedDB v2 Vault
 *  - Full Offline Field PWA Lifecycle (Service Worker, Install Prompt, iOS Sheet, Connectivity)
 */

import {
  CaptureEngine,
  buildFourVoiceMidiFromHeld,
  detectPreferredMimeType,
  midiToFreq,
  midiToNoteName,
} from './capture-engine.js';
import { LumenRenderer } from './lumen-renderer.js';
import {
  PhaserStore,
  buildChordsMidiBytes,
  buildDawNotesText,
  buildKeyboardMidiBytes,
  buildMelodyMidiBytes,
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
const MIDI_MAP_STORAGE_KEY = 'phaser-numark-midi-map-v1';

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `spark-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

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

function loadSavedMidiMap() {
  try {
    const raw = localStorage.getItem(MIDI_MAP_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage restrictions
  }
  return {
    mixCC: null, // defaults fall back to CC 8, 10, 14, 71
    formantCC: null, // defaults fall back to CC 1, 7, 21, 74
    recordTrigger: null, // { kind: 'note' | 'cc', code: number }
  };
}

class PhaserApp {
  constructor() {
    this.store = new PhaserStore();

    this.el = {
      studioMain: document.querySelector('.studio-main'),
      topNavLinks: document.querySelectorAll('.top-nav-link'),
      mobNavBtns: document.querySelectorAll('.mob-nav-btn'),
      wsTabs: document.querySelectorAll('.ws-tab'),
      wsPanels: document.querySelectorAll('.ws-panel'),
      brandHomeLink: document.getElementById('brandHomeLink'),

      sparkTitleInput: document.getElementById('sparkTitleInput'),
      metaKeyDisplay: document.getElementById('metaKeyDisplay'),
      metaBpmDisplay: document.getElementById('metaBpmDisplay'),
      metaFormatDisplay: document.getElementById('metaFormatDisplay'),
      offlineSep: document.getElementById('offlineSep'),
      offlineStatusText: document.getElementById('offlineStatusText'),
      pwaInstallBtn: document.getElementById('pwaInstallBtn'),
      iosInstallSheet: document.getElementById('iosInstallSheet'),
      closeIosSheetBtn: document.getElementById('closeIosSheetBtn'),
      newSparkBtn: document.getElementById('newSparkBtn'),
      topExportBtn: document.getElementById('topExportBtn'),

      lumenStage: document.getElementById('lumenStage'),
      lumenCanvas: document.getElementById('lumenCanvas'),
      yinNoteDisplay: document.getElementById('yinNoteDisplay'),
      yinDetailDisplay: document.getElementById('yinDetailDisplay'),
      activeChordDisplay: document.getElementById('activeChordDisplay'),
      activeVoicesDisplay: document.getElementById('activeVoicesDisplay'),
      recordTimecode: document.getElementById('recordTimecode'),
      inputLevelDb: document.getElementById('inputLevelDb'),
      audioUnlockBar: document.getElementById('audioUnlockBar'),
      unlockAudioBtn: document.getElementById('unlockAudioBtn'),

      recordBtn: document.getElementById('recordBtn'),
      recordBtnLabel: document.getElementById('recordBtnLabel'),
      playTakeBtn: document.getElementById('playTakeBtn'),
      playTakeLabel: document.getElementById('playTakeLabel'),
      tapTempoBtn: document.getElementById('tapTempoBtn'),
      monitorToggleBtn: document.getElementById('monitorToggleBtn'),
      monitorBtnLabel: document.getElementById('monitorBtnLabel'),

      audioInputSelect: document.getElementById('audioInputSelect'),
      bitDepthSelect: document.getElementById('bitDepthSelect'),
      keySelect: document.getElementById('keySelect'),
      bpmInput: document.getElementById('bpmInput'),
      mimeSupportLabel: document.getElementById('mimeSupportLabel'),

      countInToggleBtn: document.getElementById('countInToggleBtn'),
      layersDeck: document.getElementById('layersDeck'),
      memoryBudgetText: document.getElementById('memoryBudgetText'),
      overdubOffsetSlider: document.getElementById('overdubOffsetSlider'),
      overdubOffsetVal: document.getElementById('overdubOffsetVal'),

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

      hardwareSummaryMeta: document.getElementById('hardwareSummaryMeta'),
      connectMidiBtn: document.getElementById('connectMidiBtn'),
      midiStatusText: document.getElementById('midiStatusText'),
      midiLearnMixBtn: document.getElementById('midiLearnMixBtn'),
      midiLearnFormantBtn: document.getElementById('midiLearnFormantBtn'),
      midiLearnRecBtn: document.getElementById('midiLearnRecBtn'),

      seedModeSelect: document.getElementById('seedModeSelect'),
      auditionSeedBtn: document.getElementById('auditionSeedBtn'),

      chordPadGrid: document.getElementById('chordPadGrid'),
      progressionStrip: document.getElementById('progressionStrip'),
      playProgressionBtn: document.getElementById('playProgressionBtn'),
      clearProgressionBtn: document.getElementById('clearProgressionBtn'),

      midiKeyboard: document.getElementById('midiKeyboard'),
      midiKbRangeLabel: document.getElementById('midiKbRangeLabel'),
      midiOctDownBtn: document.getElementById('midiOctDownBtn'),
      midiOctUpBtn: document.getElementById('midiOctUpBtn'),
      midiHoldBtn: document.getElementById('midiHoldBtn'),
      midiRecToggleBtn: document.getElementById('midiRecToggleBtn'),
      midiSynthSelect: document.getElementById('midiSynthSelect'),
      midiKbSummary: document.getElementById('midiKbSummary'),
      clearMidiNotesBtn: document.getElementById('clearMidiNotesBtn'),

      rhythmGrid: document.getElementById('rhythmGrid'),
      clearRhythmBtn: document.getElementById('clearRhythmBtn'),
      rhythmSummary: document.getElementById('rhythmSummary'),

      lyricsTextarea: document.getElementById('lyricsTextarea'),
      lyricsWordCount: document.getElementById('lyricsWordCount'),
      autoSaveStatus: document.getElementById('autoSaveStatus'),
      insertMarkerBtn: document.getElementById('insertMarkerBtn'),
      shortcutBtns: document.querySelectorAll('.shortcut-btn'),

      sparkCountBadge: document.getElementById('sparkCountBadge'),
      saveCurrentSparkBtn: document.getElementById('saveCurrentSparkBtn'),
      takesList: document.getElementById('takesList'),

      copyContractBtn: document.getElementById('copyContractBtn'),
      contractValidLabel: document.getElementById('contractValidLabel'),
      contractPackageSummary: document.getElementById('contractPackageSummary'),
      exportZipBtn: document.getElementById('exportZipBtn'),
      exportWavBtn: document.getElementById('exportWavBtn'),
      exportMidiBtn: document.getElementById('exportMidiBtn'),
      exportJsonBtn: document.getElementById('exportJsonBtn'),
      manifestByteSize: document.getElementById('manifestByteSize'),
      contractJsonPreview: document.getElementById('contractJsonPreview'),

      toastRegion: document.getElementById('toastRegion'),
    };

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
        enabled: true,
        harmonyMix: 0.52,
        formantHz: 1150,
        voiceSpread: 0.65,
        warbleAmount: 0.16,
      },
      midi: {
        connected: false,
        deviceName: null,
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

    // Overdub & Transport state
    this.armedLayerIndex = 0;
    this.countInEnabled = false;
    this.tapTimestamps = [];
    this.progTimer = null;
    this.progPlayingIdx = -1;
    this.recTimer = null;
    this.recStartEpoch = 0;
    this.seedAuditioning = false;
    this.monitorEnabled = false;
    this.autoSaveTimer = null;

    // Numark / Web MIDI Learn & Built-In Playable Keyboard state
    this.midiMap = loadSavedMidiMap();
    this.midiLearnTarget = null; // 'mix' | 'formant' | 'record' | null
    this.midiBaseOctave = 3; // C3..B4 desktop / C3..B3 mobile
    this.midiHoldEnabled = false;
    this.midiStandaloneRec = false;
    this.midiSynthTimbre = 'warm-ep';
    this.activeKeyboardNotes = new Set();
    this.activeMidiNoteStarts = new Map(); // midi -> { startEpoch, velocity }
    this.midiCaptureOriginMs = 0;
    this.mobileKbQuery = window.matchMedia ? window.matchMedia('(max-width: 639px)') : null;
    this.webMidiSupported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';

    // PWA Install & Offline Lifecycle state
    this.deferredInstallPrompt = null;
    this.isStandalone =
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true;
    this.isIOS =
      /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    // Initialize Lumen 60fps Canvas Renderer
    this.lumen = new LumenRenderer(this.el.lumenCanvas);
    this.lumen.setChordMidi(this.spark.activeChord.midi);
    this.lumen.start();

    // Initialize CaptureEngine
    this.engine = new CaptureEngine({
      onTelemetry: (t) => this._handleTelemetry(t),
      onDevicesChanged: (devices) => this._renderDeviceOptions(devices),
      onStateChange: (state) => this._handleEngineState(state),
      onError: (msg) => this.showToast(msg),
      onMidiDevicesChanged: (inputs) => this._handleMidiDevices(inputs),
      onMidiEvent: (ev) => this._handleMidiEvent(ev),
    });

    this.el.studioMain.dataset.mobileView = 'capture';
    this.el.mimeSupportLabel.textContent = `Container: ${this.engine.preferredMimeType}`;

    this._initPwaLifecycle();
    this._initMidiCompatibilityNotice();
    this._bindEvents();
    this._renderLayersDeck();
    this._renderChordPads();
    this._renderProgression();
    this._renderMidiKeyboard();
    this._renderRhythmGrid();
    this._updateMemoryBudget();
    this._updateHeaderMeta();
    this._updateLyricsCount();
    this._updateContractInspector();
    this._refreshSparksVault();
  }

  _initMidiCompatibilityNotice() {
    if (!this.webMidiSupported) {
      this.el.connectMidiBtn.disabled = true;
      this.el.connectMidiBtn.textContent = 'USB MIDI Unavailable';
      this.el.midiLearnMixBtn.disabled = true;
      this.el.midiLearnFormantBtn.disabled = true;
      this.el.midiLearnRecBtn.disabled = true;
      if (this.el.hardwareSummaryMeta) {
        this.el.hardwareSummaryMeta.textContent = this.isIOS ? 'iOS: Built-In MIDI' : 'Browser: No Web MIDI';
      }
      this.el.midiStatusText.textContent = this.isIOS
        ? 'iOS Safari blocks USB Web MIDI — use the Built-In Keyboard & Touch Pads instead.'
        : 'Web MIDI is unsupported in this browser (use Chrome/Edge for Numark USB MIDI, or use Built-In Keyboard).';
    }
  }

  /* =========================================================
     PWA Offline Service Worker, Install Prompt & Connectivity
     ========================================================= */
  _initPwaLifecycle() {
    // Register native zero-dependency offline Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Silent in restricted sandbox iframes where SW registration may be blocked
      });
    }

    // Show guided install button on iOS Safari when not already installed
    if (this.isIOS && !this.isStandalone) {
      this.el.pwaInstallBtn.classList.remove('is-hidden');
      this.el.pwaInstallBtn.textContent = 'Install on iOS';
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
      this.showToast('Phaser installed for offline field recording');
    });

    const syncOnline = (notify) => {
      const offline = !navigator.onLine;
      this.el.offlineSep.classList.toggle('is-hidden', !offline);
      this.el.offlineStatusText.classList.toggle('is-hidden', !offline);
      if (notify) {
        this.showToast(
          offline
            ? 'Offline field mode active — cached engine & IndexedDB ready'
            : 'Back online'
        );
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
     Event Binding
     ========================================================= */
  _bindEvents() {
    this.el.unlockAudioBtn.addEventListener('click', () => this._ensureUnlocked(true));
    this.el.pwaInstallBtn.addEventListener('click', () => this._handlePwaInstallClick());
    this.el.closeIosSheetBtn.addEventListener('click', () => {
      this.el.iosInstallSheet.classList.add('is-hidden');
    });
    this.el.iosInstallSheet.addEventListener('click', (e) => {
      if (e.target === this.el.iosInstallSheet) {
        this.el.iosInstallSheet.classList.add('is-hidden');
      }
    });

    this.el.topNavLinks.forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        this._switchView(link.dataset.view);
      });
    });

    this.el.brandHomeLink.addEventListener('click', (e) => {
      e.preventDefault();
      this._switchView('capture');
    });

    this.el.wsTabs.forEach((tab) => {
      tab.addEventListener('click', () => this._activateWorkspacePanel(tab.dataset.panel));
    });

    this.el.mobNavBtns.forEach((btn) => {
      btn.addEventListener('click', () => this._switchView(btn.dataset.mobileView));
    });

    this.el.sparkTitleInput.addEventListener('input', () => {
      this.spark.title = this.el.sparkTitleInput.value.trim() || 'Untitled Spark';
      this.spark.updatedAt = new Date().toISOString();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    this.el.newSparkBtn.addEventListener('click', () => this._createNewSpark());

    // Transport Controls
    this.el.recordBtn.addEventListener('click', () => this._toggleRecording());
    this.el.playTakeBtn.addEventListener('click', () => this._togglePlayback());
    this.el.tapTempoBtn.addEventListener('click', () => this._handleTapBeat());
    this.el.monitorToggleBtn.addEventListener('click', () => this._toggleMonitor());

    // Overdub Count-In & Latency Offset
    this.el.countInToggleBtn.addEventListener('click', () => {
      this.countInEnabled = !this.countInEnabled;
      this.el.countInToggleBtn.setAttribute('aria-pressed', String(this.countInEnabled));
      this.el.countInToggleBtn.textContent = this.countInEnabled ? 'Count-In: 4 Beats' : 'Count-In Off';
    });

    this.el.overdubOffsetSlider.addEventListener('input', () => {
      const ms = Number(this.el.overdubOffsetSlider.value);
      this.spark.overdubOffsetMs = ms;
      this.el.overdubOffsetVal.textContent = `${ms} ms`;
      this._updateContractInspector();
    });

    const qwertyMap = {
      KeyA: 0,
      KeyW: 1,
      KeyS: 2,
      KeyE: 3,
      KeyD: 4,
      KeyF: 5,
      KeyT: 6,
      KeyG: 7,
      KeyY: 8,
      KeyH: 9,
      KeyU: 10,
      KeyJ: 11,
      KeyK: 12,
      KeyO: 13,
      KeyL: 14,
      KeyP: 15,
      Semicolon: 16,
    };

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' && tag !== 'BUTTON') {
        e.preventDefault();
        this._handleTapBeat();
        return;
      }
      if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && Object.prototype.hasOwnProperty.call(qwertyMap, e.code)) {
        const midi = (this.midiBaseOctave + 1) * 12 + qwertyMap[e.code];
        this._triggerBuiltInNoteOn(midi, 98, 'qwerty');
      }
    });

    window.addEventListener('keyup', (e) => {
      if (Object.prototype.hasOwnProperty.call(qwertyMap, e.code)) {
        const midi = (this.midiBaseOctave + 1) * 12 + qwertyMap[e.code];
        this._triggerBuiltInNoteOff(midi);
      }
    });

    // Hardware Input, Bit Depth, Key, BPM
    this.el.audioInputSelect.addEventListener('change', async () => {
      const val = this.el.audioInputSelect.value;
      const label = this.el.audioInputSelect.selectedOptions[0]?.textContent || 'Audio Input';
      try {
        await this.engine.connectInputDevice(val, label);
        this.spark.audio.inputDeviceLabel = this.engine.selectedDeviceLabel;
        this._updateContractInspector();
        this.showToast(`Input switched to ${this.engine.selectedDeviceLabel}`);
      } catch (err) {
        this.showToast(err.message);
        this.el.audioInputSelect.value = this.engine.selectedDeviceId;
      }
    });

    this.el.bitDepthSelect.addEventListener('change', () => {
      const bd = Number(this.el.bitDepthSelect.value) === 16 ? 16 : 24;
      this.spark.audio.bitDepth = bd;
      for (const layer of this.spark.layers) {
        layer.bitDepth = bd;
      }
      this._renderLayersDeck();
      this._updateHeaderMeta();
      this._updateContractInspector();
    });

    this.el.keySelect.addEventListener('change', () => {
      this.spark.key = this.el.keySelect.value;
      const chords = getKeyChords(this.spark.key);
      this.spark.activeChord = chords[0];
      this.spark.progression = [chords[0], chords[5], chords[3], chords[4]];
      this._applyActiveChord(chords[0], false);
      this._renderChordPads();
      this._renderProgression();
      this._updateHeaderMeta();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    this.el.bpmInput.addEventListener('change', () => {
      const clamped = Math.max(40, Math.min(220, Math.round(Number(this.el.bpmInput.value) || 92)));
      this.el.bpmInput.value = String(clamped);
      this.spark.bpm = clamped;
      this._updateHeaderMeta();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    // Messina Pitch-Shifted Harmonizer Controls
    this.el.harmOnBtn.addEventListener('click', () => this._setHarmonizerEnabled(true));
    this.el.harmOffBtn.addEventListener('click', () => this._setHarmonizerEnabled(false));

    this.el.harmMixSlider.addEventListener('input', () => {
      this._setHarmonyMixPct(Number(this.el.harmMixSlider.value));
    });

    this.el.formantSlider.addEventListener('input', () => {
      this._setFormantHz(Number(this.el.formantSlider.value));
    });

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

    // Numark / USB-C Web MIDI Controls & MIDI Learn
    this.el.connectMidiBtn.addEventListener('click', () => this._connectMidiHardware());
    this.el.midiLearnMixBtn.addEventListener('click', () => this._toggleMidiLearn('mix'));
    this.el.midiLearnFormantBtn.addEventListener('click', () => this._toggleMidiLearn('formant'));
    this.el.midiLearnRecBtn.addEventListener('click', () => this._toggleMidiLearn('record'));

    // Optional Procedural CC0-1.0 Seed Tone
    this.el.seedModeSelect.addEventListener('change', () => {
      this.spark.seedMode = this.el.seedModeSelect.value;
      if (this.seedAuditioning) {
        this.engine.setSeedTone({
          active: true,
          mode: this.spark.seedMode,
          freq: this.spark.activeChord.rootFreq,
        });
      }
      this._updateContractInspector();
    });

    this.el.auditionSeedBtn.addEventListener('click', () => this._toggleSeedAudition());

    // Progression & Rhythm Actions
    this.el.playProgressionBtn.addEventListener('click', () => this._toggleProgressionPlayback());
    this.el.clearProgressionBtn.addEventListener('click', () => {
      this.spark.progression = [this.spark.activeChord];
      this._renderProgression();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    // Built-In Playable MIDI Keyboard Controls
    if (this.mobileKbQuery && this.mobileKbQuery.addEventListener) {
      this.mobileKbQuery.addEventListener('change', () => this._renderMidiKeyboard());
    }

    this.el.midiOctDownBtn.addEventListener('click', () => {
      this.midiBaseOctave = Math.max(1, this.midiBaseOctave - 1);
      this._releaseAllBuiltInNotes();
      this._renderMidiKeyboard();
    });

    this.el.midiOctUpBtn.addEventListener('click', () => {
      const maxOct = this._getKeyboardOctaveCount() === 1 ? 6 : 5;
      this.midiBaseOctave = Math.min(maxOct, this.midiBaseOctave + 1);
      this._releaseAllBuiltInNotes();
      this._renderMidiKeyboard();
    });

    this.el.midiHoldBtn.addEventListener('click', () => {
      this.midiHoldEnabled = !this.midiHoldEnabled;
      this.el.midiHoldBtn.setAttribute('aria-pressed', String(this.midiHoldEnabled));
      if (!this.midiHoldEnabled) {
        this._releaseAllBuiltInNotes();
      }
    });

    this.el.midiRecToggleBtn.addEventListener('click', () => {
      this.midiStandaloneRec = !this.midiStandaloneRec;
      this.el.midiRecToggleBtn.setAttribute('aria-pressed', String(this.midiStandaloneRec));
      this.el.midiRecToggleBtn.textContent = this.midiStandaloneRec ? 'Stop MIDI' : 'Rec MIDI';
      if (this.midiStandaloneRec) {
        this.midiCaptureOriginMs = 0;
        this.showToast('MIDI capture armed — first note starts at Bar 1');
      } else {
        this._flushOpenMidiNotes();
      }
      this._updateMidiKbSummary();
    });

    this.el.midiSynthSelect.addEventListener('change', () => {
      this.midiSynthTimbre = this.el.midiSynthSelect.value;
      if (this.midiSynthTimbre === 'steer-only') {
        this.engine.releaseAllMidiSynthNotes();
      }
    });

    this.el.clearMidiNotesBtn.addEventListener('click', () => {
      this.spark.playedMidiNotes = [];
      this.midiCaptureOriginMs = 0;
      this._updateMidiKbSummary();
      this._updateContractInspector();
      this._scheduleAutoSave();
      this.showToast('Cleared captured MIDI performance');
    });

    this.el.clearRhythmBtn.addEventListener('click', () => {
      this.spark.rhythmSteps = Array(16).fill(false);
      this.spark.rhythmOnsetsMs = [];
      this.tapTimestamps = [];
      this._renderRhythmGrid();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    // Lyrics & Arrangement Notes
    this.el.lyricsTextarea.addEventListener('input', () => {
      this.spark.lyrics = this.el.lyricsTextarea.value;
      this.spark.updatedAt = new Date().toISOString();
      this._updateLyricsCount();
      this._updateContractInspector();
      this._scheduleAutoSave();
    });

    this.el.shortcutBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this._insertTextIntoLyrics(`\n${btn.dataset.marker}\n`);
      });
    });

    this.el.insertMarkerBtn.addEventListener('click', () => {
      const tc = this.el.recordTimecode.textContent || '00:00.0';
      this._insertTextIntoLyrics(`\n[${tc}] `);
    });

    // Saved Sparks Vault
    this.el.saveCurrentSparkBtn.addEventListener('click', async () => {
      await this._persistCurrentSpark(true);
    });

    // DAW Export Buttons
    this.el.topExportBtn.addEventListener('click', () => this._exportDawZip());
    this.el.exportZipBtn.addEventListener('click', () => this._exportDawZip());
    this.el.exportWavBtn.addEventListener('click', () => this._exportMixdownWav());
    this.el.exportMidiBtn.addEventListener('click', () => this._exportMidi());
    this.el.exportJsonBtn.addEventListener('click', () => this._exportJson());
    this.el.copyContractBtn.addEventListener('click', () => this._copyContractJson());
  }

  /* =========================================================
     Numark & USB-C Hardware Web MIDI Support
     ========================================================= */
  async _connectMidiHardware() {
    await this._ensureUnlocked(false);
    try {
      const inputs = await this.engine.connectMidi();
      if (inputs.length === 0) {
        this.el.midiStatusText.textContent = 'MIDI Ready · Plug in your Numark or USB MIDI controller';
        this.showToast('Web MIDI active — plug in your Numark controller to begin');
      } else {
        const names = inputs.map((i) => i.name).join(', ');
        this.showToast(`MIDI connected: ${names}`);
      }
    } catch (err) {
      this.showToast(err.message || 'Web MIDI unavailable in this browser.');
    }
  }

  _handleMidiDevices(inputs) {
    const connected = inputs.length > 0;
    const primaryName = connected ? inputs.map((i) => i.name).join(' · ') : null;
    this.spark.midi = { connected, deviceName: primaryName };
    this.el.connectMidiBtn.textContent = connected ? 'MIDI Connected' : 'Connect MIDI';
    if (this.el.hardwareSummaryMeta) {
      this.el.hardwareSummaryMeta.textContent = connected ? primaryName : 'Optional';
    }
    this.el.midiStatusText.textContent = connected
      ? `${primaryName} · Play pads/keys for live Messina chords`
      : 'MIDI Ready · No Numark / USB MIDI hardware detected';
    this._updateContractInspector();
  }

  _toggleMidiLearn(target) {
    if (!this.engine.midiConnected) {
      this._connectMidiHardware();
    }
    this.midiLearnTarget = this.midiLearnTarget === target ? null : target;
    this.el.midiLearnMixBtn.setAttribute('aria-pressed', String(this.midiLearnTarget === 'mix'));
    this.el.midiLearnFormantBtn.setAttribute('aria-pressed', String(this.midiLearnTarget === 'formant'));
    this.el.midiLearnRecBtn.setAttribute('aria-pressed', String(this.midiLearnTarget === 'record'));

    if (this.midiLearnTarget) {
      this.el.midiStatusText.textContent = `MIDI Learn active: move a knob, fader, or pad on your Numark for ${target.toUpperCase()}...`;
    }
  }

  _clearMidiLearn() {
    this.midiLearnTarget = null;
    this.el.midiLearnMixBtn.setAttribute('aria-pressed', 'false');
    this.el.midiLearnFormantBtn.setAttribute('aria-pressed', 'false');
    this.el.midiLearnRecBtn.setAttribute('aria-pressed', 'false');
  }

  _saveMidiMap() {
    try {
      localStorage.setItem(MIDI_MAP_STORAGE_KEY, JSON.stringify(this.midiMap));
    } catch {
      // ignore storage restrictions
    }
  }

  async _handleMidiEvent(ev) {
    // 1. Handle active MIDI Learn assignment
    if (this.midiLearnTarget) {
      if (this.midiLearnTarget === 'mix' && ev.kind === 'cc') {
        this.midiMap.mixCC = ev.cc;
        this._saveMidiMap();
        this._clearMidiLearn();
        this.el.midiStatusText.textContent = `Mapped CC ${ev.cc} (${ev.deviceName}) -> Messina Harmony Mix`;
        this.showToast(`Mapped CC ${ev.cc} to Harmony Mix`);
        return;
      }
      if (this.midiLearnTarget === 'formant' && ev.kind === 'cc') {
        this.midiMap.formantCC = ev.cc;
        this._saveMidiMap();
        this._clearMidiLearn();
        this.el.midiStatusText.textContent = `Mapped CC ${ev.cc} (${ev.deviceName}) -> Formant Focus`;
        this.showToast(`Mapped CC ${ev.cc} to Formant Focus`);
        return;
      }
      if (this.midiLearnTarget === 'record' && (ev.kind === 'note-on' || (ev.kind === 'cc' && ev.value > 64))) {
        this.midiMap.recordTrigger =
          ev.kind === 'note-on' ? { kind: 'note', code: ev.note } : { kind: 'cc', code: ev.cc };
        this._saveMidiMap();
        this._clearMidiLearn();
        const label = ev.kind === 'note-on' ? `Note ${ev.noteName}` : `CC ${ev.cc}`;
        this.el.midiStatusText.textContent = `Mapped ${label} (${ev.deviceName}) -> Record / Stop`;
        this.showToast(`Mapped ${label} to Record / Stop`);
        return;
      }
    }

    // 2. Check custom-mapped Record Trigger (e.g., Numark Pad / Play / Cue button)
    if (this.midiMap.recordTrigger) {
      const trig = this.midiMap.recordTrigger;
      if (
        (trig.kind === 'note' && ev.kind === 'note-on' && ev.note === trig.code) ||
        (trig.kind === 'cc' && ev.kind === 'cc' && ev.cc === trig.code && ev.value > 64)
      ) {
        await this._toggleRecording();
        return;
      }
    }

    // 3. Live Hardware MIDI Notes steer Messina, play built-in synth, and mirror on keyboard
    if (ev.kind === 'note-on' && ev.chordMidi && ev.chordFreqs) {
      await this._ensureUnlocked(false);
      this.activeKeyboardNotes.add(ev.note);
      this.engine.playMidiSynthNote(ev.note, ev.velocity || 96, this.midiSynthTimbre);
      this._recordMidiNoteStart(ev.note, ev.velocity || 96);
      this._syncKeyboardKeyHighlights();

      const chordObj = {
        roman: 'MIDI',
        symbol: `MIDI ${ev.noteName}`,
        midi: ev.chordMidi,
        freqs: ev.chordFreqs,
        rootFreq: ev.chordFreqs[0] * 2,
      };
      this._applyActiveChord(chordObj, false);
      this.el.midiStatusText.textContent = `${ev.deviceName} · ${ev.chordMidi.map(midiToNoteName).join(' · ')}`;
      return;
    }

    if (ev.kind === 'note-off') {
      if (!this.midiHoldEnabled) {
        this.activeKeyboardNotes.delete(ev.note);
        this.engine.stopMidiSynthNote(ev.note);
        this._recordMidiNoteEnd(ev.note);
        this._syncKeyboardKeyHighlights();
      }
      return;
    }

    // 4. CC Faders & Knobs (Numark Crossfader / Filter / Mod Wheel / Custom Learned CCs)
    if (ev.kind === 'cc') {
      const mixMatch =
        this.midiMap.mixCC !== null
          ? ev.cc === this.midiMap.mixCC
          : ev.cc === 8 || ev.cc === 10 || ev.cc === 14 || ev.cc === 71;
      const formantMatch =
        this.midiMap.formantCC !== null
          ? ev.cc === this.midiMap.formantCC
          : ev.cc === 1 || ev.cc === 7 || ev.cc === 21 || ev.cc === 74;

      if (mixMatch) {
        const pct = Math.round(ev.norm * 100);
        this._setHarmonyMixPct(pct);
        this.el.midiStatusText.textContent = `${ev.deviceName} · CC ${ev.cc} -> Harmony Mix ${pct}%`;
      } else if (formantMatch) {
        const hz = Math.round(450 + ev.norm * (2400 - 450));
        this._setFormantHz(hz);
        this.el.midiStatusText.textContent = `${ev.deviceName} · CC ${ev.cc} -> Formant ${(hz / 1000).toFixed(2)} kHz`;
      } else {
        this.el.midiStatusText.textContent = `${ev.deviceName} · CC ${ev.cc} (${ev.value}) — use Learn buttons to map`;
      }
      return;
    }

    // 5. Pitch Bend modulates Tape Warble expressively
    if (ev.kind === 'pitch-bend') {
      const pct = Math.min(100, Math.max(0, Math.round(16 + Math.abs(ev.norm) * 84)));
      this.el.warbleSlider.value = String(pct);
      this.el.warbleVal.textContent = `${pct}%`;
      this.spark.harmonizer.warbleAmount = pct / 100;
      this.engine.setDspParams({ warbleAmount: this.spark.harmonizer.warbleAmount });
    }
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

  /* =========================================================
     AudioContext Unlock, 4-Layer Overdub Deck & Recording
     ========================================================= */
  async _ensureUnlocked(notify = false) {
    if (this.engine.isUnlocked) {
      this.el.audioUnlockBar.classList.add('is-hidden');
      return true;
    }
    try {
      const info = await this.engine.unlockAudio();
      this.lumen.setAnalyser(this.engine.analyser);
      this.spark.audio.sampleRate = info.sampleRate;
      this.engine.setHarmonizerChord(
        this.spark.activeChord.freqs,
        this.spark.activeChord.rootFreq,
        false
      );
      this.el.audioUnlockBar.classList.add('is-hidden');
      this._updateHeaderMeta();
      this._updateContractInspector();
      if (notify) {
        this.showToast(`AudioWorklet unlocked at ${(info.sampleRate / 1000).toFixed(1)} kHz`);
      }
      return true;
    } catch (err) {
      this.showToast(err.message || 'Could not unlock Web Audio engine.');
      return false;
    }
  }

  _hasAnyRecordedLayer() {
    return this.spark.layers.some((l) => l.pcmFloat32 && l.pcmFloat32.length > 0);
  }

  _renderLayersDeck() {
    this.el.layersDeck.innerHTML = '';

    this.spark.layers.forEach((layer, idx) => {
      const row = document.createElement('div');
      row.className = 'layer-row';
      row.setAttribute('role', 'listitem');
      if (idx === this.armedLayerIndex) row.classList.add('is-armed');
      if (layer.muted) row.classList.add('is-muted');

      // Arm Button + Layer Name + Unboxed Metadata
      const armBtn = document.createElement('button');
      armBtn.type = 'button';
      armBtn.className = 'layer-arm-btn';
      armBtn.setAttribute('aria-pressed', String(idx === this.armedLayerIndex));

      const titleLine = document.createElement('span');
      titleLine.className = 'layer-title-line';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = `${idx + 1}. ${layer.name}`;
      titleLine.appendChild(nameSpan);
      if (idx === this.armedLayerIndex) {
        const armedTag = document.createElement('span');
        armedTag.className = 'layer-arm-tag';
        armedTag.textContent = 'Armed';
        titleLine.appendChild(armedTag);
      }

      const subLine = document.createElement('span');
      subLine.className = 'layer-sub-line mono-num';
      if (layer.durationMs > 0) {
        const trimNote = layer.offsetCompensatedMs > 0 ? ` · -${layer.offsetCompensatedMs}ms` : '';
        const dryNote = layer.harmonizerApplied && layer.dryPcmFloat32 ? ' · +Dry' : '';
        subLine.textContent = `${formatTimecode(layer.durationMs)} · ${layer.bitDepth}-bit${dryNote}${trimNote}`;
      } else {
        subLine.textContent = idx === 0 ? 'Lead anchor · Empty' : 'Overdub slot · Empty';
      }

      armBtn.append(titleLine, subLine);
      armBtn.addEventListener('click', () => {
        this.armedLayerIndex = idx;
        if (!this.engine.isRecording) {
          this.el.recordBtnLabel.textContent = `Rec Layer ${idx + 1}`;
        }
        this._renderLayersDeck();
      });

      // Mini Waveform Peak Strip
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
        emptyText.textContent = idx === this.armedLayerIndex ? 'Ready to record' : 'Empty';
        waveWrap.appendChild(emptyText);
      }

      // Mute / Solo / Gain / Clear Controls
      const controls = document.createElement('div');
      controls.className = 'layer-controls';

      const muteBtn = document.createElement('button');
      muteBtn.type = 'button';
      muteBtn.className = `layer-mini-btn${layer.muted ? ' is-mute-on' : ''}`;
      muteBtn.textContent = 'M';
      muteBtn.title = `Mute Layer ${idx + 1}`;
      muteBtn.setAttribute('aria-pressed', String(layer.muted));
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
      soloBtn.setAttribute('aria-pressed', String(layer.solo));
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

      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'layer-mini-btn';
      clearBtn.textContent = '×';
      clearBtn.title = `Clear Layer ${idx + 1}`;
      clearBtn.disabled = layer.durationMs === 0;
      clearBtn.addEventListener('click', () => {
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
        this.showToast(`Cleared Layer ${idx + 1} (${layer.name})`);
      });

      controls.append(muteBtn, soloBtn, gainSlider, clearBtn);
      row.append(armBtn, waveWrap, controls);
      this.el.layersDeck.appendChild(row);
    });

    this.el.playTakeBtn.disabled = !this._hasAnyRecordedLayer();
    if (!this.engine.isRecording && !this.engine.isCountingIn) {
      this.el.recordBtnLabel.textContent = `Rec Layer ${this.armedLayerIndex + 1}`;
    }
  }

  _handleEngineState(state) {
    if (state.unlocked) {
      this.el.audioUnlockBar.classList.add('is-hidden');
    }
    if (typeof state.recording === 'boolean') {
      this.lumen.setRecording(state.recording);
      this.el.lumenStage.classList.toggle('is-recording', state.recording);
      this.el.recordBtn.setAttribute('aria-pressed', String(state.recording));
      this.el.recordBtnLabel.textContent = state.recording
        ? `Stop L${this.armedLayerIndex + 1}`
        : `Rec Layer ${this.armedLayerIndex + 1}`;
    }
  }

  _handleTelemetry(t) {
    this.lumen.pushTelemetry(t);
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

  async _toggleRecording() {
    // Allow cancelling an active count-in cleanly
    if (this.engine.isCountingIn) {
      this.engine.cancelCountIn();
      this.el.recordBtnLabel.textContent = `Rec Layer ${this.armedLayerIndex + 1}`;
      this.showToast('Count-in cancelled');
      return;
    }

    if (this.engine.isRecording) {
      clearInterval(this.recTimer);
      this.recTimer = null;
      this._flushOpenMidiNotes();

      if (this.engine.selectedDeviceId === 'seed-voice' && !this.seedAuditioning) {
        this.engine.setSeedTone({ active: false });
      }

      const otherLayersExist = this.spark.layers.some(
        (l) => l.index !== this.armedLayerIndex && l.pcmFloat32 && l.pcmFloat32.length > 0
      );

      const result = await this.engine.stopRecording({
        overdubOffsetMs: this.spark.overdubOffsetMs,
        isOverdub: otherLayersExist,
      });

      if (!result || result.pcmData.length === 0) {
        this._updateMidiKbSummary();
        this.showToast('No audio samples captured.');
        return;
      }

      const bitDepth = Number(this.el.bitDepthSelect.value) === 16 ? 16 : 24;
      const targetLayer = this.spark.layers[this.armedLayerIndex];
      targetLayer.pcmFloat32 = result.pcmData;
      // Store parallel raw dry safety stem when Messina harmonizer is active
      targetLayer.dryPcmFloat32 =
        this.spark.harmonizer.enabled && result.dryPcmData && result.dryPcmData.length > 0
          ? result.dryPcmData
          : null;
      targetLayer.sampleRate = result.sampleRate;
      targetLayer.bitDepth = bitDepth;
      targetLayer.durationMs = result.durationMs;
      targetLayer.harmonizerApplied = this.spark.harmonizer.enabled;
      targetLayer.offsetCompensatedMs = result.offsetCompensatedMs;
      targetLayer.peaks = computePeakEnvelope(result.pcmData, 28);

      this.spark.audio = {
        sampleRate: result.sampleRate,
        bitDepth,
        channels: 1,
        durationMs: Math.max(...this.spark.layers.map((l) => l.durationMs || 0)),
        mimeType: result.mimeType,
        inputDeviceLabel: result.inputDeviceLabel,
      };
      if (result.hummedNotes.length > 0) {
        this.spark.hummedNotes = result.hummedNotes;
      }
      this.spark.updatedAt = new Date().toISOString();

      this.el.recordTimecode.textContent = formatTimecode(result.durationMs);
      this._renderLayersDeck();
      this._updateMemoryBudget();
      this._updateMidiKbSummary();
      this._updateHeaderMeta();
      this._updateContractInspector();
      await this._persistCurrentSpark(false);

      const dryNote = targetLayer.dryPcmFloat32 ? ' + dry safety stem' : '';
      const melodySummary =
        result.hummedNotes.length > 0 ? ` · ${result.hummedNotes.length} YIN notes` : '';
      this.showToast(
        `Layer ${this.armedLayerIndex + 1} captured (${formatTimecode(result.durationMs)}${dryNote})${melodySummary}`
      );
      return;
    }

    const ok = await this._ensureUnlocked(false);
    if (!ok) return;

    this.engine.stopPlayback();
    this.el.playTakeLabel.textContent = 'Play Mix';

    if (this.countInEnabled) {
      this.el.recordBtnLabel.textContent = 'Count-In...';
      const completed = await this.engine.playCountIn(this.spark.bpm, (beat) => {
        this.lumen.triggerCountInBeat(beat);
        this.el.recordBtnLabel.textContent = `Count ${beat}/4`;
      });
      if (!completed) return;
    }

    this.el.recordTimecode.textContent = '00:00.0';

    try {
      const startInfo = await this.engine.startRecording({
        backingLayers: this.spark.layers,
        armedIndex: this.armedLayerIndex,
      });
      this.recStartEpoch = startInfo?.recordStartMs || performance.now();
      this._updateMidiKbSummary();
      this.recTimer = setInterval(() => {
        this.el.recordTimecode.textContent = formatTimecode(Math.max(0, performance.now() - this.recStartEpoch));
      }, 80);
    } catch (err) {
      this.showToast(err.message || 'Unable to start recording.');
    }
  }

  async _togglePlayback() {
    if (this.engine.isPlaying) {
      this.engine.stopPlayback();
      this.el.playTakeLabel.textContent = 'Play Mix';
      return;
    }
    if (!this._hasAnyRecordedLayer()) {
      this.showToast('Record at least one layer first to play the mix.');
      return;
    }
    await this._ensureUnlocked(false);
    this.el.playTakeLabel.textContent = 'Stop Mix';
    await this.engine.playLayers(this.spark.layers, {
      onEnded: () => {
        this.el.playTakeLabel.textContent = 'Play Mix';
      },
    });
  }

  async _toggleMonitor() {
    const ok = await this._ensureUnlocked(false);
    if (!ok) return;

    this.monitorEnabled = !this.monitorEnabled;
    if (this.monitorEnabled && this.engine.selectedDeviceId !== 'seed-voice' && !this.engine.mediaStream) {
      try {
        await this.engine.connectInputDevice(this.el.audioInputSelect.value);
      } catch (err) {
        this.showToast(err.message);
      }
    }
    this.engine.setDspParams({ monitorEnabled: this.monitorEnabled });
    this.el.monitorToggleBtn.setAttribute('aria-pressed', String(this.monitorEnabled));
    this.el.monitorBtnLabel.textContent = this.monitorEnabled ? 'Monitor On' : 'Monitor Off';
  }

  _setHarmonizerEnabled(enabled) {
    this.spark.harmonizer.enabled = enabled;
    this.el.harmOnBtn.classList.toggle('is-active', enabled);
    this.el.harmOffBtn.classList.toggle('is-active', !enabled);
    this.lumen.setHarmonizerEnabled(enabled);
    this.engine.setDspParams({ harmonizerEnabled: enabled });
    this._updateContractInspector();
  }

  async _toggleSeedAudition() {
    const ok = await this._ensureUnlocked(false);
    if (!ok) return;

    this.seedAuditioning = !this.seedAuditioning;
    this.spark.seedMode = this.el.seedModeSelect.value;
    if (this.seedAuditioning) {
      this.spark.seedUsed = true;
    }

    this.engine.setSeedTone({
      active: this.seedAuditioning,
      mode: this.spark.seedMode,
      freq: this.spark.activeChord.rootFreq,
    });
    this.el.auditionSeedBtn.setAttribute('aria-pressed', String(this.seedAuditioning));
    this.el.auditionSeedBtn.textContent = this.seedAuditioning ? 'Stop Seed' : 'Audition';
    this._updateContractInspector();
  }

  /* =========================================================
     Tap Tempo, Chord Pads, Rhythm Grid & Lyrics
     ========================================================= */
  _handleTapBeat() {
    const now = performance.now();
    this.lumen.triggerTapPulse();

    this.el.tapTempoBtn.classList.add('is-flash');
    setTimeout(() => this.el.tapTempoBtn.classList.remove('is-flash'), 120);

    if (this.tapTimestamps.length && now - this.tapTimestamps[this.tapTimestamps.length - 1] > 2400) {
      this.tapTimestamps = [];
    }
    this.tapTimestamps.push(now);
    if (this.tapTimestamps.length > 8) this.tapTimestamps.shift();

    if (this.tapTimestamps.length >= 2) {
      let sumDelta = 0;
      for (let i = 1; i < this.tapTimestamps.length; i++) {
        sumDelta += this.tapTimestamps[i] - this.tapTimestamps[i - 1];
      }
      const avgMs = sumDelta / (this.tapTimestamps.length - 1);
      const bpm = Math.max(40, Math.min(220, Math.round(60000 / avgMs)));
      this.spark.bpm = bpm;
      this.el.bpmInput.value = String(bpm);
      this._updateHeaderMeta();
    }

    const baseMs = this.tapTimestamps[0] || now;
    const relMs = Math.round(now - baseMs);
    this.spark.rhythmOnsetsMs.push(relMs);
    if (this.spark.rhythmOnsetsMs.length > 64) this.spark.rhythmOnsetsMs.shift();

    const stepMs = 60000 / this.spark.bpm / 4;
    const stepIdx = Math.round(relMs / stepMs) % 16;
    this.spark.rhythmSteps[stepIdx] = true;

    this._renderRhythmGrid();
    this._updateContractInspector();
    this._scheduleAutoSave();
  }

  _renderChordPads() {
    const chords = getKeyChords(this.spark.key);
    this.el.chordPadGrid.innerHTML = '';

    chords.forEach((chord) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chord-pad';
      if (this.spark.activeChord && this.spark.activeChord.symbol === chord.symbol) {
        btn.classList.add('is-selected');
      }

      const romanEl = document.createElement('span');
      romanEl.className = 'chord-pad-roman mono-num';
      romanEl.textContent = chord.roman;

      const symEl = document.createElement('span');
      symEl.className = 'chord-pad-symbol';
      symEl.textContent = chord.symbol;

      btn.append(romanEl, symEl);
      btn.addEventListener('click', async () => {
        await this._ensureUnlocked(false);
        this._applyActiveChord(chord, true);
        if (this.spark.progression.length < 16) {
          this.spark.progression.push(chord);
        }
        this._renderChordPads();
        this._renderProgression();
        this._updateContractInspector();
        this._scheduleAutoSave();
      });

      this.el.chordPadGrid.appendChild(btn);
    });
  }

  _applyActiveChord(chord, pulseAudio = true) {
    this.spark.activeChord = chord;
    this.el.activeChordDisplay.textContent = chord.symbol;
    this.el.activeVoicesDisplay.textContent = chord.midi.map(midiToNoteName).join(' · ');
    this.lumen.setChordMidi(chord.midi);
    this.engine.setHarmonizerChord(chord.freqs, chord.rootFreq, pulseAudio);
  }

  _renderProgression() {
    this.el.progressionStrip.innerHTML = '';
    if (!this.spark.progression.length) {
      const hint = document.createElement('span');
      hint.className = 'rhythm-caption';
      hint.textContent = 'Tap any chord pad above to build your progression.';
      this.el.progressionStrip.appendChild(hint);
      return;
    }

    this.spark.progression.forEach((chord, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'prog-step-btn';
      if (idx === this.progPlayingIdx) btn.classList.add('is-playing');
      btn.title = 'Click to remove chord from progression';

      const sym = document.createElement('span');
      sym.textContent = chord.symbol;
      const x = document.createElement('span');
      x.className = 'prog-step-remove';
      x.textContent = '×';
      x.setAttribute('aria-hidden', 'true');

      btn.append(sym, x);
      btn.addEventListener('click', () => {
        this.spark.progression.splice(idx, 1);
        this._renderProgression();
        this._updateContractInspector();
        this._scheduleAutoSave();
      });

      this.el.progressionStrip.appendChild(btn);
    });
  }

  async _toggleProgressionPlayback() {
    if (this.progTimer) {
      clearInterval(this.progTimer);
      this.progTimer = null;
      this.progPlayingIdx = -1;
      this.el.playProgressionBtn.textContent = 'Play Chords';
      this._renderProgression();
      return;
    }

    if (!this.spark.progression.length) {
      this.showToast('Add at least one chord pad to play the progression.');
      return;
    }

    const ok = await this._ensureUnlocked(false);
    if (!ok) return;

    this.el.playProgressionBtn.textContent = 'Stop Chords';
    const barMs = Math.max(800, Math.round((60000 / this.spark.bpm) * 2));
    let idx = 0;

    const step = () => {
      const chord = this.spark.progression[idx % this.spark.progression.length];
      this.progPlayingIdx = idx % this.spark.progression.length;
      this._applyActiveChord(chord, true);
      this._renderChordPads();
      this._renderProgression();
      idx++;
    };

    step();
    this.progTimer = setInterval(step, barMs);
  }

  /* =========================================================
     Built-In Playable MIDI Keyboard (1-Oct Mobile / 2-Oct Desktop)
     ========================================================= */
  _getKeyboardOctaveCount() {
    return this.mobileKbQuery && this.mobileKbQuery.matches ? 1 : 2;
  }

  _renderMidiKeyboard() {
    const kb = this.el.midiKeyboard;
    if (!kb) return;
    kb.innerHTML = '';

    const octaveCount = this._getKeyboardOctaveCount();
    kb.classList.toggle('is-one-octave', octaveCount === 1);
    if (octaveCount === 2 && this.midiBaseOctave > 5) {
      this.midiBaseOctave = 5;
    }

    const startMidi = (this.midiBaseOctave + 1) * 12; // C of baseOctave (e.g. C3 = 48)
    const endMidi = startMidi + octaveCount * 12 - 1;
    this.el.midiKbRangeLabel.textContent = `${midiToNoteName(startMidi)}–${midiToNoteName(endMidi)}`;

    const whiteOffsets = [0, 2, 4, 5, 7, 9, 11];
    const blackDefs = [
      { offset: 1, boundary: 1 }, // C#
      { offset: 3, boundary: 2 }, // D#
      { offset: 6, boundary: 4 }, // F#
      { offset: 8, boundary: 5 }, // G#
      { offset: 10, boundary: 6 }, // A#
    ];

    const bindKeyEvents = (btn, midi) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (btn.setPointerCapture) {
          try {
            btn.setPointerCapture(e.pointerId);
          } catch {
            // ignore synthetic events
          }
        }
        this._triggerBuiltInNoteOn(midi, 100, 'touch');
      });

      const release = (e) => {
        e.preventDefault();
        this._triggerBuiltInNoteOff(midi);
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
    };

    const totalWhites = octaveCount * 7;
    for (let oct = 0; oct < octaveCount; oct++) {
      for (const semi of whiteOffsets) {
        const midi = startMidi + oct * 12 + semi;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'midi-key-white';
        btn.dataset.midi = String(midi);
        btn.setAttribute('aria-label', `Play ${midiToNoteName(midi)}`);
        btn.textContent = semi === 0 || octaveCount === 1 ? midiToNoteName(midi) : '';
        bindKeyEvents(btn, midi);
        kb.appendChild(btn);
      }
    }

    const whiteWidthPct = 100 / totalWhites;
    for (let oct = 0; oct < octaveCount; oct++) {
      for (const b of blackDefs) {
        const midi = startMidi + oct * 12 + b.offset;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'midi-key-black';
        btn.dataset.midi = String(midi);
        btn.style.left = `${(oct * 7 + b.boundary) * whiteWidthPct}%`;
        btn.setAttribute('aria-label', `Play ${midiToNoteName(midi)}`);
        bindKeyEvents(btn, midi);
        kb.appendChild(btn);
      }
    }

    this._syncKeyboardKeyHighlights();
    this._updateMidiKbSummary();
  }

  async _triggerBuiltInNoteOn(midi, velocity = 98, source = 'touch') {
    await this._ensureUnlocked(false);

    // When Hold is active and user taps an already-held key, toggle that note off
    if (this.midiHoldEnabled && source === 'touch' && this.activeKeyboardNotes.has(midi)) {
      this.activeKeyboardNotes.delete(midi);
      this.engine.stopMidiSynthNote(midi);
      this._recordMidiNoteEnd(midi);
      this._syncKeyboardKeyHighlights();
      this._updateMessinaFromActiveKeys();
      return;
    }

    this.activeKeyboardNotes.add(midi);
    this.engine.playMidiSynthNote(midi, velocity, this.midiSynthTimbre);
    this._recordMidiNoteStart(midi, velocity);
    this._syncKeyboardKeyHighlights();
    this._updateMessinaFromActiveKeys();
  }

  _triggerBuiltInNoteOff(midi) {
    if (this.midiHoldEnabled) return;
    if (!this.activeKeyboardNotes.has(midi)) return;
    this.activeKeyboardNotes.delete(midi);
    this.engine.stopMidiSynthNote(midi);
    this._recordMidiNoteEnd(midi);
    this._syncKeyboardKeyHighlights();
    this._updateMidiKbSummary();
  }

  _releaseAllBuiltInNotes() {
    this._flushOpenMidiNotes();
    this.activeKeyboardNotes.clear();
    this.engine.releaseAllMidiSynthNotes();
    this._syncKeyboardKeyHighlights();
    this._updateMidiKbSummary();
  }

  _flushOpenMidiNotes() {
    for (const midi of Array.from(this.activeMidiNoteStarts.keys())) {
      this._recordMidiNoteEnd(midi);
    }
  }

  _updateMessinaFromActiveKeys() {
    const chordMidi = buildFourVoiceMidiFromHeld(this.activeKeyboardNotes);
    if (!chordMidi) return;
    const freqs = chordMidi.map(midiToFreq);
    const label =
      this.activeKeyboardNotes.size === 1
        ? `Key ${midiToNoteName(chordMidi[0])}`
        : `Custom (${this.activeKeyboardNotes.size}n)`;
    const chordObj = {
      roman: 'KEY',
      symbol: label,
      midi: chordMidi,
      freqs,
      rootFreq: freqs[0] * 2,
    };
    this._applyActiveChord(chordObj, false);
    this._updateMidiKbSummary();
  }

  _syncKeyboardKeyHighlights() {
    if (!this.el.midiKeyboard) return;
    const keys = this.el.midiKeyboard.querySelectorAll('[data-midi]');
    keys.forEach((el) => {
      const m = Number(el.dataset.midi);
      el.classList.toggle('is-active', this.activeKeyboardNotes.has(m));
    });
  }

  _isMidiCaptureActive() {
    return Boolean(this.engine.isRecording || this.midiStandaloneRec);
  }

  _recordMidiNoteStart(midi, velocity) {
    if (!this._isMidiCaptureActive()) return;
    const now = performance.now();
    if (this.engine.isRecording) {
      this.activeMidiNoteStarts.set(midi, { startEpoch: now, originEpoch: this.recStartEpoch, velocity });
    } else {
      if (!this.midiCaptureOriginMs) {
        this.midiCaptureOriginMs = now;
      }
      this.activeMidiNoteStarts.set(midi, { startEpoch: now, originEpoch: this.midiCaptureOriginMs, velocity });
    }
  }

  _recordMidiNoteEnd(midi) {
    const entry = this.activeMidiNoteStarts.get(midi);
    if (!entry) return;
    this.activeMidiNoteStarts.delete(midi);

    const origin = entry.originEpoch || entry.startEpoch;
    const startMs = Math.max(0, Math.round(entry.startEpoch - origin));
    const durationMs = Math.max(80, Math.round(performance.now() - entry.startEpoch));

    if (!Array.isArray(this.spark.playedMidiNotes)) {
      this.spark.playedMidiNotes = [];
    }
    this.spark.playedMidiNotes.push({
      midi,
      startMs,
      durationMs,
      velocity: entry.velocity || 96,
    });
    if (this.spark.playedMidiNotes.length > 512) {
      this.spark.playedMidiNotes.shift();
    }
    this._updateMidiKbSummary();
    this._updateContractInspector();
    this._scheduleAutoSave();
  }

  _updateMidiKbSummary() {
    if (!this.el.midiKbSummary) return;
    const count = (this.spark.playedMidiNotes || []).length;
    const held = Array.from(this.activeKeyboardNotes)
      .sort((a, b) => a - b)
      .map(midiToNoteName);
    const modeLabel = this.engine.isRecording
      ? 'Recording MIDI (locked to audio take)'
      : this.midiStandaloneRec
        ? 'Recording MIDI (Bar 1)'
        : 'Free play (Rec or Rec MIDI to capture)';
    const prefix = held.length ? `Held: ${held.join(' · ')}` : modeLabel;
    this.el.midiKbSummary.textContent = `${prefix} · ${count} ${count === 1 ? 'note' : 'notes'}`;
  }

  _updateMemoryBudget() {
    if (!this.el.memoryBudgetText) return;
    const mem = estimateSessionMemory(this.spark.layers);
    const mb = (mem.totalBytes / (1024 * 1024)).toFixed(1);
    const mins = (mem.totalDurationMs / 60000).toFixed(1);
    this.el.memoryBudgetText.textContent = mem.nearLimit
      ? `${mb} MB RAM · ${mins}m (export soon)`
      : `${mb} MB RAM`;
    this.el.memoryBudgetText.classList.toggle('is-warn', mem.nearLimit);
    if (mem.nearLimit && !this._memoryWarned) {
      this._memoryWarned = true;
      this.showToast('Session PCM memory is high for mobile Safari — export your DAW pack soon.');
    }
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
      stepBtn.setAttribute('aria-label', `Step ${idx + 1} ${isHit ? 'active' : 'empty'}`);
      stepBtn.addEventListener('click', () => {
        this.spark.rhythmSteps[idx] = !this.spark.rhythmSteps[idx];
        this._renderRhythmGrid();
        this._updateContractInspector();
        this._scheduleAutoSave();
      });
      this.el.rhythmGrid.appendChild(stepBtn);
    });

    const tapCount = this.spark.rhythmOnsetsMs.length;
    this.el.rhythmSummary.textContent = `${hitCount}/16 grid steps active · ${tapCount} live taps captured`;
  }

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

  _updateContractInspector() {
    const manifest = buildSessionManifest(this.spark);
    const validation = validateSessionManifest(manifest);
    const pretty = JSON.stringify(manifest, null, 2);

    this.el.contractJsonPreview.textContent = pretty;
    this.el.manifestByteSize.textContent = formatBytes(new TextEncoder().encode(pretty).length);

    this.el.contractValidLabel.textContent = validation.valid
      ? 'Schema Valid (v1.1.0)'
      : `Invalid (${validation.errors[0]})`;
    this.el.contractValidLabel.classList.toggle('is-invalid', !validation.valid);
    this.el.contractPackageSummary.textContent = `${validation.artifactCount} files in DAW bundle`;
  }

  /* =========================================================
     IndexedDB v2 Vault (4-Layer Multi-Stem Persistence)
     ========================================================= */
  _scheduleAutoSave() {
    clearTimeout(this.autoSaveTimer);
    this.el.autoSaveStatus.textContent = 'Saving locally...';
    this.autoSaveTimer = setTimeout(() => {
      this._persistCurrentSpark(false);
    }, 850);
  }

  async _persistCurrentSpark(notify = false) {
    try {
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
        layers: serializableLayers,
      };
      await this.store.saveSpark(record);
      this.el.autoSaveStatus.textContent = 'Saved in IndexedDB';
      await this._refreshSparksVault();
      if (notify) {
        this.showToast(`Saved "${this.spark.title}" to offline IndexedDB vault`);
      }
    } catch (err) {
      this.el.autoSaveStatus.textContent = 'Local save unavailable';
      if (notify) this.showToast(`Save failed: ${err.message}`);
    }
  }

  async _refreshSparksVault() {
    const sparks = await this.store.listSparks();
    this.el.sparkCountBadge.textContent = String(sparks.length);
    this.el.takesList.innerHTML = '';

    if (!sparks.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No sparks saved yet. Record a layer or click "Save Spark" to store locally.';
      this.el.takesList.appendChild(empty);
      return;
    }

    for (const item of sparks) {
      const row = document.createElement('div');
      row.className = 'take-row';

      const info = document.createElement('div');
      info.className = 'take-info';

      const title = document.createElement('h3');
      title.className = 'take-title';
      title.textContent = item.title || 'Untitled Spark';

      const meta = document.createElement('div');
      meta.className = 'take-meta mono-num';
      const activeLayerCount = Array.isArray(item.layers)
        ? item.layers.filter((l) => l.durationMs > 0).length
        : item.audio?.durationMs > 0
          ? 1
          : 0;
      const stemText =
        activeLayerCount > 0 ? `${activeLayerCount} ${activeLayerCount === 1 ? 'layer' : 'layers'}` : 'Notes/Chords';
      meta.textContent = `${item.key} · ${item.bpm} BPM · ${stemText}`;

      info.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'take-actions';

      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn-text';
      loadBtn.textContent = 'Load';
      loadBtn.addEventListener('click', () => this._loadSparkFromVault(item.id));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-text';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        await this.store.deleteSpark(item.id);
        await this._refreshSparksVault();
        this.showToast(`Deleted "${item.title}"`);
      });

      actions.append(loadBtn, delBtn);
      row.append(info, actions);
      this.el.takesList.appendChild(row);
    }
  }

  async _loadSparkFromVault(id) {
    const record = await this.store.getSpark(id);
    if (!record) return;

    this.engine.stopPlayback();
    this.el.playTakeLabel.textContent = 'Play Mix';

    const bitDepth = record.audio?.bitDepth || 24;
    const sampleRate = record.audio?.sampleRate || 48000;
    const restoredLayers = createEmptyLayers(sampleRate, bitDepth);

    // Phase 2 multi-layer record restoration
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
          if (dest.peaks.length === 0) dest.peaks = computePeakEnvelope(decoded.samples, 28);
        }
        if (src.dryWavBlob) {
          const dryAb = await src.dryWavBlob.arrayBuffer();
          const decodedDry = decodeWavToFloat32(dryAb);
          dest.dryPcmFloat32 = decodedDry.samples;
        }
      }
    } else if (record.wavBlob) {
      // Backward-compatible Phase 1 single-take restoration into Layer 1
      const ab = await record.wavBlob.arrayBuffer();
      const decoded = decodeWavToFloat32(ab);
      restoredLayers[0].pcmFloat32 = decoded.samples;
      restoredLayers[0].sampleRate = decoded.sampleRate;
      restoredLayers[0].bitDepth = decoded.bitDepth;
      restoredLayers[0].durationMs = record.audio?.durationMs || 0;
      restoredLayers[0].peaks = computePeakEnvelope(decoded.samples, 28);
    }

    const { wavBlob: _legacy, layers: _rawLayers, ...sparkMeta } = record;
    this.spark = {
      ...sparkMeta,
      overdubOffsetMs: record.overdubOffsetMs ?? 35,
      midi: this.spark.midi,
      layers: restoredLayers,
    };

    this._memoryWarned = false;
    this.el.sparkTitleInput.value = this.spark.title;
    this.el.keySelect.value = this.spark.key;
    this.el.bpmInput.value = String(this.spark.bpm);
    this.el.bitDepthSelect.value = String(this.spark.audio?.bitDepth || 24);
    this.el.overdubOffsetSlider.value = String(this.spark.overdubOffsetMs);
    this.el.overdubOffsetVal.textContent = `${this.spark.overdubOffsetMs} ms`;
    this.el.lyricsTextarea.value = this.spark.lyrics || '';
    this.el.recordTimecode.textContent = formatTimecode(this.spark.audio?.durationMs || 0);

    if (this.spark.activeChord) {
      this._applyActiveChord(this.spark.activeChord, false);
    }
    this._renderLayersDeck();
    this._renderChordPads();
    this._renderProgression();
    this._renderMidiKeyboard();
    this._renderRhythmGrid();
    this._updateMemoryBudget();
    this._updateHeaderMeta();
    this._updateLyricsCount();
    this._updateContractInspector();
    this.showToast(`Loaded "${this.spark.title}"`);
  }

  _createNewSpark() {
    this.engine.stopPlayback();
    this.el.playTakeLabel.textContent = 'Play Mix';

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
      harmonizer: { ...this.spark.harmonizer },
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

    this.armedLayerIndex = 0;
    this.midiCaptureOriginMs = 0;
    this._memoryWarned = false;
    this._releaseAllBuiltInNotes();
    this.el.sparkTitleInput.value = this.spark.title;
    this.el.lyricsTextarea.value = '';
    this.el.recordTimecode.textContent = '00:00.0';

    this._applyActiveChord(chords[0], false);
    this._renderLayersDeck();
    this._renderChordPads();
    this._renderProgression();
    this._renderMidiKeyboard();
    this._renderRhythmGrid();
    this._updateMemoryBudget();
    this._updateHeaderMeta();
    this._updateLyricsCount();
    this._updateContractInspector();
    this.showToast('Started a fresh 4-layer musical spark');
  }

  /* =========================================================
     Multi-Stem Lossless DAW Export Handlers (Contract v1.1.0)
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
      {
        path: `midi/${slug}_chords.mid`,
        data: buildChordsMidiBytes(this.spark.progression, this.spark.bpm),
      },
      { path: `notes/${slug}_lyrics.txt`, data: buildDawNotesText(manifest) },
    ];

    // Add aligned mixdown WAV + every recorded layer (and parallel dry safety stems) encoded on-the-fly
    const mixdown = renderMixdownPcm(this.spark.layers, this.spark.audio.sampleRate);
    if (mixdown.samples.length > 0) {
      const mixWav = encodePcmToWav(mixdown.samples, mixdown.sampleRate, bitDepth);
      files.push({ path: `audio/${slug}_mixdown.wav`, data: mixWav });
    }

    for (const layer of this.spark.layers) {
      if (layer.pcmFloat32 && layer.pcmFloat32.length > 0) {
        const layerWav = encodePcmToWav(layer.pcmFloat32, layer.sampleRate || this.spark.audio.sampleRate, bitDepth);
        files.push({ path: `audio/${slug}_layer_${layer.index + 1}.wav`, data: layerWav });

        if (layer.harmonizerApplied && layer.dryPcmFloat32 && layer.dryPcmFloat32.length > 0) {
          const dryWav = encodePcmToWav(
            layer.dryPcmFloat32,
            layer.sampleRate || this.spark.audio.sampleRate,
            bitDepth
          );
          files.push({ path: `audio/${slug}_layer_${layer.index + 1}_dry.wav`, data: dryWav });
        }
      }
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
    this.showToast(`Exported multi-stem DAW pack (${files.length} files · ${formatBytes(zipBlob.size)})`);
  }

  _exportMixdownWav() {
    const mixdown = renderMixdownPcm(this.spark.layers, this.spark.audio.sampleRate);
    if (mixdown.samples.length === 0) {
      this.showToast('Record at least one layer first to export lossless mixdown WAV.');
      return;
    }
    const slug = slugifyTitle(this.spark.title);
    const bd = this.spark.audio.bitDepth || 24;
    const wavBytes = encodePcmToWav(mixdown.samples, mixdown.sampleRate, bd);
    const blob = new Blob([wavBytes], { type: 'audio/wav' });
    this._triggerDownload(blob, `${slug}_mixdown_${bd}bit.wav`);
    this.showToast(`Downloaded ${bd}-bit lossless mixdown PCM WAV`);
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
    const blob = new Blob([midiBytes], { type: 'audio/midi' });
    this._triggerDownload(blob, `${slug}_${suffix}.mid`);
    this.showToast(`Downloaded ${suffix} Standard MIDI file (.mid)`);
  }

  _exportJson() {
    const manifest = buildSessionManifest(this.spark);
    const slug = slugifyTitle(this.spark.title);
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    this._triggerDownload(blob, `${slug}.phaser.json`);
    this.showToast('Downloaded Contract v1.1.0 manifest JSON');
  }

  async _copyContractJson() {
    const text = this.el.contractJsonPreview.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      this.showToast('Copied Contract v1.1.0 JSON to clipboard');
    } catch {
      this.showToast('Clipboard permission unavailable — use Contract JSON download.');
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

  _switchView(view) {
    this.el.studioMain.dataset.mobileView = view;

    this.el.topNavLinks.forEach((l) => {
      l.classList.toggle('is-active', l.dataset.view === view);
    });
    this.el.mobNavBtns.forEach((b) => {
      b.classList.toggle('is-active', b.dataset.mobileView === view);
    });

    if (view !== 'capture') {
      this._activateWorkspacePanel(view);
    }
  }

  _activateWorkspacePanel(panelId) {
    const targetId = `${panelId}-panel`;
    this.el.wsTabs.forEach((t) => {
      const active = t.dataset.panel === panelId;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    this.el.wsPanels.forEach((p) => {
      p.classList.toggle('is-active', p.id === targetId);
    });
  }

  showToast(message) {
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = message;
    this.el.toastRegion.appendChild(item);
    setTimeout(() => {
      item.remove();
    }, 3400);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PhaserApp();
});

```

## File: `public/manifest.webmanifest`

```json
{
  "id": "/",
  "name": "Phaser — Mobile Audio Capture & Pre-DAW Sketchpad",
  "short_name": "Phaser",
  "description": "Human-first offline mobile audio capture and 4-layer pre-DAW sketchpad with pitch-shifted Messina vocal harmonization and lossless DAW export.",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait-primary",
  "background_color": "#0e0f12",
  "theme_color": "#0e0f12",
  "categories": ["music", "productivity", "utilities"],
  "icons": [
    {
      "src": "/pwa-192x192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/pwa-512x512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/pwa-maskable-512x512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ]
}

```

## File: `public/sw.js`

```javascript
/**
 * Phaser — Zero-Dependency Offline Field Service Worker (sw.js)
 * Precaches the complete vanilla HTML, CSS, ES modules, AudioWorklet, and PWA icons
 * so field recording works reliably with zero cellular or Wi-Fi signal.
 */

const CACHE_NAME = 'phaser-field-v2.1.0';
const FONT_CACHE = 'phaser-fonts-v1';

const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/css/styles.css',
  '/js/app.js',
  '/js/capture-engine.js',
  '/js/dsp-worklet.js',
  '/js/lumen-renderer.js',
  '/js/data-contract.js',
  '/icon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== FONT_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Cache-first for Google Fonts stylesheets & font files
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then((cache) =>
        cache.match(req).then(
          (cached) =>
            cached ||
            fetch(req)
              .then((res) => {
                if (res && (res.status === 200 || res.type === 'opaque')) {
                  cache.put(req, res.clone());
                }
                return res;
              })
              .catch(() => cached)
        )
      )
    );
    return;
  }

  // Same-origin app shell & AudioWorklet assets: Cache-first with background refresh
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          return cached;
        }
        return networkPromise.then((res) => res || caches.match('/index.html'));
      })
    );
  }
});

```
