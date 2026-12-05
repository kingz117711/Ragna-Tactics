import {test} from 'node:test';
import assert from 'node:assert/strict';
import { pickPlayerSave,saveEnvelopeTime,checkpointDiverged,rememberCloudCheckpoint,holdUnconfirmedExit,unconfirmedExitHeld,retainUnconfirmedLocal,reconcileUnconfirmedExit } from '../src/player-save.js';
import {createGame} from '../src/sim.js';
import {saveKeysFor,encodeSave} from '../src/persistence.js';
import {accountCacheRealm} from '../src/account-config.js';

function fixture(values={}){
  const prefix=(slot)=>saveKeysFor('legacy',Number(slot)).saveKey;
  const data=new Map(Object.entries(values).map(([slot,t])=>[prefix(slot),JSON.stringify({format:'ragna-tactics',savedAt:t,state:{}})]));
  return {data,storage:{getItem:key=>data.get(key)??null}};
}

test('returning accounts reopen their latest cloud save without changing other slots',()=>{
  const {data,storage}=fixture({1:900,2:500,3:300});
  const before=[...data];
  const pick=pickPlayerSave(storage,'legacy',{1:{savedAt:100},2:{savedAt:400}},1);
  assert.equal(pick.slot,2);
  assert.equal(pick.localTime,500);
  assert.deepEqual([...data],before);
});
test('existing local-only save is recovered, while new accounts never use a secondary slot',()=>{
  const {storage}=fixture({2:200,3:300});
  assert.equal(pickPlayerSave(storage,'legacy',null).slot,3);
  assert.equal(pickPlayerSave(storage,'legacy',{},3,true).slot,1);
  assert.equal(pickPlayerSave(storage,'new-account',{}).slot,1);
  assert.equal(saveEnvelopeTime('{'),-1);
});

test('a new account server never picks the previous server’s cached saves',()=>{
  const {storage,data}=fixture({1:900,2:1200});
  const before=[...data];
  const realm=accountCacheRealm('https://account.example.test/api');
  assert.equal(realm,'https://account.example.test');
  assert.equal(accountCacheRealm('/api'),null);
  const old=pickPlayerSave(storage,'legacy',null);
  const next=pickPlayerSave(storage,'legacy',{},1,true,realm);
  assert.equal(old.localTime,1200);
  assert.equal(next.localTime,-1);
  assert.notEqual(old.keys.saveKey,next.keys.saveKey);
  assert.deepEqual([...data],before);
});

test('valid cloud progress replaces bad primary without discarding the good local backup', async () => {
  const {acceptCloudCheckpoint}=await import('../src/player-save.js');
  const {createGame}=await import('../src/sim.js');
  const {encodeSave,decodeSave}=await import('../src/persistence.js');
  const {storage,data}=fixture();
  storage.setItem=(key,raw)=>data.set(key,raw);
  const keys=saveKeysFor('legacy',1);
  const local=createGame(31), remote=createGame(32);
  local.inventory.zeny=222; remote.inventory.zeny=333;
  const good=encodeSave(local,100), corrupt=JSON.parse(encodeSave(local,900));
  corrupt.state.characters[0].level=0;
  storage.setItem(keys.saveKey,JSON.stringify(corrupt));
  storage.setItem(keys.backupKey,good);
  const chosen=pickPlayerSave(storage,'legacy',{1:{savedAt:200}});
  const loaded=acceptCloudCheckpoint(storage,chosen,encodeSave(remote,200),1000);
  assert.equal(loaded.inventory.zeny,333);
  assert.equal(decodeSave(storage.getItem(keys.saveKey)).state.inventory.zeny,333);
  assert.equal(storage.getItem(keys.backupKey),good);
  const snapshot=[...data];
  assert.throws(()=>acceptCloudCheckpoint(storage,pickPlayerSave(storage,'legacy',null),'invalid',1000));
  assert.deepEqual([...data],snapshot);
});

test('a newer good backup beats an older cloud save even when the primary looks newer', async () => {
  const {acceptCloudCheckpoint}=await import('../src/player-save.js');
  const {createGame}=await import('../src/sim.js');
  const {encodeSave}=await import('../src/persistence.js');
  const {storage,data}=fixture();
  storage.setItem=(key,raw)=>data.set(key,raw);
  const keys=saveKeysFor('legacy',1), local=createGame(33), remote=createGame(34);
  const good=encodeSave(local,250), corrupt=JSON.parse(encodeSave(local,900));
  corrupt.state.characters[0].level=0;
  storage.setItem(keys.saveKey,JSON.stringify(corrupt));
  storage.setItem(keys.backupKey,good);
  acceptCloudCheckpoint(storage,pickPlayerSave(storage,'legacy',{1:{savedAt:150}}),encodeSave(remote,150),1000);
  assert.equal(storage.getItem(keys.saveKey),good);
  assert.equal(storage.getItem(keys.backupKey),good);
});


test('restart cannot adopt a different cloud revision over newer divergent local progress',()=>{
  const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const keys=saveKeysFor('legacy',1),cloud=createGame(),local=createGame();
  const cloudRaw=encodeSave(cloud,10_000);
  local.inventory.zeny+=50;
  const localRaw=encodeSave(local,12_000);
  storage.setItem(keys.saveKey,localRaw);
  rememberCloudCheckpoint(storage,keys,100);
  assert.equal(checkpointDiverged(storage,{keys},cloudRaw,101,13_000),true);
  assert.equal(checkpointDiverged(storage,{keys},cloudRaw,100,13_000),false);
  assert.equal(storage.getItem(keys.saveKey),localRaw);
  storage.setItem(keys.saveKey,encodeSave(cloud,12_000));
  assert.equal(checkpointDiverged(storage,{keys},cloudRaw,101,13_000),false,'same progress differs only by timestamp');
});

test('an unconfirmed browser checkpoint survives a newer-timestamp cloud save and another slot', () => {
  const first=createGame(42), remote=createGame(43);
  first.characters[0].name='Browser Progress'; first.inventory.zeny=9999;
  remote.characters[0].name='Old Cloud'; remote.inventory.zeny=500;
  const map=new Map(), storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  const name='save-pilot',realm='https://api.example.invalid';
  const {keys}=pickPlayerSave(storage,name,null,1,false,realm);
  // Model a pagehide checkpoint or another local disk snapshot with a later
  // timestamp. Hold eligibility is scoped, not tied to that timestamp.
  const earlier=encodeSave(remote,100), retained=encodeSave(first,101), staleCloud=encodeSave(remote,200);
  storage.setItem(keys.saveKey,earlier); storage.setItem(keys.backupKey,retained);
  assert.equal(holdUnconfirmedExit(storage,keys),true);
  const picked=pickPlayerSave(storage,name,{1:{savedAt:200},2:{savedAt:210}},1,false,realm);
  assert.deepEqual(picked.keys,keys);
  assert.notEqual(pickPlayerSave(storage,name,{1:{savedAt:200},2:{savedAt:210}},1,false,'other-realm').slot,1);
  assert.equal(retainUnconfirmedLocal(storage,keys,220),true);
  assert.equal(storage.getItem(keys.saveKey),retained);
  assert.equal(storage.getItem(keys.backupKey),retained);
  assert.equal(reconcileUnconfirmedExit(storage,keys,staleCloud,220),true);
  assert.equal(storage.getItem(keys.saveKey),retained);
  assert.equal(unconfirmedExitHeld(storage,keys),true);
  assert.equal(reconcileUnconfirmedExit(storage,keys,encodeSave(first,205),220),false);
  assert.equal(unconfirmedExitHeld(storage,keys),false);
  assert.equal(storage.getItem(keys.saveKey),retained);
});
