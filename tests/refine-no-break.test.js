import test from 'node:test';
import assert from 'node:assert/strict';
import {rankAfterRefineFailure} from '../src/refine-economy-proposal.js';
import {createGame,command} from '../src/sim.js';
import {GEAR_ITEMS,refineCost,refineSuccessPercent} from '../src/data.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

function runAttempt(seed,rank,place,itemId){
 const s=createGame(seed), c=s.characters[0], item=GEAR_ITEMS[itemId];
 const affixes=[{id:item.slot==='weapon'?'mighty':'sturdy',value:3}];
 const preserved={uid:'forge-test-roll',itemId,refine:rank,affixes,cards:['poring'],cardStars:[2],saleLocked:true};
 assert.ok(item.refineable);assert.ok(item.slots>=1);
 if(place==='bag'){s.inventory.gearItems.push(preserved); s.inventory.gear[itemId]=(s.inventory.gear[itemId]||0)+1;}
 else c.gear[item.slot]=preserved;
 const {material,amount,zeny}=refineCost(item,rank);
 s.inventory.zeny=zeny+173;s.inventory.items[material]=amount+2;s.seed=seed;
 assert.equal(command(s,{type:'refine-gear',ids:[c.id],uid:preserved.uid}),null);
 const changed=(place==='bag'?s.inventory.gearItems.find(x=>x.uid===preserved.uid):c.gear[item.slot]);
 assert.equal(changed.uid, 'forge-test-roll');
 assert.deepEqual(changed.cards,['poring']);assert.deepEqual(changed.cardStars,[2]);assert.equal(changed.saleLocked,true);
 assert.deepEqual(changed.affixes,affixes);
 assert.equal(s.inventory.items[material],2);
 assert.equal(s.inventory.zeny,173);
 return {s,c,changed};
}

for(const [rank,place,id] of [[7,'worn','knife'],[10,'bag','knife'],[11,'bag','knife'],[14,'worn','knife'],[15,'bag','knife'],[17,'worn','knife'],[18,'bag','knife'],[19,'worn','knife'],[4,'bag','mink_coat_2311']])
 test(`failed +${rank+1} refinement respects the milestone on ${place} gear`,()=>{
  const results=[2021,1892].map(seed=>runAttempt(seed,rank,place,id));
  const floor=[17,14,10].find(value=>value<=rank)||0;
  const failedRank=Math.max(floor,rank-1);
  const failure=results.find(x=>x.changed.refine===failedRank);
  assert.ok(failure,'fixture should include a failure');
  for(const x of results)assert.ok(x.changed.refine===failedRank||x.changed.refine===rank+1);
  const restored=decodeSave(encodeSave(failure.s,1000),1000).state;
  const same=(place==='bag'?restored.inventory.gearItems.find(i=>i.uid==='forge-test-roll'):restored.characters[0].gear.weapon);
  assert.deepEqual(same,failure.changed);
  assert.equal(restored.inventory.cards.poring||0,0);
 });
test('guaranteed refinement keeps its current costs and advances one rank',()=>{
 assert.equal(refineSuccessPercent(GEAR_ITEMS.knife,0),100);
 assert.deepEqual(refineCost(GEAR_ITEMS.knife,0),{material:'phracon',zeny:50,amount:1});
 assert.equal(runAttempt(41,0,'bag','knife').changed.refine,1);
});
test('insufficient ores leave a worn item, costs, and socketed cards alone',()=>{
 const s=createGame(41),c=s.characters[0];
 c.gear.weapon={uid:'worn-test',itemId:'knife',refine:8,affixes:[],cards:['poring']};
 s.inventory.zeny=2000;s.inventory.items.phracon=0;
 assert.match(command(s,{type:'refine-gear',ids:[c.id],uid:'worn-test'}),/needs 1 Phracon/);
 assert.equal(c.gear.weapon.refine,8);assert.equal(s.inventory.zeny,2000);
 assert.deepEqual(c.gear.weapon.cards,['poring']);
});

test('rank floors follow already reached milestones and require no new save field',()=>{
  assert.deepEqual([9,10,11,13,14,15,16,17,18,19].map(rankAfterRefineFailure),[8,10,10,12,14,14,15,17,17,18]);
});
