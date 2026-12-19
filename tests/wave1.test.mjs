import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {PhaserApp} from '../public/js/app.js';
import {CaptureEngine} from '../public/js/capture-engine.js';
import {PhaserStore, createEmptyLayers, buildSessionManifest} from '../public/js/data-contract.js';

let Processor;
vm.runInNewContext(readFileSync(new URL('../public/js/dsp-worklet.js', import.meta.url),'utf8'), {
  AudioWorkletProcessor: class { port = {}; }, sampleRate:48000, currentTime:0,
  registerProcessor: (_, ctor) => Processor = ctor, Float32Array,
});
function render(seed, audition, harmony = false) {
  const w = new Processor(), chunks = [];
  w.port.postMessage = m => { if (m.samples) chunks.push(m); };
  const send = data => w.port.onmessage({data});
  const mic = Float32Array.from({length:128}, (_,i)=>.8*Math.cos(i/10));
  const out = new Float32Array(128);
  send({type:'set-seed', active:seed || audition});
  send({type:'set-recording', active:true, useSeedSource:seed});
  for (let i=0;i<48;i++) {
    if (i===2 && seed) send({type:'set-seed',active:false,routeToInput:false});
    if (harmony && (i===5 || i===44)) send({type:'set-params',harmonizerEnabled:i===5});
    w.process([[mic]],[[out,new Float32Array(128)]]);
  }
  send({type:'set-recording',active:false});
  return {chunks,mic,out};
}
const noop = () => {};
function app() {
  const a = Object.assign(Object.create(PhaserApp.prototype), {
    spark:{id:'A',layers:createEmptyLayers(),audio:{bitDepth:24},harmonizer:{},hummedNotes:[]},
    _saveChain:Promise.resolve(), _takeSeq:0, armedLayerIndex:0,
    store:{saveSpark:async r=>{a.saved=r;}}, activeMidiNoteStarts:new Map(),
    _refreshSparksVault:noop, showToast:noop, _releaseAllPlayVoices:noop,
    _syncSharedTransportButton:noop, _renderLayersDeck:noop, _updateMemoryBudget:noop,
    _updateContractInspector:noop, _updateForgeSessionHint:noop,
    engine:{stopPlayback:noop}, sequencer:{stop:noop}, forgePreview:{stop:noop},
    el:{autoSaveStatus:{},playTakeLabel:{},recordTimecode:{},midiRecToggleBtn:{setAttribute:noop}},
  });
  a._resetRevisions();
  return a;
}
test('bypass preserves every input sample',()=>{
  const {chunks,mic}=render(false,false);
  const samples=chunks.flatMap(c=>[...c.samples]);
  assert.equal(samples.length,48*128);
  samples.forEach((v,i)=>assert.equal(v,mic[i%128]));
});
test('harmony used mid-take survives WAV persistence and legacy restore',async()=>{
  const {chunks}=render(false,false,true);
  assert.ok(chunks.at(-1).harmonizerApplied);
  const a=app(), l=a.spark.layers[0];
  Object.assign(l,{durationMs:20,harmonizerApplied:true,pcmFloat32:chunks[0].samples,dryPcmFloat32:chunks[0].drySamples});
  await a._persistCurrentSpark();
  assert.ok(a.saved.layers[0].dryWavBlob.size>44);
  a._openSpark=(_,layers)=>a.restored=layers[0];
  a.store.getSpark=async()=>a.saved;
  assert.ok(await a._loadSparkFromVault('A'));
  assert.ok(a.restored.dryPcmFloat32.length);
  a.store.getSpark=async()=>({wavBlob:a.saved.layers[0].wavBlob});
  assert.ok(await a._loadSparkFromVault('legacy'));
  assert.ok(a.restored.pcmFloat32.length);
});
test('mic denial never selects seed',async()=>{
  const e=new CaptureEngine();
  e.unlockAudio=noop;
  e.connectInputDevice=async()=>{throw Error('denied');};
  await assert.rejects(e.startRecording(),/denied/);
  assert.equal(e.selectedDeviceId,'default');
});
test('seed source stays active through audition commands',()=>{
  const {chunks,mic}=render(true,false);
  assert.notEqual(chunks.at(-1).samples[0],mic[0]);
  assert.ok(chunks.at(-1).samples.some(Boolean));
});
test('store rejects missing database and transaction abort',async()=>{
  const s=new PhaserStore();
  s.open=async()=>null;
  await assert.rejects(s.saveSpark({}));
  const tx={objectStore:()=>({put:noop}),error:Error('quota')};
  s.open=async()=>({transaction(){queueMicrotask(()=>tx.onabort());return tx;}});
  await assert.rejects(s.saveSpark({}),/quota/);
});
test('finalizing targets the bound layer',async()=>{
  const a=app(), wait=Promise.withResolvers();
  a._activeTake={state:'recording',layerIndex:0,sparkId:'A'};
  a.engine.stopRecording=()=>wait.promise;
  const stop=a._toggleRecording();
  a.armedLayerIndex=1;
  assert.equal(await a._createNewSpark(),false);
  wait.resolve({pcmFloat32:Float32Array.of(.5),sampleRate:48000,durationMs:1});
  await stop;
  assert.equal(a.spark.layers[0].pcmFloat32[0],.5);
  assert.equal(a.spark.layers[1].pcmFloat32,null);
});
for(const op of ['_loadSparkFromVault','_createNewSpark']) test('quota blocks '+op+' until retry',async()=>{
  const a=app(), save=a.store.saveSpark;
  a.spark.layers[0].pcmFloat32=Float32Array.of(.25);
  a.store.saveSpark=async()=>{throw Error('quota');};
  await assert.rejects(a._persistCurrentSpark());
  assert.equal(await a[op]('B'),false);
  assert.equal(a.spark.layers[0].pcmFloat32[0],.25);
  a.store.saveSpark=save;
  a._startFreshSpark=a._openSpark=()=>{a.spark={id:'B'};};
  a.store.getSpark=async()=>({id:'B'});
  assert.ok(await a[op]('B'));
  assert.ok(a.saved.layers[0].wavBlob.size>44);
});
test('edit during delayed read cancels replacement',async()=>{
  const a=app();
  a.store.getSpark=async()=>{a.spark.lyrics='keep';a._scheduleAutoSave();return {};};
  assert.equal(await a._loadSparkFromVault('B'),false);
  await a._flushPendingAutoSave();
  assert.equal(a.saved.lyrics,'keep');
});
test('audition changes only monitor, even with harmony',()=>{
  for (const harmony of [false,true]) {
    const ref=render(false,false,harmony), audition=render(false,true,harmony);
    assert.deepEqual(audition.chunks.map(c=>[c.samples,c.drySamples]),ref.chunks.map(c=>[c.samples,c.drySamples]));
    assert.notDeepEqual(audition.out,ref.out);
  }
});
test('vault refresh failure leaves committed revision intact',async()=>{
  const a=app();
  a._refreshSparksVault=async()=>{throw Error('refresh');};
  a._scheduleAutoSave();
  await a._flushPendingAutoSave();
  assert.equal(a._lastCommittedRevision,1);
  assert.match(a.el.autoSaveStatus.textContent,/Saved/);
});
test('reject overlapping open, new and record, unlock after read error',async()=>{
  const a=app();
  a.store.getSpark=async()=>{throw Error('read');};
  const pending=a._loadSparkFromVault('B');
  assert.equal(await a._loadSparkFromVault('C'),false);
  assert.equal(await a._createNewSpark(),false);
  await a._toggleRecording();
  assert.equal(a._takeSeq,0);
  assert.equal(await pending,false);
  assert.equal(a._sessionTransitionInProgress,false);
});

function capturePair() {
  const e=new CaptureEngine(), w=new Processor(), messages=[];
  e.audioCtx={currentTime:0,sampleRate:48000};
  e.unlockAudio=noop;
  e.selectedDeviceId='seed-voice';
  w.port.postMessage=m=>messages.push(m);
  e.workletNode={port:{postMessage:data=>w.port.onmessage({data})}};
  return {e,w,messages};
}
test('late tail waits for acknowledgement, ignoring stale PCM and completion',async()=>{
  const {e,w,messages}=capturePair();
  await e.startRecording();
  w.recordStartTime=0;
  for(let i=0;i<45;i++) w.process([[]],[[new Float32Array(128)]]);
  const stop=e.stopRecording();
  await new Promise(resolve=>setTimeout(resolve,90));
  for(const m of messages) e._handleWorkletMessage({...m,takeId:0});
  for(const m of messages) e._handleWorkletMessage(m);
  const result=await stop;
  assert.equal(result.pcmFloat32.length,45*128);
  assert.equal(result.dryPcmFloat32.length,45*128);
  assert.equal(result.seedUsed,true);
  assert.ok(buildSessionManifest({seedUsed:result.seedUsed,seedMode:result.seedMode}).provenance.optionalSeedUsed);
});
test('missing PCM tail rejects completion and leaves engine ready for retry',async()=>{
  const {e,w,messages}=capturePair();
  await e.startRecording();
  w.recordStartTime=0;
  w.process([[]],[[new Float32Array(128)]]);
  const stop=e.stopRecording();
  e._handleWorkletMessage(messages.at(-1));
  await assert.rejects(stop,/Incomplete audio/);
  await e.startRecording();
  assert.equal(e.isRecording,true);
  e.abortRecording();
});
test('cancel resolves count-in without leaving scheduled clicks connected',async()=>{
  const e=new CaptureEngine();
  let disconnected=0;
  e.unlockAudio=noop;
  e.audioCtx={currentTime:0,createOscillator:()=>({frequency:{setValueAtTime:noop},
    start:noop,stop:noop,connect:noop,disconnect:()=>disconnected++}),
    createGain:()=>({connect:noop,gain:{setValueAtTime:noop,exponentialRampToValueAtTime:noop}})};
  const done=e.playCountIn(120);
  await Promise.resolve();
  e.cancelCountIn();
  assert.equal(await done,false);
  assert.equal(disconnected,4);
});
