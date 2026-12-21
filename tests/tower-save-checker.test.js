import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {createTowerSaveChecker} from '../src/tower-save-checker.js';

class BrowserShapeWorker{
  constructor(url){
    this.inner=new Worker(`const {parentPort}=require('node:worker_threads');
      globalThis.self={postMessage:value=>parentPort.postMessage(value)};
      const ready=import(${JSON.stringify(url)});
      parentPort.on('message',data=>ready.then(()=>self.onmessage({data})));`,{eval:true});
    this.inner.on('message',data=>this.onmessage?.({data}));
    this.inner.on('error',error=>this.onerror?.(error));
    this.inner.on('messageerror',error=>this.onmessageerror?.(error));
  }
  postMessage(value){this.inner.postMessage(value);}
  terminate(){void this.inner.terminate();}
}
test('background Tower validation matches normal decoding and rejects invalid saved state', async()=>{
  const at=Date.now(), state=createGame(102);
  state.zeny=8812;
  const raw=encodeSave(state,at),client=createTowerSaveChecker(new URL('../src/offline-worker.js',import.meta.url).href,
    {WorkerType:BrowserShapeWorker,timeout:10000});
  try{
    client.warm();
    const verified=await client.check(raw,{},at);
    const old=decodeSave(raw,at);
    assert.ok(verified);
    assert.deepEqual(verified,old);
    assert.equal(await client.check('Invalid JSON',{},at),null);
    assert.deepEqual(await client.check(raw,{},at),old);
  }finally{client.close();}
  assert.equal(await client.check(raw,{},at),null);
});

test('a silent validation worker falls back without accepting any unverified state', async()=>{
  let terminated=0;
  class Silent{postMessage(){}terminate(){terminated++;}}
  const client=createTowerSaveChecker('/worker',{WorkerType:Silent,timeout:20});
  assert.equal(await client.check('!',{},0),null);
  assert.equal(terminated,1);
  assert.equal(await client.check('!',{},0),null);
});
