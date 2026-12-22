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
    this.harmonizerEnabled = false;
    this.visualMode = 'waveform'; // 'waveform' | 'spectrum' | 'immersive'
    this.rms = 0;
    this.smoothRms = 0;
    this.chordMidiNotes = [48, 52, 55, 59]; // C3, E3, G3, B3
    this.tapPulse = 0;
    this.chordPulse = 0;
    this.perfBurst = 0;
    this.perfBurstWarm = true;
    this.countInBeat = 0;
    this.countInPulse = 0;

    // Timing & layout
    this.rafId = null;
    this.isRunning = false;
    this.isHidden = typeof document !== 'undefined' ? document.hidden : false;
    this.lastFrameTime = 0;
    this.mobile = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    this.frameInterval = 1000 / (this.mobile ? 30 : 60);
    this.phase = 0;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this._bindResize();
    this._bindVisibility();
    this.resize();
  }

  _bindVisibility() {
    if (typeof document === 'undefined') return;
    this._onVisibility = () => {
      this.isHidden = document.hidden;
      if (this.isHidden) {
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
      } else if (this.isRunning && this.rafId === null) {
        this._scheduleLoop();
      }
    };
    document.addEventListener('visibilitychange', this._onVisibility);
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
    const dpr = Math.min(window.devicePixelRatio || 1, this.mobile ? 1.25 : 2);
    if (this.width === rect.width && this.height === rect.height && this.dpr === dpr) return;
    this.dpr = dpr;
    this.standby = null;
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

  setVisualMode(mode) {
    if (mode === 'waveform' || mode === 'spectrum' || mode === 'immersive') {
      this.visualMode = mode;
    }
  }

  triggerPerformanceBurst(energy = 0.7, warm = true) {
    this.perfBurst = Math.max(this.perfBurst, Math.min(1, Number(energy) || 0.6));
    this.perfBurstWarm = Boolean(warm);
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
    this.isRunning = true;
    if (this.isHidden || this.rafId !== null) return;
    this._scheduleLoop();
  }

  _scheduleLoop() {
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      if (!this.isRunning || this.isHidden) {
        this.rafId = null;
        return;
      }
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
    this.isRunning = false;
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

  // Static interference pattern on the idle scope. Rebuild only on resize.
  _drawStandby(ctx, w, h) {
    if (!this.standby) {
      const sheet = document.createElement('canvas');
      sheet.width = this.canvas.width;
      sheet.height = this.canvas.height;
      const pen = sheet.getContext('2d');
      pen.scale(this.dpr, this.dpr);
      const strands = w < 500 ? 16 : 25;
      for (let j = 0; j <= strands; j++) {
        const t = j / strands;
        pen.beginPath();
        for (let i = 0; i <= 360; i++) {
          const x = i / 360;
          const envelope = Math.sin(Math.PI * x) ** 1.25 * (w < 620 ? 0.61 : 1);
          const a = Math.sin(19 * x - 3.8 * t + 0.4);
          const b = Math.sin(32 * x + 2.5 * t + 0.7);
          const y = 0.5 + envelope * (0.235 * a + 0.115 * b + 0.045 * Math.sin(8 * x + 5 * t));
          pen.lineTo(w * x, h * y);
        }
        pen.strokeStyle = `rgba(246,${Math.round(141 + t * 58)},${Math.round(77 + t * 35)},${0.28 + 0.52 * t})`;
        pen.lineWidth = j === strands ? 1.6 : 0.85;
        pen.stroke();
      }
      this.standby = sheet;
    }
    ctx.drawImage(this.standby, 0, 0, w, h);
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
    this.perfBurst *= Math.pow(0.06, dt);
    this.countInPulse *= Math.pow(0.06, dt);

    // Pull live analyser frames into pre-allocated typed arrays
    let hasLiveAudio = false;
    let analyserEnergy = 0;
    if (this.analyser) {
      this.analyser.getByteFrequencyData(this.fftBuffer);
      this.analyser.getFloatTimeDomainData(this.timeBuffer);
      hasLiveAudio = true;
      for (let i = 0; i < 48; i++) analyserEnergy += this.fftBuffer[i];
      analyserEnergy = analyserEnergy / (48 * 255);
    }

    // 1. Deep matte studio obsidian backdrop
    ctx.fillStyle = '#101113';
    ctx.fillRect(0, 0, w, h);

    // 2. Radial Lumen phosphor aura (amber during harmony/play, vermilion during recording)
    const energy = Math.min(1, Math.max(this.smoothRms * 5.2, analyserEnergy * 1.45) + this.chordPulse * 0.32 + this.perfBurst * 0.38 + 0.08);
    const centerX = w * 0.5;
    const centerY = h * 0.5;
    const auraScale = this.visualMode === 'immersive' ? 0.56 : 0.42;
    const auraRadius = Math.min(w, h) * (auraScale + energy * 0.38);

    const standby = this.visualMode === 'waveform' && !this.isRecording &&
      !this.harmonizerEnabled && !hasLiveAudio;
    if (this.visualMode === 'waveform') {
      ctx.fillStyle = 'rgba(237,222,193,.048)';
      for (let x = w / 2 % 48; x < w; x += 48) ctx.fillRect(Math.floor(x), 0, 1, h);
      for (let y = h / 2 % 32; y < h; y += 32) ctx.fillRect(0, Math.floor(y), w, 1);
      ctx.fillStyle = 'rgba(237,222,193,.24)';
      for (let x = 0; x < w; x += 12) {
        const tick = x % 60 === 0 ? 8 : 3;
        ctx.fillRect(x, (h - tick) / 2, 1, tick);
      }
    } else {
      const grad = ctx.createRadialGradient(centerX, centerY, 4, centerX, centerY, auraRadius);
      if (this.isRecording) {
        grad.addColorStop(0, `rgba(232, 93, 63, ${0.24 + energy * 0.24})`);
        grad.addColorStop(0.55, `rgba(232, 93, 63, ${0.06 + energy * 0.09})`);
        grad.addColorStop(1, 'rgba(17, 19, 24, 0)');
      } else {
        grad.addColorStop(0, `rgba(229, 181, 103, ${0.15 + energy * 0.24})`);
        grad.addColorStop(0.55, `rgba(229, 181, 103, ${0.04 + energy * 0.07})`);
        grad.addColorStop(1, 'rgba(17, 19, 24, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // 2b. Optional Immersive concentric resonance rings
    if (this.visualMode === 'immersive') {
      for (let rIdx = 1; rIdx <= 3; rIdx++) {
        const ringR = Math.min(w, h) * (0.14 * rIdx + energy * 0.12) + Math.sin(this.phase + rIdx) * 4;
        ctx.beginPath();
        ctx.arc(centerX, centerY, Math.max(8, ringR), 0, Math.PI * 2);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = this.isRecording
          ? `rgba(232, 93, 63, ${0.24 / rIdx})`
          : `rgba(229, 181, 103, ${0.26 / rIdx})`;
        ctx.stroke();
      }
    }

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
    const specHeightScale = this.visualMode === 'spectrum' ? 0.68 : 0.34;
    ctx.fillStyle = this.isRecording
      ? `rgba(232, 93, 63, ${this.visualMode === 'spectrum' ? 0.38 : 0.22})`
      : `rgba(229, 181, 103, ${this.visualMode === 'spectrum' ? 0.34 : 0.16})`;
    for (let i = 0; !standby && i < binCount; i++) {
      let rawVal = 0;
      if (hasLiveAudio) {
        const srcIdx = Math.min(this.fftBuffer.length - 1, Math.floor(i * 3.5));
        rawVal = this.fftBuffer[srcIdx] / 255;
      } else {
        rawVal = 0.03 + 0.025 * Math.sin(this.phase + i * 0.22);
      }
      this.smoothBins[i] += (rawVal - this.smoothBins[i]) * 0.24;
      const barH = Math.max(2, this.smoothBins[i] * h * specHeightScale);
      ctx.fillRect(i * barStep + 1, h - barH, Math.max(1.5, barStep - 2), barH);
    }

    // 5. Primary acoustic waveform ribbon
    if (standby) {
      this._drawStandby(ctx, w, h);
    } else if (this.visualMode !== 'spectrum') {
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
        const y = centerY + (hasLiveAudio ? sample : idleWave) * ampScale;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.isRecording ? 'rgba(241, 121, 95, 0.92)' : 'rgba(244, 192, 112, 0.92)';
      ctx.stroke();
    }

    // 5b. Performance event burst ripple (pads, notes, sequencer accents)
    if (this.perfBurst > 0.04) {
      const bRadius = 14 + (1 - this.perfBurst) * Math.min(w, h) * 0.42;
      ctx.beginPath();
      ctx.arc(centerX, centerY, bRadius, 0, Math.PI * 2);
      ctx.lineWidth = 1.75;
      ctx.strokeStyle = this.perfBurstWarm
        ? `rgba(229, 181, 103, ${this.perfBurst * 0.65})`
        : `rgba(232, 93, 63, ${this.perfBurst * 0.7})`;
      ctx.stroke();
    }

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
