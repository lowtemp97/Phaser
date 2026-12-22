import { InstrumentEngine } from '/js/instrument-engine.js';
import { ForgePreviewPlayer, FORGE_SKETCHES } from '/js/forge-sketches.js';

export async function stress() {
  const saved = Math.random;
  const rows = [];
  try {
    const sk = FORGE_SKETCHES[0];
    for (const interval of [0, 12, 7])
      for (const processed of [false, true]) {
        let seed = 4;
        Math.random = () =>
          (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const unit = 15 / sk.bpm;
        const ticks = 16 * sk.chords.length;
        const ctx = new OfflineAudioContext(
          1,
          Math.ceil((ticks * unit + 1) * 48000),
          48000,
        );
        const engine = new InstrumentEngine();
        engine.attach(ctx, ctx.destination);
        const player = new ForgePreviewPlayer();
        player.attach(ctx, engine);
        player.start(sk);
        for (let i = 0; i < ticks; i++) {
          const at = 0.05 + i * unit;
          if (processed) player.scheduleTick(i, at, unit);
          if (i % 4 === 0)
            for (const [midi, length] of [
              [48, 4],
              [48 + interval, 3],
            ]) {
              if (processed)
                engine.noteOn(midi, 96, {
                  instrumentId: 'warm-ep',
                  atTime: at,
                  durationSec: length * unit,
                });
              else
                engine
                  ._spawnVoice(
                    'warm-ep',
                    440 * 2 ** ((midi - 69) / 12),
                    96 / 127,
                    at,
                    ctx.destination,
                  )
                  .scheduleRelease(at + length * unit);
            }
        }
        const samples = (await ctx.startRendering()).getChannelData(0);
        let peak = 0;
        for (const x of samples) peak = Math.max(peak, Math.abs(x));
        if (!(peak > 0 && peak < 1)) throw Error('Invalid stress peak ' + peak);
        rows.push({
          sketch: sk.name,
          bpm: sk.bpm,
          ticks,
          interval,
          processed,
          peak,
        });
      }
    return rows;
  } finally {
    Math.random = saved;
  }
}
