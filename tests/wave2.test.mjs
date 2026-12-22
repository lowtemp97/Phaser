import test from 'node:test';
import assert from 'node:assert/strict';
import { Transport } from '../public/js/transport.js';
import { PhaserApp } from '../public/js/app.js';
import { SequencerEngine } from '../public/js/sequencer-engine.js';
import { CaptureEngine } from '../public/js/capture-engine.js';
import { InstrumentEngine } from '../public/js/instrument-engine.js';
import { ForgePreviewPlayer, FORGE_SKETCHES } from '../public/js/forge-sketches.js';

const noop = () => {};
function fixture() {
  const ctx = { currentTime: 4 };
  const engine = new CaptureEngine();
  const sequencer = new SequencerEngine();
  const notes = [], drums = [], layers = [];
  const instruments = {
    noteOn: (...args) => notes.push(args), triggerDrum: (...args) => drums.push(args),
    cancelSources: noop,
  };
  Object.assign(ctx, {
    createBuffer: (_, frames, rate) => ({ duration: frames / rate, getChannelData: () => new Float32Array(frames) }),
    createBufferSource: () => ({ connect: noop, disconnect: noop, stop: noop, start: t => layers.push(t) }),
    createGain: () => ({ connect: noop, disconnect: noop, gain: { setValueAtTime: noop } }),
  });
  Object.assign(engine, { isUnlocked: true, audioCtx: ctx, unlockAudio: noop });
  sequencer.attach({ audioCtx: ctx, instruments, getBpm: () => 120 });
  sequencer.state.tracks[0].steps[0] = 2;
  const forgePreview = new ForgePreviewPlayer();
  forgePreview.attach(ctx, instruments);
  const app = Object.assign(Object.create(PhaserApp.prototype), {
    spark: {
      bpm: 120, progression: [{ midi: [60,64,67] }], play: { instrumentId: 'warm-ep' },
      layers: [0,1].map(index => ({ index, sampleRate: 48000, pcmFloat32: Float32Array.of(.25) })),
      playedMidiNotes: [{ midi: 36, velocity: 80, durationMs: 120, startMs: 0, channel: 9 }],
    },
    engine, sequencer, instruments, forgePreview, forgeCurrentSketch: FORGE_SKETCHES[0],
    forgeEnergy: 60, forgeFeel: 25, transport: new Transport(), lumen: { triggerPerformanceBurst: noop },
    el: { midiRecToggleBtn: { setAttribute: noop }, recordBtnLabel: {} },
    _syncSharedTransportButton: noop, _releaseAllPlayVoices: noop, _ensureUnlocked: async () => true,
    _updateContractInspector: noop, _scheduleAutoSave: noop, activeMidiNoteStarts: new Map(), showToast: noop,
  });
  return { app, ctx, notes, drums, layers };
}

test('two PCM layers, pattern, first chord and drum MIDI share a downbeat', async t => {
  const {app, notes, drums, layers} = fixture();
  t.after(() => app._stopAll());
  await app._toggleSharedTransport();
  assert.deepEqual(layers,[4.02,4.02]);
  assert.equal(drums[0][2],4.02);
  assert.ok(notes.some(([m,,o]) => m === 60 && o.atTime === 4.02));
  assert.ok(notes.some(([m,v,o]) => m === 36 && v === 80 && o.instrumentId === 'studio-kit' && o.atTime === 4.02));
  app._stopAll();
  assert.equal(app.engine.activeLayerSources.length,0);
  assert.equal(app.sequencer.isPlaying,false);
  assert.equal(app.transport.mode,null);
});

test('captured MIDI replays once with audio-clock duration, offset and velocity', async t => {
  const {app, ctx, notes} = fixture();
  t.after(() => app._stopAll());
  app.midiStandaloneRec = true;
  app.midiCaptureOriginMs = 3750;
  app._recordMidiNoteStart(79,103);
  ctx.currentTime += .5;
  app._recordMidiNoteEnd(79);
  app._stopAll();
  await app._play('session');
  app.spark.playedMidiNotes.push({midi:79,startMs:260,durationMs:90});
  ctx.currentTime = 4.75;
  app._applyActiveChord = app._renderProgression = noop;
  app.transport.pump();
  app.transport.pump();
  assert.deepEqual(notes.filter(n=>n[0]===79),[[79,103,{instrumentId:'warm-ep',atTime:4.77,durationSec:.5}]]);
});

test('late scheduler skips missed beats and preserves two-beat chord grid', t => {
  const tr = new Transport(), ctx = { currentTime: 0 }, events = [];
  t.after(() => tr.stop());
  tr.start(ctx,'session',.08,{bpm:()=>120,chord:(i,at)=>{events.push([i,at]);}});
  ctx.currentTime = 60;
  tr.pump();
  assert.deepEqual(events,[[0,.08],[60,60.08]]);
});

test('Stop invalidates delayed unlock', async () => {
  const {app,layers} = fixture();
  const gate = Promise.withResolvers();
  app._ensureUnlocked = () => gate.promise;
  const starting = app._play('session');
  app._stopAll();
  gate.resolve(true);
  await starting;
  assert.equal(layers.length,0);
  assert.equal(app.transport.mode,null);
});

test('preview uses transport and cannot overlap a recording', async t => {
  const {app,notes,drums} = fixture();
  t.after(()=>{app._activeTake=null;app._stopAll();});
  await app._toggleForgeListen();
  assert.equal(app.transport.mode,'preview');
  assert.ok(notes.length + drums.length);
  app._stopAll();
  app._activeTake = {state:'recording'};
  await app._toggleForgeListen();
  assert.equal(app.forgePreview.isPlaying,false);
});

test('repeated Stop shares a single recording drain', async () => {
  const {app} = fixture();
  const gate = Promise.withResolvers();
  let drains = 0;
  app.engine.stopRecording = () => {drains++;return gate.promise;};
  app._activeTake = {state:'recording'};
  const first = app._stopAll();
  assert.equal(first,app._stopAll());
  assert.equal(drains,1);
  gate.resolve(null);
  await first;
  assert.equal(app._activeTake,null);
});

test('cancelled mic acquisition closes late input and never arms capture',async()=>{
  const {app} = fixture();
  let cancelled = false, closed = false;
  app.engine.connectInputDevice = async () => {
    cancelled = true;
    app.engine.mediaStream = {getTracks:()=>[{stop:()=>{closed=true;}}]};
  };
  await app.engine.startRecording({cancelled:()=>cancelled});
  assert.ok(closed);
  assert.equal(app.engine.isRecording,false);
});

test('future and active source cancellation excludes already ended nodes',()=>{
  const engine = new InstrumentEngine(), stopped = [];
  for (let i=0;i<3;i++) {
    const src=engine._track({stop:()=>stopped.push(i),disconnect:noop});
    if (!i) src.onended();
  }
  engine.cancelSources();
  engine.cancelSources();
  assert.deepEqual(stopped,[1,2]);
  assert.equal(engine.sources.size,0);
});

test('audio playback works without a recording processor, including after a rejected capture', async () => {
  const engine = new CaptureEngine();
  let connections = 0;
  engine.audioCtx = {
    state: 'running', sampleRate: 48000,
    createAnalyser: () => ({connect: () => connections++}),
  };
  engine.enumerateAudioInputs = noop;
  await engine.unlockAudio({ capture: false });
  assert.equal(engine.isUnlocked, true);
  await assert.rejects(engine.startRecording(), /AudioWorklet/);
  assert.equal(engine.isRecording, false);
  engine.audioCtx.audioWorklet = { addModule: async () => { throw Error('blocked'); } };
  await assert.rejects(engine.startRecording(), /Recording processor blocked/);
  await engine.unlockAudio({ capture: false });
  assert.equal(connections, 1);
  assert.equal(engine.isRecording, false);
});

test('a short touch ending before audio resumes cannot leave a key or pad ringing', async () => {
  const {app,notes} = fixture();
  const gate = Promise.withResolvers();
  Object.assign(app, {
    pendingKeys: new Map(), activeKeyboardNotes: new Set(), activePadPointers: new Map(),
    activePadIndices: new Set(), _ensureUnlocked: () => gate.promise,
    _getPadDescriptors: () => [{midi:65,isDrum:false}],
  });
  app.el.perfPadGrid = {querySelector: () => null};
  app.instruments.noteOff = noop;
  const key = app._triggerPlayNoteOn(60);
  const pad = app._triggerPerformancePad(0,true,96,4);
  app._triggerPlayNoteOff(60);
  await app._triggerPerformancePad(0,false,0,4);
  gate.resolve(true);
  await Promise.all([key,pad]);
  assert.equal(notes.length,0);
  assert.equal(app.activePadPointers.size,0);
  assert.equal(app.pendingKeys.size,0);
});

test('rejected mobile resume leaves the app available for another gesture', async () => {
  const {app} = fixture();
  const errors = [];
  delete app._ensureUnlocked;
  app.showToast = msg => errors.push(msg);
  app.engine.audioCtx.state = 'suspended';
  app.engine.unlockAudio = async () => { throw Error('resume denied'); };
  assert.equal(await app._ensureUnlocked(),false);
  assert.deepEqual(errors,['resume denied']);
  app.engine.audioCtx.state = 'running';
  app.instruments.initialized = true;
  assert.equal(await app._ensureUnlocked(),true);
});

test('Stop survives a broken effects graph and still finalizes the take once', async () => {
  const {app} = fixture();
  const messages = [];
  app.showToast = text => messages.push(text);
  app.instruments.cancelSources = () => { throw Error('disconnected'); };
  let drains = 0;
  app._activeTake = {state:'recording'};
  app.engine.stopRecording = async () => { drains++; return null; };
  await app._stopAll();
  assert.equal(drains,1);
  assert.equal(app._activeTake,null);
  assert.match(messages[0],/instruments.*disconnected/);
});

test('Stop while idle and repeated Stop allocate no nodes, even after a disconnect error', () => {
  const engine = new InstrumentEngine();
  let count = 0;
  const broken = {disconnect(){ throw Error('ended'); }};
  engine.graphNodes = {
    delay: {line:broken,fb:broken,in:broken}, space:{convolver:broken,in:broken},
  };
  engine._buildGraphAudioNodes = () => assert.fail('graph rebuilt');
  engine.cancelSources();
  engine._track({...broken,stop(){count++;}});
  engine._track({disconnect:noop,stop(){count++;}});
  engine.cancelSources();
  engine.cancelSources();
  assert.equal(count,2);
  assert.equal(engine.sources.size,0);
});

test('mic permission request precedes worklet loading and denial preserves input', async () => {
  const engine = new CaptureEngine();
  const events = [];
  engine.requestMic = async () => { events.push('permission'); throw Error('denied'); };
  engine.unlockAudio = async () => events.push('worklet');
  const pending = engine.connectInputDevice('external');
  assert.deepEqual(events,['permission']);
  await assert.rejects(pending,/denied/);
  assert.equal(engine.selectedDeviceId,'default');
  assert.equal(engine.isRecording,false);
});

test('a stream granted after Stop is closed before connecting', async () => {
  const engine = new CaptureEngine();
  let closed = false;
  engine.requestMic = async () => ({getTracks:()=>[{stop(){closed=true;}}]});
  await engine.connectInputDevice('default','',()=>true);
  assert.equal(closed,true);
  assert.equal(engine.mediaStream,null);
});
