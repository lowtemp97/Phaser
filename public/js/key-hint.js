import { estimateKey } from './key-estimator.js';

// Keep analysis ephemeral. Only the player's explicit choice belongs in a Spark.
export class KeyHint {
  constructor(panel, busy, apply) {
    this.panel = panel;
    this.busy = busy;
    this.apply = apply;
    this.results = new WeakMap();
  }

  update(layers, index, sessionKey) {
    const current = layers[index]?.pcmFloat32?.length ? index :
      layers.findIndex(layer => layer.pcmFloat32?.length);
    const layer = layers[current];
    const audio = layer?.dryPcmFloat32?.length ? layer.dryPcmFloat32 : layer?.pcmFloat32;
    if (this.audio === audio && this.sessionKey === sessionKey && this.index === current) return;
    this.audio = audio;
    this.sessionKey = sessionKey;
    this.index = current;
    const token = this.token = {};
    this.panel.hidden = !audio;
    this.panel.replaceChildren();
    if (!audio) return;
    const label = document.createElement('span');
    this.panel.append(label);
    const prefix = 'Layer ' + (current + 1) + ' · ';
    const stale = () => this.token !== token;
    const run = async () => {
      if (stale()) return;
      if (this.busy()) { setTimeout(run, 400); return; }
      label.textContent = prefix + 'Checking key…';
      try {
        if (!this.results.has(audio)) {
          const result = await estimateKey(audio,layer.sampleRate,() => stale() || this.busy());
          if (stale()) return;
          if (this.busy()) { setTimeout(run,400); return; }
          this.results.set(audio,result);
        }
        const result = this.results.get(audio);
        if (!result) {
          label.textContent = prefix + 'Key unclear · Try a longer chord phrase';
          return;
        }
        const close = result[0].score == null || result[0].score-result[1].score < .04;
        label.textContent = prefix + (close ? 'Possible keys' : 'Likely key');
        for (const {key} of result.slice(0,close?2:1)) {
          const button = document.createElement('button');
          button.type = 'button';
          button.disabled = key === sessionKey;
          button.textContent = button.disabled ? key+' ✓' : 'Use '+key;
          button.onclick = () => {
            if (stale() || this.busy()) return;
            this.apply(key);
          };
          this.panel.append(button);
        }
      } catch {
        if (!stale()) label.textContent = prefix + 'Key estimate unavailable';
      }
    };
    setTimeout(run,100);
  }
}
