import test from 'node:test';
import assert from 'node:assert/strict';
import {addGearToBag,autoGearPlan,command,createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {collectGearWorkbench} from '../src/gear-workbench.js';

function setup(job,weapon){
 const s=createGame(784),c=s.characters[0];
 Object.assign(c,{job,level:89,jobLevel:50});
 const shield=addGearToBag(s,'buckler'), main=addGearToBag(s,weapon);
 Object.assign(shield,{refine:7,cards:['pupa'],cardStars:[1],saleLocked:true});
 const equip=(slot,item)=>command(s,{type:'gear-equip',ids:[c.id],slot,item:item.itemId,uid:item.uid});
 return {s,c,shield,main,equip};
}

for(const [job,weapon] of [['assassin','infiltrator_1267'],['assassinCross','infiltrator_1267'],['guillotineCross','infiltrator_1267'],['archer','bow'],['hunter','bow'],['ranger','bow'],['knight','armory_weapon_greatsword_80'],['blacksmith','armory_weapon_axe_80'],['wizard','armory_weapon_staff_80'],['gunslinger','armory_weapon_rifle_80']]){
 test(job+' blocks a shield and safely returns the exact copy when changing to a two-handed weapon',()=>{
  const {s,c,shield,main,equip}=setup(job,weapon);
  assert.equal(equip('shield',shield),null);
  assert.equal(equip('weapon',main),null);
  assert.equal(c.gear.shield,undefined);
  assert.equal(s.inventory.gearItems.find(i=>i.uid===shield.uid),shield);
  assert.match(equip('shield',shield),/uses both hands/);
  assert.equal(s.inventory.gear.buckler,1);
  const view=collectGearWorkbench(c,s.inventory.gearItems,{slot:'shield',scope:'slot'});
  assert.ok(!view.groups.length);
  assert.match(view.unavailable.flatMap(group=>group.rows).find(row=>row.instance.uid===shield.uid)?.reason??'',/uses both hands/);
  assert.ok(!autoGearPlan(s,c).changes.some(row=>row.slot==='shield'));
  assert.equal(command(s,{type:'gear-unequip',ids:[c.id],slot:'weapon'}),null);
  assert.equal(equip('shield',shield),null,'a shield is usable again after clearing the weapon');
 });
 test(job+' old illegal loadout moves the original shield to bag exactly once',()=>{
  const {s,c,shield,main,equip}=setup(job,weapon);
  assert.equal(equip('shield',shield),null);
  s.inventory.gearItems=s.inventory.gearItems.filter(i=>i!==main);
  if(--s.inventory.gear[weapon]===0)delete s.inventory.gear[weapon];
  c.gear.weapon=main;
  const once=decodeSave(encodeSave(s)).state, twice=decodeSave(encodeSave(once)).state;
  for(const loaded of [once,twice]){
   assert.equal(loaded.characters[0].gear.shield,undefined);
   assert.equal(loaded.characters[0].gear.weapon.uid,main.uid);
   const saved=loaded.inventory.gearItems.filter(i=>i.uid===shield.uid);
   assert.deepEqual(saved,[shield]);
   assert.equal(loaded.inventory.gear.buckler,1);
  }
 });
}

test('Auto Gear can choose a katar or bow without filling the opposite hand',()=>{
 for(const [job,buildId,weapon] of [['guillotineCross','gc-ripper','armory_weapon_katar_150'],['ranger','ranger-sniper','armory_weapon_bow_150']]){
  const {s,c,shield,main}=setup(job,weapon);
  Object.assign(c,{buildId,level:150,jobLevel:70}); shield.saleLocked=false;
  const plan=autoGearPlan(s,c);
  assert.equal(plan.changes.find(row=>row.slot==='weapon')?.after.uid,main.uid);
  assert.ok(!plan.changes.some(row=>row.slot==='shield'||row.slot==='offhand'));
  assert.equal(command(s,{type:'gear-auto-apply',ids:[c.id],key:plan.key}),null);
  assert.equal(c.gear.weapon.uid,main.uid);
  assert.equal(c.gear.shield,undefined);
 }
});

test('a full legacy bag still loads and preserves the returned shield after saving again',()=>{
 const {s,c,shield,main,equip}=setup('hunter','bow');
 assert.equal(equip('shield',shield),null);
 c.gear.weapon=main;
 s.inventory.gearItems=Array.from({length:10_000},(_,i)=>({uid:'old-'+i,itemId:'sword',refine:0,affixes:[]}));
 s.inventory.gear={sword:10_000};
 const converted=decodeSave(encodeSave(s)).state;
 assert.equal(converted.characters[0].gear.shield,undefined);
 assert.equal(converted.characters[0].gear.weapon.uid,main.uid);
 assert.equal(converted.inventory.gear.sword,10_000);
 assert.deepEqual(decodeSave(encodeSave(converted)).state.inventory.gearItems.filter(x=>x.uid===shield.uid),[shield]);
});
