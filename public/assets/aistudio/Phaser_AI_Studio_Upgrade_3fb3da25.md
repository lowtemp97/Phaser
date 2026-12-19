# Phaser — Unified Creative Workspace

## Mission
Upgrade the existing AI Studio Phaser app in place. Preserve its professional mobile-first recording experience while restoring the playful, expressive MIDI capabilities of earlier Phaser builds. Phaser is a human-first pre-DAW creative instrument, not a full DAW or an autonomous song generator.

## Implementation rules
- Inspect the current project first; reuse its framework, audio engine, components, styling and storage. Do not restart or rewrite working systems unnecessarily.
- Preserve four-layer overdubs, dry recordings, chord tools, lyrics, Sparks, WAV/MIDI/ZIP export and existing session compatibility.
- Use targeted edits, minimal dependencies and concise output. Never replace working audio with simulated UI. Do not claim untested functionality works.

## 1. Navigation and shared session
Create four primary workspaces: **Capture, Play, Forge, Sparks**. Keep Lumen as a shared expandable visual experience and Export accessible from the session. All workspaces share tempo, key, transport, instruments and session identity. Switching views must not discard recordings or unexpectedly restart playback. Keep technical settings in progressive disclosures.

## 2. Restore Play — highest priority
- Eight expressive performance pads, playable keyboard, instrument browser, octave controls, sustain and velocity sensitivity. Support simultaneous touches and held synth notes; percussion remains one-shot. Release notes on pointer cancellation, disconnect and panic.
- Include acoustic-inspired plucks, warm keys, basses, pads, leads, percussion and textures using original synthesis or appropriately licensed assets.
- Add a compact multi-track step sequencer with 16-step patterns, mute/solo, swing, pattern length, undo and live audition. On phones use two rows of eight where needed.
- Record performances into the shared session and export real MIDI. Clearly distinguish free play from recording.
- Restore MIDI Learn for notes, CCs, knobs, faders, pads and relative/absolute jog controls. Provide mapping feedback, editable assignments, conflict handling, profile import/export and persistence.
- Include a Numark Mixtrack II starter profile: channel 1 pad notes 93, 94, 95, 96, 86, 87, 88, 100; deck CC 24 and 25. Verify incoming messages rather than assuming jog encoding; support wraparound/relative modes and smoothing. Allow remapping everything. Support note-on velocity zero as note-off.
- Feature-detect Web MIDI and provide touch/keyboard alternatives when unavailable. Do not promise native virtual MIDI or VST routing from a browser; treat those as future desktop integration.

## 3. Forge — musical ideas, not technical setup
- Provide at least 32 genuinely distinct, playable musical sketches across house, DnB, jazz, folk, bluegrass, ambient, rock and other suitable styles. Reuse existing presets if available; otherwise create original arrangements, not renamed duplicates.
- Simple controls: style, mood, energy and human feel. Actions: Listen, Create, Try a variation, Keep parts, Open in Play.
- Use musical phrasing, dynamics, groove, voice leading and bounded timing variation rather than indiscriminate randomization.
- Preview without overwriting the session. Preserve locked parts and compatible key/tempo. Support undo and branching.
- Restore the Noodle Chart as a collapsible advanced instrument/signal-routing toolkit if original source is available; otherwise implement a small functional graph editor with explicit supported nodes, validated connections and real audio routing. Avoid fake controls.
- Where feasible, let users build accompaniment around their own recording or selected chords. Treat pitch/tempo estimates as editable suggestions; never overwrite human takes.

## 4. Capture and Sparks
Keep recording immediate: record, listen, layer, save. Make Messina optional, bypassed by default, in an Effects drawer; preserve dry safety stems and keep MIDI hardware settings independent of Messina. Do not expand vocal DSP in this sprint. Keep original audio intact, support non-destructive edits and explicit confirmation for destructive actions. Sparks should retain recordings, MIDI, patterns, lyrics, tempo, key and instrument settings; allow reopening and duplicating ideas. Preserve aligned DAW stem exports and existing data contracts; migrate additively if needed.

## 5. Lumen and visual identity
Preserve the obsidian/graphite palette, warm off-white text, amber musical accents and vermilion recording accents. Make Play feel tactile and musical rather than spreadsheet-like. Lumen should react to actual audio and performance events, with waveform/spectrum and optional immersive modes. Use one animation loop, capped DPR, reusable buffers, reduced-motion support and suspend rendering when hidden. Keep audio running independently of visual frame rate.

## 6. Mobile, reliability and verification
- Responsive desktop/tablet/phone layouts, safe-area insets, readable controls, accessible labels and approximately 44px touch targets where practical. Avoid horizontal overflow and accidental scrolling during performance.
- Unlock audio from a user gesture; handle mic denial, unsupported MIDI, audio interruption and suspended contexts gracefully. Default monitoring off to reduce feedback. Preserve offline PWA behavior if already implemented; use HTTPS/localhost for secure-context APIs.
- Use one authoritative transport clock, bounded polyphony, cleanup of voices/timers/listeners, and no duplicate audio contexts. Avoid blocking audio callbacks with allocations or export work.
- Test: pad press/hold/release, multitouch, MIDI mapping and disconnect, sequencer timing, Forge preview isolation, locked variations, Capture overdubs, save/reopen, old session migration, WAV/MIDI/ZIP export, navigation, narrow screens and offline reload where supported. Run available build/lint/type checks. Distinguish browser emulation from physical iOS/Android/controller testing.

## Delivery
Implement in the existing app preview, prioritizing Play and shared session integration before optional enhancements. Keep the app deployable after each change. If earlier Phaser source is unavailable, say which features were recreated rather than restored. Report changes, tests actually run, remaining blockers and deferred work in a short summary. Do not fabricate test results or hide missing functionality.

**Product test:** A musician should be able to record a riff, play a controller or touch instrument, discover an accompaniment, save the idea and export it without leaving Phaser or learning technical terminology.
