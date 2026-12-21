import { InstrumentEngine } from '/js/instrument-engine.js';
import { ForgePreviewPlayer, FORGE_SKETCHES } from '/js/forge-sketches.js';
const mode = document.querySelector('#result').dataset.mode;
const heavy = mode === 'heavy';
async function measure() {
  const original = Math.random;
  try {
    let seed = 4;
    Math.random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const sr = 48000,
      data = [];
    async function test(sk, voice) {
      const unit = sk ? 15 / sk.bpm : 0;
      const ctx = new OfflineAudioContext(
        1,
        Math.ceil((sk ? 16 * unit + 0.45 : 0.8) * sr),
        sr,
      );
      const engine = new InstrumentEngine();
      if (voice) {
        engine.audioCtx = ctx;
        const node = engine._spawnVoice(
          voice,
          146.83,
          0.75,
          0.05,
          ctx.destination,
        );
        node.scheduleRelease(0.284);
      } else {
        engine.attach(ctx, ctx.destination);
        const player = new ForgePreviewPlayer();
        player.attach(ctx, engine);
        if (heavy) engine.setMasterVolume(100);
        player.start(sk, heavy ? { energy: 1, humanFeel: 1 } : undefined);
        for (let i = 0; i < 16; i++) {
          const at = 0.05 + i * unit;
          player.scheduleTick(i, at, unit);
          if (mode === 'release') continue;
          if (i % (heavy ? 2 : 4) === 0) engine.triggerDrum('kick', 127, at);
          if (i % 4 === 2) engine.triggerDrum('snare', 120, at);
          if (i % 2 === 0) engine.triggerDrum('hat-closed', 115, at);
          if (i % 4 === 0)
            for (const midi of heavy ? [48, 52, 55, 59] : [48, 52, 55])
              engine.noteOn(midi, 120, {
                instrumentId: heavy ? 'sub-808' : 'warm-ep',
                atTime: at,
                durationSec: unit * 3,
              });
        }
      }
      const buf = (await ctx.startRendering()).getChannelData(0);
      if (!Number.isFinite(buf[0])) throw Error('nonfinite');
      let peak = Math.abs(buf[0]),
        jump = 0,
        index = 0,
        atRelease = 0;
      for (let i = 1; i < buf.length; i++) {
        if (!Number.isFinite(buf[i])) throw Error('nonfinite');
        peak = Math.max(peak, Math.abs(buf[i]));
        let d = Math.abs(buf[i] - buf[i - 1]);
        if (d > jump) {
          jump = d;
          index = i;
        }
        if (Math.abs(i - 0.284 * sr) <= 2) atRelease = Math.max(atRelease, d);
      }
      data.push({
        name: voice || sk.name,
        peak,
        jump,
        atRelease,
        time: index / sr,
      });
    }
    for (const v of new Set(
      FORGE_SKETCHES.flatMap((s) => [s.bassInst, s.chordInst, s.leadInst]),
    ))
      await test(null, v);
    for (const sk of FORGE_SKETCHES) await test(sk, null);
    return data;
  } finally {
    Math.random = original;
  }
}

const out = document.querySelector('#result');
try {
  const results = await measure();
  const voices = results.slice(0, -FORGE_SKETCHES.length);
  const sketches = results.slice(voices.length);
  if (voices.length !== 14 || sketches.length !== 36)
    throw Error('Incomplete suite');
  const failures = [
    ...voices.filter((r) => r.atRelease > 0.02),
    ...results.filter((r) => r.peak >= 1),
  ];
  out.textContent =
    (failures.length ? 'FAIL' : 'PASS') +
    ' ' +
    voices.length +
    ' voices and ' +
    sketches.length +
    ' sketches.\n' +
    JSON.stringify({ failures, results }, null, 2);
  if (failures.length) throw Error('Audio regression detected');
} catch (error) {
  out.textContent += '\n' + error;
  throw error;
}
