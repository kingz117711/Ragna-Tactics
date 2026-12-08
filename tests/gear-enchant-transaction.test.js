import test from 'node:test';
import assert from 'node:assert/strict';
import {ENCHANT_MATERIAL as DUST} from '../src/gear-enchant-rules.js';
import {transactGearEnchant} from '../src/gear-enchant-transaction.js';

const items={dagger:{slot:'weapon',equipLevel:140}};
const gear=uid=>({uid,itemId:'dagger',refine:14,cards:['card'],affixes:[],saleLocked:true});
const save=()=>({characters:[{id:'c1',gear:{weapon:gear('worn')}}],inventory:{gearItems:[gear('bag')],materials:{[DUST]:8,ore:7}}});
const authority={cost:2,draws:{normalIds:['force','focus','reserve'],normalDraws:[0,.4,.9],gateDraw:.0,pickDraw:.0,rankDraw:.99}};
const roll=(s,uid,expectedSequence=0,extra={})=>transactGearEnchant(s,items,{action:'roll',uid,itemId:'dagger',expectedSequence,...extra},authority);
const settle=(s,uid,expectedSequence,accept)=>transactGearEnchant(s,items,{action:'settle',uid,itemId:'dagger',expectedSequence,accept});

test('paid bag preview survives JSON reload and follows exact item into an equipment slot',()=>{
  const initial=save();
  const paid=roll(initial,'bag');
  assert.equal(paid.inventory.materials[DUST],6);
  assert.equal(initial.inventory.materials[DUST],8);
  assert.equal(paid.characters,initial.characters);
  assert.equal(paid.inventory.gearItems[0].enchant.pending.result.special.id,'razor_focus');
  const reloaded=JSON.parse(JSON.stringify(paid));
  const oldWorn=reloaded.characters[0].gear.weapon;
  reloaded.characters[0].gear.weapon=reloaded.inventory.gearItems[0];
  reloaded.inventory.gearItems[0]=oldWorn;
  assert.equal(settle(reloaded,'worn',1,true),null);
  assert.equal(roll(reloaded,'bag',1),null);
  const applied=settle(reloaded,'bag',1,true);
  const changed=applied.characters[0].gear.weapon;
  assert.deepEqual({...changed,enchant:undefined},{...gear('bag'),enchant:undefined});
  assert.equal(changed.enchant.applied.special.id,'razor_focus');
  assert.equal(changed.enchant.pending,null);
  assert.equal(applied.inventory.materials[DUST],6);
  assert.equal(applied.inventory.materials.ore,7);
  assert.equal(settle(applied,'bag',1,true),null);
});

test('rejecting an equipped preview preserves the old item and does not refund dust',()=>{
  const paid=roll(save(),'worn');
  const rejected=settle(paid,'worn',1,false);
  assert.equal(rejected.characters[0].gear.weapon.enchant.applied,null);
  assert.equal(rejected.inventory.materials[DUST],6);
  assert.equal(roll(rejected,'worn'),null);
});

test('rejects unknown copies, duplicate UIDs, mismatched item, and existing legacy affixes',()=>{
  const state=save();
  assert.equal(roll(state,'missing'),null);
  assert.equal(roll(state,'bag',0,{itemId:'fake'}),null);
  state.inventory.gearItems.push(gear('worn'));
  assert.equal(roll(state,'worn'),null);
  state.inventory.gearItems[0].affixes=[{id:'force',value:8}];
  assert.equal(roll(state,'bag'),null);
  assert.equal(state.inventory.materials[DUST],8);
});

test('player-supplied cost and odds are ignored',()=>{
  const paid=roll(save(),'bag',0,{cost:0,draws:{gateDraw:1}});
  assert.equal(paid.inventory.materials[DUST],6);
  assert.equal(paid.inventory.gearItems[0].enchant.pending.result.special.id,'razor_focus');
  assert.equal(transactGearEnchant(save(),items,{action:'roll',uid:'bag',itemId:'dagger',expectedSequence:0,cost:2,draws:authority.draws}),null);
});

test('versioned enchant payload rejects invalid persisted ranks, stale previews and unknown versions',()=>{
  const valid=JSON.parse(JSON.stringify(roll(save(),'bag')));
  const entry=valid.inventory.gearItems[0];
  assert.equal(entry.enchant.version,1);
  assert.ok(settle(valid,'bag',1,true));
  for(const corrupt of [
    v=>{v.version=2;},
    v=>{v.pending.result.special.rank=5;},
    v=>{v.pending.result.special.rank=0;},
    v=>{v.pending.sequence=2;},
    v=>{v.pending.guaranteed=true;},
    v=>{v.pending.result.normal[0].value=9999;},
    v=>{v.misses=1;},
    v=>{v.cost=0;},
  ]){
    const copy=structuredClone(valid);
    corrupt(copy.inventory.gearItems[0].enchant);
    assert.equal(settle(copy,'bag',1,true),null);
    assert.equal(copy.inventory.materials[DUST],6);
  }
});
