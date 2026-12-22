import test from 'node:test';
import assert from 'node:assert/strict';
import {PhaserApp} from '../public/js/app.js';
import {createEmptyLayers} from '../public/js/data-contract.js';

function setup() {
  return Object.assign(Object.create(PhaserApp.prototype), {
    spark:{layers:createEmptyLayers()}, armedLayerIndex:0, engine:{},
    _renderLayersDeck(){}, showToast(){}, el:{recordBtn:{focus(){}}}
  });
}

test('Overdub selects an empty layer without changing the rhythm take',()=>{
  const app=setup();
  assert.equal(app._recordLabel(),'Record 1');
  const rhythm=Float32Array.of(.5);
  app.spark.layers[0].pcmFloat32=rhythm;
  assert.equal(app._recordLabel(),'Replace 1');
  app._armOverdub();
  assert.equal(app._recordLabel(),'Overdub 2');
  assert.equal(app.spark.layers[0].pcmFloat32,rhythm);
  assert.equal(app._activeTake,undefined);
});

test('Overdub cannot redirect an active take or overwrite a full deck',()=>{
  const app=setup();
  app.spark.layers[0].pcmFloat32=Float32Array.of(.3);
  for(const state of ['preparing','counting','starting','recording','finalizing']){
    app._activeTake={state};
    app._armOverdub();
    assert.equal(app.armedLayerIndex,0);
  }
  app._activeTake=null;
  for(const layer of app.spark.layers) layer.pcmFloat32=Float32Array.of(.3);
  app._armOverdub();
  assert.equal(app.armedLayerIndex,0);
});
