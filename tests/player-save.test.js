import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pickPlayerSave,saveEnvelopeTime} from '../src/player-save.js';
import {saveKeysFor} from '../src/persistence.js';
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
