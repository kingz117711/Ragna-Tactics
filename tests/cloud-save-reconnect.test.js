import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/sim.js';
import {encodeSave,saveKeysFor} from '../src/persistence.js';
import {planCloudSaveRetry,checkpointLineageKey,localExitHoldKey} from '../src/player-save.js';
import {exitSaveMessage} from '../src/release-watch.js';
const key=saveKeysFor('fixture',1);
const base=createGame(41);
const newer={zeny:base.inventory.zeny+123};
const oldRaw=encodeSave(base,1000); base.inventory.zeny=newer.zeny; const newRaw=encodeSave(base,1500);
const st=(values)=>({getItem:k=>values[k]??null});
test('a quota fallback may retry with a matching guarded checkpoint, never a different one',()=>{
 const storage=st({[key.saveKey]:oldRaw,[checkpointLineageKey(key)]:'17'});
 assert.deepEqual(planCloudSaveRetry(storage,key,{remoteRaw:oldRaw,localRaw:newRaw,guarded:true,checkpoint:17}),{kind:'write',checkpoint:17});
 assert.deepEqual(planCloudSaveRetry(storage,key,{remoteRaw:oldRaw,localRaw:newRaw,guarded:true,checkpoint:18}),{kind:'conflict'});
 assert.deepEqual(planCloudSaveRetry(storage,key,{remoteRaw:oldRaw,localRaw:newRaw,guarded:false,checkpoint:17}),{kind:'conflict'});
});
test('an existing authenticated in-memory checkpoint can be used if lineage could not fit locally',()=>{
 const storage=st({[key.saveKey]:oldRaw});
 assert.deepEqual(planCloudSaveRetry(storage,key,{remoteRaw:oldRaw,localRaw:newRaw,guarded:true,checkpoint:17,sessionCheckpoint:17}),{kind:'write',checkpoint:17});
});
test('an equal remote needs no PUT and a separate browser checkpoint stays protected',()=>{
 const storage=st({[key.saveKey]:oldRaw,[localExitHoldKey(key)]:'1'});
 const read=planCloudSaveRetry(storage,key,{remoteRaw:newRaw,localRaw:newRaw,guarded:false});
 assert.equal(read.kind,'already-saved');assert.equal(read.state.inventory.zeny,newer.zeny);assert.equal(read.matchesBrowser,false);
});
test('only a guarded, truly empty slot without held or previously known progress may be created',()=>{
 const o={remoteRaw:null,localRaw:newRaw,guarded:true};
 assert.deepEqual(planCloudSaveRetry(st({}),key,o),{kind:'write',checkpoint:null});
 for(const k of [checkpointLineageKey(key),localExitHoldKey(key)])
  assert.deepEqual(planCloudSaveRetry(st({[k]:'1'}),key,o),{kind:'paused'});
});
test('retries never claim a browser save when storage was full',()=>{
 for(const reason of ['conflict','pending','cloud-paused'])assert.doesNotMatch(exitSaveMessage({reason,localSaved:false}),/^Saved in this browser/);
});
