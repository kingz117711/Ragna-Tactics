import test from 'node:test';
import assert from 'node:assert/strict';
import {ALL_GEAR_SETS,BOSS_GEAR_COMBOS,ARMORY,GEAR_ITEMS,GEAR_SHOP} from '../src/data.js';
import {activeGearSets,addGearToBag,command,createGame,rollDroppedGearAffixes,rollGearAffixes,stats} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {enchantOptions} from '../src/gear-enchant-rules.js';
import {setFootwearRollAdmission} from '../src/footwear-walking.js';
import {setPlainEnchantDropsAdmission} from '../src/field-enchant-dust.js';

const gear=(itemId,extra={})=>({itemId,uid:itemId,refine:0,affixes:[],cards:[],...extra});

test('all items keep allowed base stats, fixed footwear speed, and only boss combinations activate',()=>{
 assert.ok(GEAR_ITEMS.armory_weapon_sword_150.atk===ARMORY.armory_weapon_sword_150.atk);
 assert.ok(GEAR_ITEMS.armory_field_150_armor.def===ARMORY.armory_field_150_armor.def);
 for(const item of Object.values(GEAR_ITEMS)){
  for(const stat of ['str','agi','vit','int','dex','luk','sp','crit','blindRes'])assert.ok(!(stat in item),item.name+' '+stat);
  if(item.slot!=='weapon')assert.equal(item.atk,undefined,item.name);
  if(item.slot==='footwear')assert.ok(item.walkSpeedPct>0&&item.walkSpeedPct<=50,item.name);
  else assert.equal(item.walkSpeedPct,undefined,item.name);
 }
 assert.equal(GEAR_ITEMS.armory_field_150_footwear.walkSpeedPct,36);
 // Boss combinations are the boss-flagged members of ALL_GEAR_SETS. The flat
 // rAthena combinations in GEAR_SETS also activate now, which is what
 // tests/sets.test.js has always specified; this test's subject is the boss ones.
 assert.ok(BOSS_GEAR_COMBOS.length>0&&BOSS_GEAR_COMBOS.every(x=>x.boss));
 assert.ok(ALL_GEAR_SETS.length>=BOSS_GEAR_COMBOS.length);
 const c=createGame(121).characters[0];
 Object.assign(c,{job:'runeKnight',level:150,gear:{}});
 for(const slot of ['armor','garment','footwear']) c.gear[slot]=gear('armory_set_150_strike_'+slot);
 assert.deepEqual(activeGearSets(c),[]);
 const def=BOSS_GEAR_COMBOS.find(x=>x.boss==='orcLord');
 c.gear={};
 for(const [i,roId] of def.items.entries()){
  const slot=def.slots[i];
  const key=Object.keys(GEAR_ITEMS).find(id=>String(GEAR_ITEMS[id].roId)===roId&&GEAR_ITEMS[id].slot===slot);
  assert.ok(key);c.gear[slot]=gear(key);
 }
 assert.ok(activeGearSets(c).some(s=>s.id===def.id));
});

test('stored rolls have no effect but save intact; applied enchant and refine still work',()=>{
 const s=createGame(125),c=s.characters[0],id='armory_weapon_sword_30';
 Object.assign(c,{job:'swordsman',level:40,gear:{weapon:gear(id)}});
 const baseline=stats(c);
 c.gear.weapon.affixes=[{id:'mighty',value:8}];
 assert.equal(stats(c).atk,baseline.atk);
 const decoded=decodeSave(encodeSave(s)).state;
 assert.deepEqual(decoded.characters[0].gear.weapon.affixes,[{id:'mighty',value:8}]);
 delete c.gear.weapon.affixes;
 c.gear.weapon.affixes=[];
 c.gear.weapon.refine=4;
 const refined=stats(c).atk;
 assert.ok(refined>baseline.atk);
 c.gear.weapon.enchant={version:1,sequence:1,misses:1,pending:null,applied:{normal:enchantOptions(GEAR_ITEMS[id]).map(({id,range})=>({id,value:range[1]})),special:null}};
 assert.ok(stats(c).atk>refined);
});

test('plain loot does not depend on field feature gates or alter legacy RNG; merchant stays plain',()=>{
 for(const state of [false,true]){
  setPlainEnchantDropsAdmission(state);setFootwearRollAdmission(state);
  const s=createGame(91), clone=structuredClone(s),item='mink_coat_2311';
  rollGearAffixes(clone,item);
  assert.deepEqual(rollDroppedGearAffixes(s,item),[]);
  assert.equal(s.seed,clone.seed);
  const c=s.characters[0];Object.assign(c,{job:'swordsman',level:60});s.inventory.zeny=500000;
  assert.ok(GEAR_SHOP.includes('armory_weapon_sword_30'));
  assert.equal(command(s,{type:'gear-buy',id:c.id,item:'armory_weapon_sword_30'}),null);
  assert.deepEqual(s.inventory.gearItems.find(x=>x.itemId==='armory_weapon_sword_30').affixes,[]);
 }
 setPlainEnchantDropsAdmission(false);setFootwearRollAdmission(false);
});

test('the acquisition switch hides new purchases while preserving old equipment',async()=>{
 const {setArmoryAdmission}=await import('../src/armory-save-admission.js');
 const s=createGame(88),c=s.characters[0],id='armory_weapon_sword_30';
 Object.assign(c,{job:'swordsman',level:32});s.inventory.zeny=5e5;
 const keep=addGearToBag(s,id);
 try{
   setArmoryAdmission(false);
   assert.match(command(s,{type:'gear-buy',id:c.id,item:id}),/not available/);
   assert.equal(command(s,{type:'gear-equip',ids:[c.id],uid:keep.uid,item:id,slot:'weapon'}),null);
   assert.equal(decodeSave(encodeSave(s)).state.characters[0].gear.weapon.itemId,id);
 }finally{setArmoryAdmission(true);}
});

test('paused Armory gear is not offered or staged by GM grants',async()=>{
 const {createGame}=await import('../src/sim.js');
 const {gmGrantSearch,gmGrantQuote,stageGmGrant}=await import('../src/gm-targeted-grants.js');
 const {setArmoryAdmission}=await import('../src/armory-save-admission.js');
 const id='armory_weapon_sword_30',state=createGame(41);
 const request={kind:'gear',id,amount:1},count=state.inventory.gearItems.length;
 try {
  setArmoryAdmission(false);
  assert.deepEqual(gmGrantSearch('gear',id),[]);
  assert.throws(()=>gmGrantQuote(state,request),/paused/);
  assert.throws(()=>stageGmGrant(state,request,Date.now()),/paused/);
  assert.equal(state.inventory.gearItems.length,count);
  setArmoryAdmission(true);
  assert.equal(gmGrantSearch('gear',id)[0].id,id);
  const granted=stageGmGrant(state,request,Date.now());
  assert.ok(granted.inventory.gearItems.some(item=>item.itemId===id));
 }finally{setArmoryAdmission(true);}
});
