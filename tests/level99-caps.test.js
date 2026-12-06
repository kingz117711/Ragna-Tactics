import { baseStatCapForLevel, aspdCapForLevel } from '../src/advanced-stat-caps.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_BASE_LEVEL } from '../src/data.js';
import { autoAllocationPlan, command, createGame, stats } from '../src/sim.js';
import { statAllocationReview } from '../src/stat-allocation-review.js';
import { decodeSave, encodeSave } from '../src/persistence.js';

test('advanced caps unlock at Base Lv. 99; the max Base Level remains 150',()=>{
  assert.equal(MAX_BASE_LEVEL,150);
  assert.deepEqual([98,99,100,150].map(baseStatCapForLevel),[99,120,120,120]);
  assert.deepEqual([98,99,100,150].map(aspdCapForLevel),[190,192,192,192]);
  const s=createGame(2),c=s.characters[0];Object.assign(c,{job:'thief',level:98,attributes:{agi:98,dex:45}});
  assert.equal(stats(c).maxAspd,190);
  assert.ok(stats(c).interval>=.2);
  assert.equal(command(s,{type:'allocate',ids:[c.id],points:{agi:1}}),'Base attributes cap at 99.');
  assert.equal(statAllocationReview(c,{agi:1}),null);
  const plan=autoAllocationPlan(c,40000);
  assert.equal(plan.agi,undefined);
  assert.ok(Object.entries(plan).every(([id,count])=>(c.attributes[id]||0)+count<=98));
  c.level=99;
  assert.equal(stats(c).maxAspd,192);
  c.attributes={agi:98};
  assert.equal(command(s,{type:'allocate',ids:[c.id],points:{agi:1}}),null);
  assert.equal(stats(c).roAttributes.agi.base,100);
});

test('legacy base points above 99 survive saving, are inactive below Lv. 99, and are restored at Lv. 99',()=>{
  const s=createGame(2),c=s.characters[0];
  Object.assign(c,{level:98,attributes:{agi:104}});
  const decoded=decodeSave(encodeSave(s)).state.characters[0];
  assert.equal(decoded.attributes.agi,104);
  assert.equal(stats(decoded).roAttributes.agi.base,99);
  assert.equal(stats(decoded).roAttributes.agi.nextCost,null);
  assert.ok(statAllocationReview(decoded,{str:1}));
  decoded.level=99;
  assert.equal(stats(decoded).roAttributes.agi.base,105);
  assert.notEqual(stats(decoded).roAttributes.agi.nextCost,null);
});
