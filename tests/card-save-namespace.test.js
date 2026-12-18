import {test} from 'node:test';
import assert from 'node:assert/strict';
import {effectiveCardSaveKeys,writerSaveKey,protectedCardSaveKeys,seedCardSave,cardCloudOptions,supportsCardSave} from '../src/card-save-namespace.js';

const legacy={saveKey:'old-primary',backupKey:'old-backup'};
const makeStorage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
const validate=JSON.parse;
test('shared lock, separate primary and backup; old writer cannot erase protected copy',()=>{
  const s=makeStorage();
  s.setItem(legacy.saveKey,'{"loot":1}');
  s.setItem(legacy.backupKey,'{"loot":0}');
  const protectedKeys=seedCardSave(s,legacy,'{"loot":1}',{validate,checkpoint:7,held:true});
  assert.equal(writerSaveKey(protectedKeys),legacy.saveKey);
  assert.equal(s.getItem(protectedKeys.saveKey+':cloud-checkpoint'),'7');
  assert.equal(s.getItem(protectedKeys.saveKey+':local-exit-hold'),'1');
  assert.equal(s.getItem(legacy.backupKey),'{"loot":0}');
  s.setItem(protectedKeys.saveKey,'{"loot":2,"rank":2}');
  s.setItem(legacy.saveKey,'{"loot":999}');
  assert.deepEqual(effectiveCardSaveKeys(s,legacy),protectedKeys);
  assert.equal(s.getItem(protectedKeys.saveKey),'{"loot":2,"rank":2}');
  s.setItem(protectedKeys.saveKey,'corrupted');
  assert.deepEqual(effectiveCardSaveKeys(s,legacy),protectedKeys);
  assert.equal(seedCardSave(s,legacy,'{"loot":999}',{validate,checkpoint:7}),null);
});
test('quota or validation failure does not touch legacy primary or backup or activate features',()=>{
  const s=makeStorage(), key=protectedCardSaveKeys(legacy).saveKey;
  s.setItem(legacy.saveKey,'{}');
  s.setItem(legacy.backupKey,'{"prior":1}');
  const base=s.setItem;s.setItem=(k,v)=>{if(k===key)throw new Error('quota');base(k,v);};
  assert.throws(()=>seedCardSave(s,legacy,'bad json',{validate,checkpoint:7}));
  assert.equal(seedCardSave(s,legacy,'{}',{validate,checkpoint:7}),null);
  assert.equal(effectiveCardSaveKeys(s,legacy),legacy);
  assert.equal(s.getItem(legacy.saveKey),'{}');
  assert.equal(s.getItem(legacy.backupKey),'{"prior":1}');
});
test('marked namespace never requests an unfenced write when capability is missing or ambiguous',()=>{
  const keys=protectedCardSaveKeys(legacy);
  for(const checkpoint of [undefined,0,'3',NaN,-1]) assert.equal(cardCloudOptions(keys,true,true,checkpoint),null);
  assert.equal(cardCloudOptions(keys,false,true,1),null);
  assert.equal(cardCloudOptions(keys,true,false,1),null);
  assert.deepEqual(cardCloudOptions(keys,true,true,1),{cardSaveProtocol:1,expectedCheckpoint:1});
  assert.deepEqual(cardCloudOptions(keys,true,true,null),{cardSaveProtocol:1,expectedCheckpoint:null});
  assert.deepEqual(cardCloudOptions(legacy,false,false,null),{expectedCheckpoint:undefined});
  for(const p of [null,{}, {cardSaveProtocol:2,saveCheckpointProtocol:1}, {cardSaveProtocol:1}, {cardSaveProtocol:1,saveCheckpointProtocol:1}]) assert.equal(supportsCardSave(p),false);
  assert.equal(supportsCardSave({cardSaveProtocol:1,saveCheckpointProtocol:1,cardSaveRouteProtocol:1}),true);
});

test('the protected client route never falls back on an old server 404',async()=>{
  const {cloudMe,cloudGetSave,cloudPutSave,cloudDeleteSave}=await import('../src/auth.js');
  const calls=[];
  const mock=async(url,init)=>{
    calls.push([new URL(url).pathname+new URL(url).search,init.method??'GET',init.body&&JSON.parse(init.body)]);
    return new Response(JSON.stringify({error:'Unknown route'}),{status:404});
  };
  const host='https://fixture.invalid', session='isolated-session', guard={cardSaveProtocol:1,expectedCheckpoint:7};
  const failure={status:404};
  await assert.rejects(cloudMe(host,session,mock,guard),failure);
  await assert.rejects(cloudGetSave(host,session,1,mock,{checkpoint:true,...guard}),failure);
  await assert.rejects(cloudPutSave(host,session,1,{state:{inventory:{}}},mock,guard),failure);
  await assert.rejects(cloudDeleteSave(host,session,1,mock,guard),failure);
  assert.deepEqual(calls,[
    ['/auth/me?cardSaveProtocol=1&armoryReader=1&skillRefundReader=1&jobCatchUpReader=1&tavernProtocol=1&mixedEnchantReader=1','GET',undefined],
    ['/save-protocol/v1/slots/1?checkpoint=1&cardSaveProtocol=1&armoryReader=1&skillRefundReader=1&jobCatchUpReader=1&tavernProtocol=1&mixedEnchantReader=1','GET',undefined],
    ['/save-protocol/v1/slots/1?armoryReader=1&skillRefundReader=1&jobCatchUpReader=1&tavernProtocol=1&mixedEnchantReader=1','PUT',{envelope:{state:{inventory:{}}},...guard}],
    ['/save-protocol/v1/slots/1?armoryReader=1&skillRefundReader=1&jobCatchUpReader=1&tavernProtocol=1&mixedEnchantReader=1','DELETE',guard],
  ]);
});

test('a pending digest recognizes committed, never written and unrelated newer checkpoints without replay',async()=>{
 const {cardMutationDigest,cardMutationMetaKey,resolveCardMutationIntent}=await import('../src/card-save-namespace.js');
 const keys=protectedCardSaveKeys(legacy), s=makeStorage();
 const intended='{"state":{"inventory":{"cards":{"poring":10},"rankedCards":{"poring":{"1":1}}}}}';
 const previous=await cardMutationDigest('{"state":{"inventory":{"cards":{"poring":12}}}}');
 const digest=await cardMutationDigest(intended);
 const intent={digest,expectedCheckpoint:10,nonce:'test-action'};
 s.setItem(cardMutationMetaKey(keys),JSON.stringify(intent));
 assert.doesNotMatch(s.getItem(cardMutationMetaKey(keys)),/inventory|poring|token/);
 assert.equal(resolveCardMutationIntent(intent,digest,11),'committed');
 assert.equal(resolveCardMutationIntent(intent,previous,10),'not-written');
 assert.equal(resolveCardMutationIntent(intent,previous,11),'unresolved');
 assert.equal(resolveCardMutationIntent(intent,digest,9),'unresolved');
 assert.equal(resolveCardMutationIntent({...intent,digest:'not-a-digest'},digest,11),'unresolved');
 assert.equal(resolveCardMutationIntent({...intent,expectedCheckpoint:null},digest,11),'committed');
});
