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
