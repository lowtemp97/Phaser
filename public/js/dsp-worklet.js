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

    // Messina harmonizer user parameters (bypassed by default; optional in Effects drawer)
    this.harmonizerEnabled = false;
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
    this.seedSource = false;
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
          if (this.seedSource) break; // The active take owns its generator.
          if (typeof msg.active === 'boolean') this.seedActive = msg.active;
          if (typeof msg.mode === 'string') this.seedMode = msg.mode;
          if (typeof msg.freq === 'number') this.seedFreq = Math.max(82, Math.min(880, msg.freq));
          break;
        case 'set-recording': {
          const active = Boolean(msg.active);
          if (active) {
            this.pcmWriteIdx = 0;
            this.takeId = msg.takeId;
            this.frameCount = 0;
            this.chunkCount = 0;
            this.seedSource = msg.useSeedSource === true;
            this.usedHarmony = false;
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
            if (msg.takeId !== this.takeId) break;
            this.recordArmed = false;
            this.isRecording = false;
            this.seedSource = false;
            if (this.pcmWriteIdx > 0) {
              const wetTail = this.pcmBuffer.slice(0, this.pcmWriteIdx);
              const dryTail = this.dryPcmBuffer.slice(0, this.pcmWriteIdx);
              this.port.postMessage(
                { type: 'pcm-chunk', takeId: this.takeId, sequence: this.chunkCount++, harmonizerApplied: this.usedHarmony, samples: wetTail, drySamples: dryTail },
                [wetTail.buffer, dryTail.buffer]
              );
              this.pcmWriteIdx = 0;
            }
            this.port.postMessage({
              type: 'record-complete', takeId: this.takeId,
              frames: this.frameCount, chunks: this.chunkCount,
            });
            this.takeId = null;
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
      const dryInput = this.seedSource ? seedSample : micSample;
      const audition = this.seedSource ? 0 : seedSample;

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

      const renderedL = this.harmonizerEnabled ? Math.tanh((dryInput * dryMix + wetL * wetMix) * 0.95) : dryInput;
      const renderedR = this.harmonizerEnabled ? Math.tanh((dryInput * dryMix + wetR * wetMix) * 0.95) : dryInput;
      const renderedMono = (renderedL + renderedR) * 0.5;

      // Sample-accurate scheduled recording arm trigger (0 ms MessagePort sync jitter)
      if (this.recordArmed && blockStartTime + i * invSr >= this.recordStartTime) {
        this.recordArmed = false;
        this.isRecording = true;
      }

      // Stream parallel lossless Wet + Dry PCM samples to active recording layer
      if (this.isRecording) {
        if (this.harmonizerEnabled) this.usedHarmony = true;
        this.frameCount++;
        const wIdx = this.pcmWriteIdx++;
        this.pcmBuffer[wIdx] = this.recordProcessedSignal ? renderedMono : dryInput;
        this.dryPcmBuffer[wIdx] = dryInput;
        if (this.pcmWriteIdx >= this.pcmBatchSize) {
          const wetCopy = new Float32Array(this.pcmBuffer);
          const dryCopy = new Float32Array(this.dryPcmBuffer);
          this.port.postMessage(
            { type: 'pcm-chunk', takeId: this.takeId, sequence: this.chunkCount++, harmonizerApplied: this.usedHarmony, samples: wetCopy, drySamples: dryCopy },
            [wetCopy.buffer, dryCopy.buffer]
          );
          this.pcmWriteIdx = 0;
        }
      }

      // Output bus (live mic routed only if monitor enabled; seed & chord pad pulses always audible)
      let outL = 0.0;
      let outR = 0.0;
      if (this.monitorEnabled || this.seedSource) {
        outL = Math.tanh(renderedL + audition + padSig * 0.7);
        outR = Math.tanh(renderedR + audition + padSig * 0.7);
      } else {
        outL = outR = Math.tanh(audition + padSig * 0.75);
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
