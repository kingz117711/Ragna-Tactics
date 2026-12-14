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
