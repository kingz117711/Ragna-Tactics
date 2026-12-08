import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveForgeMutationIntent,validForgeMutationReadback,readForgeCheckpoint} from '../src/forge-enchant-client.js';
import {createGame,command} from '../src/sim.js';
import {bulkGearProtection} from '../src/trade-in.js';
test('reload trusts the prior confirmed checkpoint or newer cloud progress; it never repeats a spend',()=>{
  const marker={kind:'gear-enchant',expectedCheckpoint:47};
  assert.equal(resolveForgeMutationIntent(marker,46),'unresolved');
  assert.equal(resolveForgeMutationIntent(marker,null),'unresolved');
  assert.equal(resolveForgeMutationIntent({},47),'unresolved');
  assert.equal(resolveForgeMutationIntent(marker,47),'not-written');
  assert.equal(resolveForgeMutationIntent(marker,48),'committed');
});
test('acknowledgement but not matching cloud readback cannot make a roll visible',()=>{
  const envelope={savedAt:100,state:{}};
  const ack={ok:true,checkpoint:21,envelope}, read={checkpoint:21,envelope};
  assert.ok(validForgeMutationReadback(20,ack,read));
  assert.ok(!validForgeMutationReadback(21,ack,read));
  assert.ok(!validForgeMutationReadback(20,ack,{...read,checkpoint:22}));
  assert.ok(!validForgeMutationReadback(20,ack,{...read,envelope:{savedAt:99,state:{}}}));
});
test('both merchant sale flows keep protected paid records instead of breaking cloud sync',()=>{
  const s=createGame(3), item=s.inventory.gearItems[0];
  item.enchant={version:1,sequence:1,misses:1,pending:null,applied:null};
  assert.equal(bulkGearProtection(item,new Set()),'Forge enchant');
  assert.match(command(s,{type:'gear-sell',uid:item.uid,confirmLoss:true}),/cannot be sold/);
  assert.match(command(s,{type:'gear-sell-bulk',uids:[item.uid],expectedZeny:1}),/Forge enchant/);
  assert.ok(s.inventory.gearItems.includes(item));
});

test('a transient checkpoint read failure repeats only the read once',async()=>{
  let count=0;
  const snapshot={checkpoint:8,envelope:{savedAt:1,state:{}}};
  const actual=await readForgeCheckpoint(async()=>{
    if(++count===1)throw Object.assign(Error('Cloud busy'),{status:503});
    return snapshot;
  });
  assert.equal(actual,snapshot);
  assert.equal(count,2);
  count=0;
  await assert.rejects(readForgeCheckpoint(async()=>{count++;throw Error('Disconnected');}),/Disconnected/);
  assert.equal(count,2);
});

test('a changed account or rejected reader never retries the checkpoint',async()=>{
  let count=0;
  await assert.rejects(readForgeCheckpoint(async()=>{count++;throw Error('Disconnected');},()=>false),/Disconnected/);
  assert.equal(count,1);
  count=0;
  await assert.rejects(readForgeCheckpoint(async()=>{
    count++;throw Object.assign(Error('Update needed'),{status:428});
  }),{status:428});
  assert.equal(count,1);
});
