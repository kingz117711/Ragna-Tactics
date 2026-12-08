import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,stats,tick,addGearToBag} from '../src/sim.js';
import {GEAR_ITEMS,MAPS,STEP} from '../src/data.js';
import {footwearWalkingBonus,rollFootwearWalking} from '../src/footwear-walking.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {needsExpandedSkillReader,validExpandedSkillShape} from '../src/skill-rank-save-protocol.js';

const fastest='progression_140_ranged_footwear';
const make=(itemId,value=null)=>({uid:'g10001',itemId,refine:0,affixes:value==null?[]:[{id:'fleet_footwear',value}]});
test('footwear rolls stay inside their tier and the combined walk bonus caps at 50%',()=>{
 for(const [tier,min,max] of [[90,2,6],[115,3,9],[140,5,14]]){
  const item=GEAR_ITEMS['progression_'+tier+'_ranged_footwear'];
  assert.equal(rollFootwearWalking(item,0).value,min);
  assert.equal(rollFootwearWalking(item,.999).value,max);
 }
 assert.equal(footwearWalkingBonus(GEAR_ITEMS[fastest],14),50);
 assert.equal(footwearWalkingBonus(GEAR_ITEMS.progression_140_ranged_armor,14),0);
 assert.equal(rollFootwearWalking(GEAR_ITEMS.progression_140_ranged_armor,0),null);
});

test('walking speed is separate from ASPD, gated by base level, and applies to real path travel',()=>{
 const run=(boots)=>{
  const s=createGame(65),c=s.characters[0],mapId='meadow';
  Object.assign(c,{job:'ranger',level:150,gear:boots?{footwear:boots}:{}});
  const pre=stats(c);const dest=MAPS.meadow.zones[0];
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
  s.maps[mapId].monsters=[];
  assert.equal(command(s,{type:'move',ids:[c.id],mapId,point:dest}),null);
  const idleMaps=new Set(Object.keys(s.maps).filter(id=>id!==mapId));
  let steps=0;while(c.order==='move'&&steps<1500){tick(s,STEP,{idleMaps,effects:false});steps++;}
  assert.equal(c.order,'hold');
  return {stats:pre,steps};
 };
 const base=run(),fast=run(make(fastest,14));
 assert.equal(fast.stats.footwearWalkPct,50);
 assert.ok(Math.abs(fast.stats.speed/base.stats.speed-1.5)<1e-7);
 // Farstrider boots also give ordinary gear stats; compare the same boots with
 // and without the roll to isolate the rolling effect from equipment DEX.
 const innate=run(make(fastest));
 assert.equal(fast.stats.aspd,innate.stats.aspd);
 assert.equal(fast.stats.interval,innate.stats.interval);
 assert.ok(fast.steps<innate.steps&&innate.steps<base.steps);
 const c=createGame(65).characters[0];c.level=139;c.gear.footwear=make(fastest,14);
 assert.equal(stats(c).footwearWalkPct,0);
});

test('only a valid compatible footwear roll triggers the protected save shape',()=>{
 const s=createGame(7);
 addGearToBag(s,fastest,[{id:'fleet_footwear',value:11}]);
 assert.equal(needsExpandedSkillReader(s),true);
 assert.equal(validExpandedSkillShape(s),true);
 const loaded=decodeSave(encodeSave(s)).state;
 assert.ok(loaded.inventory.gearItems.some(g=>g.affixes.some(a=>a.id==='fleet_footwear'&&a.value===11)));
 const bad=structuredClone(loaded);bad.inventory.gearItems.find(g=>g.itemId===fastest).itemId='progression_90_ranged_footwear';
 assert.equal(validExpandedSkillShape(bad),false);
 assert.throws(()=>decodeSave(encodeSave(bad)));
});
