// AudioContext seconds are authoritative. The timer only fills a short queue.
export class Transport {
  constructor() {
    this.generation = 0;
    this.mode = null;
  }

  stop() {
    this.generation++;
    clearInterval(this.timer);
    this.mode = null;
    this.notes = [];
    this.visuals = [];
  }

  start(ctx, mode, epoch, { bpm, notes = [], step, note, chord, display }) {
    this.stop();
    Object.assign(this, { ctx, mode, epoch, bpm, step, note, chord, display });
    // Snapshot committed events only. Live overdubs belong to the next pass.
    this.notes = notes.filter(n => n && Number.isFinite(n.startMs) && n.startMs >= 0 &&
      Number.isFinite(n.durationMs) && n.durationMs > 0 && Number.isInteger(n.midi) &&
      n.midi >= 0 && n.midi <= 127).sort((a,b) => a.startMs - b.startMs);
    this.cursor = this.tickIndex = 0;
    this.next = epoch;
    const run = this.generation;
    this.pump();
    this.timer = setInterval(() => {
      if (this.generation === run) this.pump();
    }, 25);
  }

  pump() {
    const now = this.ctx.currentTime;
    const horizon = now + 0.12;
    const unit = 15 / Math.max(40, Math.min(220, Number(this.bpm()) || 92));
    // After background throttling, skip missed beats without firing a burst.
    const missed = Math.max(0, Math.ceil((now - 0.025 - this.next) / unit));
    this.tickIndex += missed;
    this.next += missed * unit;
    while (this.next < horizon) {
      const i = this.tickIndex++;
      this.step?.(i, this.next, unit);
      if (this.chord && i % 8 === 0) {
        const event = this.chord(i / 8, this.next);
        if (event) this.visuals.push({ at: this.next, event });
      }
      this.next += unit;
    }
    while (this.cursor < this.notes.length) {
      const n = this.notes[this.cursor];
      const at = this.epoch + n.startMs / 1000;
      if (at >= horizon) break;
      if (at >= now - 0.025) this.note(n, at);
      this.cursor++;
    }
    while (this.visuals.length && this.visuals[0].at <= now) {
      this.display(this.visuals.shift().event);
    }
  }
}
