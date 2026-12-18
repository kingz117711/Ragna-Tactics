import {test} from 'node:test';
import assert from 'node:assert/strict';
import {towerPilotFlow} from '../src/tower-pilot-flow.js';

test('Tower waits for exact cloud readback and never requests a second payout when local adoption needs a retry',async()=>{
  let alive=true,cloudCheckpoint=11,settles=0,adopts=0,advanced=0;
  const flow=towerPilotFlow({
    ownerStillCurrent:()=>alive,flushField:async()=>12,
    readCloud:async()=>({checkpoint:cloudCheckpoint,envelope:{}}),
    adoptSnapshot:async()=>{adopts++;},
    client:{
      settle:async n=>{assert.equal(n,12);settles++;return {ok:true,receipt:{checkpoint:13}};},
      next:async n=>{assert.equal(n,13);advanced++;return {ok:true,frame:{floor:2}};}
    }
  });
  await assert.rejects(flow.settle(),/recorded/);
  assert.equal(settles,1);assert.equal(adopts,0);
  await assert.rejects(flow.next(),/Confirm/);
  cloudCheckpoint=13;
  assert.equal((await flow.settle()).checkpoint,13);
  assert.equal(settles,1);assert.equal(adopts,1);
  assert.equal((await flow.next()).floor,2);assert.equal(advanced,1);
  alive=false;await assert.rejects(flow.settle(),/account changed/);
  assert.equal(settles,1);
});

test('Tower preserves the settlement checkpoint after network loss and repeats Next without a fresh write',async()=>{
  let flushes=0,settles=0,advances=0;
  const receipt={attemptId:'a',floor:6,checkpoint:22};
  const flow=towerPilotFlow({
    ownerStillCurrent:()=>true,flushField:async()=>{flushes++;return 21;},
    readCloud:async()=>({checkpoint:22,envelope:{}}),adoptSnapshot:async()=>{},
    client:{
      settle:async n=>{assert.equal(n,21);if(++settles===1)throw Error('lost settlement response');return {ok:true,receipt};},
      next:async n=>{assert.equal(n,22);if(++advances===1)throw Error('lost advance response');return {ok:true,frame:{floor:7}};}
    }
  });
  await assert.rejects(flow.settle(),/lost settlement/);
  assert.deepEqual(await flow.settle(),receipt);
  await assert.rejects(flow.next(),/lost advance/);
  assert.deepEqual(await flow.settle(),receipt);
  assert.equal((await flow.next()).floor,7);
  assert.equal(flushes,1);
  assert.equal(settles,2);
});

test('a recovered settled floor adopts the existing hosted receipt without rewriting the field save',async()=>{
  const receipt={attemptId:'a',floor:6,checkpoint:22};
  const flow=towerPilotFlow({
    ownerStillCurrent:()=>true,flushField:async()=>assert.fail('must not overwrite the receipt checkpoint'),
    readCloud:async()=>({checkpoint:22,envelope:{}}),adoptSnapshot:async()=>{},
    client:{
      getReceipt:()=>receipt,settle:async()=>assert.fail('receipt already committed'),
      next:async n=>{assert.equal(n,22);return {ok:true,frame:{floor:7}};}
    }
  });
  assert.deepEqual(await flow.settle(),receipt);
  assert.equal((await flow.next()).floor,7);
});
