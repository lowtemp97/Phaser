// Pitch-class energy across short, evenly spaced excerpts of an unprocessed take.
export const TONICS = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const profiles = {
  Major: [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],
  Minor: [6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17],
};

function rank(chroma) {
  const candidates = [];
  for (let root = 0; root < 12; root++) {
    const notes = chroma.map((_, i) => chroma[(i + root) % 12]);
    for (const [mode, weights] of Object.entries(profiles)) {
      const mean = weights.reduce((a,b) => a+b) / 12;
      const norm = Math.sqrt(weights.reduce((a,w) => a+(w-mean)**2, 0));
      const score = weights.reduce((a,w,i) => a + notes[i]*(w-mean), 0) / norm;
      candidates.push({ key: TONICS[root]+' '+mode, score });
    }
  }
  return candidates.sort((a,b) => b.score-a.score);
}

export async function estimateKey(samples, rate, cancelled = () => false) {
  if (!samples || !(rate >= 8000) || samples.length < rate*2) return null;
  // Downsample by averaging blocks, then use Goertzel bins at semitone centers.
  const step = Math.max(1, Math.floor(rate/6000));
  const n = Math.round(rate*.16/step);
  const window = Float64Array.from({length:n}, (_,i) => .5-.5*Math.cos(2*Math.PI*i/n));
  const bins = Array.from({length:60}, (_,i) =>
    2*Math.cos(2*Math.PI*440*2**((i-33)/12)*step/rate));
  const frame = new Float64Array(n);
  const chroma = Array(12).fill(0);
  const count = Math.min(120, Math.floor(samples.length/rate*10));
  const votes = Array(24).fill(0);
  // Ignore room tone in the lead-in and tail relative to the take's loudest samples.
  let level = 0;
  const stride = Math.max(1, Math.floor(samples.length/24000));
  for (let i=0; i<samples.length; i+=stride) level = Math.max(level,Math.abs(samples[i]));
  const floor = Math.max(1e-7, level*level*.00008);
  let voiced = 0;
  for (let k=0;k<count;k++) {
    if (cancelled()) return null;
    if (k%6===0) await new Promise(resolve => setTimeout(resolve,0));
    let pos = Math.floor((samples.length-n*step)*k/(count-1));
    let energy = 0;
    for (let i=0;i<n;i++) {
      let value = 0;
      for (let j=0;j<step;j++) value += samples[pos++];
      frame[i] = value/step * window[i];
      energy += frame[i]**2;
    }
    if (energy/n < floor) continue;
    const power = bins.map(c => {
      let a=0,b=0;
      for (let i=0;i<n;i++) {
        const next = frame[i]+c*a-b;
        b=a; a=next;
      }
      return Math.max(0,a*a+b*b-c*a*b);
    });
    const peak = Math.max(...power);
    if (!(peak > energy*n*.025)) continue;
    voiced++;
    const tones = Array(12).fill(0);
    for (let i=0;i<power.length;i++) {
      if (power[i] < peak*.04 || power[i] < power[i-1] || power[i] < power[i+1]) continue;
      const weight = Math.sqrt(power[i]/peak);
      chroma[i%12] += weight;
      tones[i%12] = Math.max(tones[i%12],weight);
    }
    // Favor complete triads, but allow a consistently voiced root and third.
    let best = .28, winner = -1;
    for (let i=0;i<24;i++) {
      const root = tones[i%12], third = tones[(i+(i<12?4:3))%12];
      const fifth = tones[(i+7)%12];
      const fit = Math.min(root,third) + .65*Math.min(root,fifth);
      if (third > .18 && fit > best) { best=fit; winner=i; }
    }
    if (winner >= 0) {
      votes[winner] += best;
    }
  }
  const max = Math.max(...chroma);
  if (voiced < 10 || chroma.filter(v => v > max*.12).length < 3) return null;
  const total = chroma.reduce((a,b) => a+b);
  const scores = rank(chroma.map(v => v/total));
  // A sustained major tonic with both IV and flat VII can suggest Mixolydian.
  // Always offer its relative major too. The pitch collection alone is ambiguous.
  const tonic = votes.indexOf(Math.max(...votes));
  const support = votes.reduce((a,b) => a+b);
  if (tonic < 12 && votes[tonic] > voiced*.08 && votes[tonic] > support*.29 &&
      (votes[(tonic+5)%12] > support*.075 || chroma[(tonic+5)%12] > total*.115) && votes[(tonic+10)%12] > support*.075 &&
      votes[(tonic+7)%12] < votes[(tonic+10)%12] &&
      chroma[(tonic+10)%12] > chroma[(tonic+11)%12]) {
    return [{key: TONICS[tonic]+' Mixolydian'}, {key: TONICS[(tonic+5)%12]+' Major'}];
  }
  if (support > voiced*.14) {
    for (const item of scores) {
      const [note,mode] = item.key.split(' ');
      const idx = TONICS.indexOf(note)+(mode==='Minor'?12:0);
      item.score += .22*votes[idx]/support;
    }
    scores.sort((a,b) => b.score-a.score);
  }
  if (scores[0].score < .13) return null;
  return scores.slice(0,2);
}
