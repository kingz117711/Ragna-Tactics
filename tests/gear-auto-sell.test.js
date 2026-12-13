import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame, command, receiveRegularFieldGear, sellPrice, stats, addGearToBag} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {AUTO_SALE_IDS, MAX_TRADE_BALANCE, quoteAutoSaleDrop, isAutoSaleItem} from '../src/trade-in.js';
import {armoryAdmitted,setArmoryAdmission} from '../src/armory-save-admission.js';
const rule=(ids,maxAffixes=1)=>({maxAffixes,entries:ids.map(id=>[id,sellPrice(id)])});
const gear=(details={})=>({uid:'new',itemId:'knife',refine:0,affixes:[],...details});
const fixture=()=>{const s=createGame(71);s.inventory.gearItems=[];s.inventory.gear={};return s;};

test('off by default; rule confirmation is exact and never sweeps existing equipment',()=>{
  const s=fixture(); const g=addGearToBag(s,'knife');
  const original=JSON.stringify(s.inventory);
  assert.equal(s.inventory.autoSale,undefined);
  for (const invalid of [rule(['knife','knife']),rule(['clip']),rule(['knife'],4),{...rule(['knife']),entries:[['knife',1]]}]) {
    assert.match(command(s,{type:'gear-auto-sell',rule:invalid}),/Review them again/);
    assert.equal(JSON.stringify(s.inventory),original);
  }
  const selected=rule(['knife','cotton_shirt']);
  assert.equal(command(s,{type:'gear-auto-sell',rule:selected}),null);
  assert.deepEqual(s.inventory.gearItems,[g]);
  assert.deepEqual(s.inventory.gear,{knife:1});
  assert.equal(s.inventory.zeny,150);
  assert.deepEqual(decodeSave(encodeSave(s)).state.inventory.autoSale,selected);
  assert.equal(command(s,{type:'gear-auto-sell',rule:null}),null);
  assert.equal(receiveRegularFieldGear(s,'knife',[]).zeny,0);
  const invalid=JSON.parse(encodeSave(s));
  invalid.state.inventory.autoSale={entries:[['clip',1000]],maxAffixes:1};
  const safe=decodeSave(JSON.stringify(invalid)).state;
  assert.equal(safe.inventory.autoSale,undefined);
  assert.deepEqual(safe.inventory.gearItems,s.inventory.gearItems);
});

test('protects rare rolls, sets/non-allowlisted gear, locked/refined/slotted/worn, existing UID and price changes',()=>{
  const s=fixture();
  const quote=(item,price=sellPrice)=>quoteAutoSaleDrop(s,item,price);
  assert.equal(command(s,{type:'gear-auto-sell',rule:rule(['knife'])}),null);
  assert.equal(quote(gear()),sellPrice('knife'));
  assert.equal(quote(gear({affixes:[{id:'mighty',value:2}]})),0);
  for(const details of [
    {itemId:'bow'},{affixes:[{id:'mighty',value:8}]},{affixes:[{id:'toad',value:1}]},
    {affixes:[{id:'mighty',value:2},{id:'arcane',value:3}]},{saleLocked:true},
    {refine:1},{cards:['poring']}
  ]) assert.equal(quote(gear(details)),0,JSON.stringify(details));
  const lowCombo={affixes:[{id:'mighty',value:2},{id:'arcane',value:3}]};
  assert.equal(command(s,{type:'gear-auto-sell',rule:rule(['knife'],3)}),null);
  assert.equal(quote(gear(lowCombo)),0);
  assert.equal(quote(gear({affixes:[{id:'mighty',value:8},{id:'arcane',value:3}]})),0);
  assert.equal(quote(gear(),()=>sellPrice('knife')+1),0);
  s.inventory.gearItems.push(gear()); assert.equal(quote(gear()),0);
  s.inventory.gearItems.pop(); s.characters[0].gear.weapon=gear(); assert.equal(quote(gear()),0);
  delete s.characters[0].gear.weapon; s.inventory.zeny=MAX_TRADE_BALANCE;
  assert.equal(quote(gear()),0);
  assert.equal(receiveRegularFieldGear(s,'knife',[]).zeny,0);
  assert.equal(s.inventory.gearItems.length,1);
});

test('future common sale preserves IDs, discoveries, other inventory and RNG; protected pickups stay',()=>{
  const off=fixture(),on=structuredClone(off);
  assert.equal(command(on,{type:'gear-auto-sell',rule:rule(['knife'])}),null);
  const regular=[], valuable=[{id:'mighty',value:8}];
  const sold=receiveRegularFieldGear(on,'knife',regular), kept=receiveRegularFieldGear(off,'knife',regular);
  assert.equal(sold.zeny,sellPrice('knife'));
  assert.deepEqual(sold.item,kept.item);
  const a=receiveRegularFieldGear(on,'knife',valuable), b=receiveRegularFieldGear(off,'knife',valuable);
  assert.equal(a.zeny,0);assert.deepEqual(a,b);
  assert.equal(on.nextId,off.nextId);assert.equal(on.seed,off.seed);
  for(const key of ['cards','items','materials'])assert.deepEqual(on.inventory[key],off.inventory[key]);
  assert.deepEqual(on.collection,off.collection);
  assert.deepEqual(on.inventory.gearItems,[a.item]);
});

test('real regular kill auto-sells the seeded common drop, but the same elite source never does',()=>{
  // This test exercises legacy common drops, not the protected Armory pool.
  const admitted=armoryAdmitted();setArmoryAdmission(false);
  try {
  const initial=fixture(),c=initial.characters[0];
  Object.assign(c,{job:'runeKnight',jobLevel:60,level:120,skills:{bash:5},activeSkills:['bash'],activeSkill:'bash'});
  assert.equal(command(initial,{type:'deploy',mapId:'meadow',ids:[c.id]}),null);
  initial.maps={meadow:initial.maps.meadow};
  const allowed=AUTO_SALE_IDS.filter(isAutoSaleItem);
  const defeat=(state,seed,elite)=>{
    const c=state.characters[0];const m=state.maps.meadow.monsters.find(v=>!v.isFieldMvp&&!v.isMiniBoss);
    Object.assign(c,{x:m.x,y:m.y,cooldown:0,skillTimers:{},attackFlash:0,hp:stats(c).hp,sp:stats(c).sp});
    Object.assign(m,{isElite:elite,hp:1,rewarded:false,respawn:0,timer:60});
    assert.equal(command(state,{type:'focus',ids:[c.id],targetId:m.id}),null);
    state.seed=Math.imul(seed,2654435761)>>>0;
    const result=command(state,{type:'skill',ids:[c.id]});
    if(!m.rewarded){assert.match(result||'',/Skill needs SP/);return false;}
    assert.equal(result,null);
    return true;
  };
  const make=()=>{const s=structuredClone(initial);assert.equal(command(s,{type:'gear-auto-sell',rule:rule(allowed)}),null);return s;};
  let match;const probe=make();
  for(let seed=1;seed<=4000;seed++){
    const off=structuredClone(initial);if(!defeat(off,seed,false))continue;
    const item=off.inventory.gearItems.find(i=>quoteAutoSaleDrop(probe,i,sellPrice));
    if(item){match={seed,off,item};break;}
  }
  assert.ok(match,'seeded common plain kill exists');
  const {seed,off,item}=match,on=make();
  assert.ok(defeat(on,seed,false));
  assert.ok(!on.inventory.gearItems.some(i=>i.uid===item.uid));
  assert.equal(on.inventory.zeny-off.inventory.zeny,sellPrice(item.itemId));
  assert.equal(on.seed,off.seed);assert.equal(on.nextId,off.nextId);
  assert.deepEqual(on.collection,off.collection);
  assert.match(on.journal.map(j=>j.message).join(' '),/Auto-sold/);
  const elite=make(),eliteOff=structuredClone(initial);
  assert.ok(defeat(elite,seed,true));assert.ok(defeat(eliteOff,seed,true));
  assert.deepEqual(elite.inventory.gearItems,eliteOff.inventory.gearItems);
  assert.equal(elite.inventory.zeny,eliteOff.inventory.zeny);
  } finally {setArmoryAdmission(admitted);}
});
