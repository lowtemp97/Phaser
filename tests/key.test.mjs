import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimateKey, TONICS} from '../public/js/key-estimator.js';

function fixture(root, chords, rate) {
  return Float32Array.from({length: rate*chords.length}, (_,i) => {
    const chord = chords[Math.floor(i/rate)];
    return chord.reduce((sum,n) => sum+.12*Math.sin(2*Math.PI*i/rate*220*2**((root+n-9)/12)),0);
  });
}

test('recognizes major and minor cadences in all twelve transpositions',async()=>{
  for (const root of TONICS.keys()) {
    for (const minor of [true,false]) {
      const rate = minor ? 44100 : 48000;
      const one = [0,minor?3:4,7];
      const audio = fixture(root,[one,[5,minor?8:9,12],[7,11,14],one],rate);
      const result = await estimateKey(audio,rate);
      assert.equal(result?.[0].key,TONICS[root]+(minor?' Minor':' Major'));
    }
  }
});

test('shows both plausible centers for I flat-VII IV I',async()=>{
  const audio = fixture(2,[[0,4,7],[-2,2,5],[5,9,12],[0,4,7]],48000);
  assert.deepEqual((await estimateKey(audio,48000)).map(x=>x.key),['D Mixolydian','G Major']);
});

test('abstains on silence, one pitch, short clips and cancellation',async()=>{
  for (const signal of [new Float32Array(144000),fixture(2,[[0],[0],[0]],48000),fixture(2,[[0,4,7]],48000)]) {
    assert.equal(await estimateKey(signal,48000),null);
  }
  assert.equal(await estimateKey(fixture(0,[[0,4,7],[5,9,12]],48000),48000,()=>true),null);
});
