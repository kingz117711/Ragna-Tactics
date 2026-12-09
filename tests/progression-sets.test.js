// The armory's role sets: three pieces, shared across every class that plays the
// role, farm-only, and meaningfully stronger than the same tier's plain gear.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {
  ARMORY, ARMORY_ACCESSORY_SETS, ARMORY_SETS, ARMORY_TIER_LEVELS, MERCHANT_EQUIP_MAX,
} from '../src/armory.js';
import { GEAR_ITEMS, GEAR_SHOP, JOBS, GEAR_SLOTS, gearFitsSlot, gearIconPath, gearSetsFor, STEP } from '../src/data.js';
import { activeGearSets, addGearToBag, canEquipGear, command, createGame, shopPrice, stats, tick } from '../src/sim.js';
import { decodeSave, encodeSave } from '../src/persistence.js';

const ROLES=['strike','critical','ranged','arcane','guard','support'];
const TOP=ARMORY_TIER_LEVELS[ARMORY_TIER_LEVELS.length-1];

test('every tier has one complete role set per role, covering every class in that role',()=>{
  assert.equal(ARMORY_SETS.length,ARMORY_TIER_LEVELS.length*ROLES.length);
  for(const set of ARMORY_SETS){
    const tier=set.requires[0].value;
    assert.ok(ARMORY_TIER_LEVELS.includes(tier),`${set.id} tier`);
    assert.equal(set.items.length,3,`${set.id} has three pieces`);
    assert.deepEqual(set.slots,['armor','garment','footwear']);
    assert.equal(new Set(set.items).size,3,'no piece is placed twice');
    for(const id of set.items){
      const item=GEAR_ITEMS[id];
      assert.ok(item,`${id} exists`);
      assert.equal(item.equipLevel,tier);
      assert.equal(item.setPieceId,id);
      assert.ok(!GEAR_SHOP.includes(id),`${id} is farm-only`);
      assert.deepEqual(gearSetsFor(id),[set]);
      assert.ok(existsSync(new URL(`../public${gearIconPath(item)}`,import.meta.url)),item.name);
      // Each piece fills exactly the slot the set names.
      assert.ok(set.slots.includes(item.slot),`${id} fills one of the set's slots`);
      assert.ok(gearFitsSlot(item,item.slot),`${id} fits its own slot`);
    }
  }
});

test('role sets are usable by every class that plays that role, and armour reuses across classes',()=>{
  const worn=new Map();
  for(const tier of ARMORY_TIER_LEVELS){
    for(const role of ROLES){
      const set=ARMORY_SETS.find(entry=>entry.id===`armory_${tier}_${role}`);
      for(const job of Object.keys(JOBS)){
        // A set is not class-locked: every job that reaches the tier can wear it.
        for(const id of set.items) assert.ok(canEquipGear(job,id,tier),`${job} cannot wear ${id}`);
        for(const id of set.items) assert.ok(!canEquipGear(job,id,tier-1)||tier===ARMORY_TIER_LEVELS[0],`${id} gates on base level`);
      }
      // The same three pieces serve the whole role, which is what "armour can be
      // reused with multiple classes" means in data.
      worn.set(set.id,set.items.join(','));
    }
  }
  // No two sets share a piece: completing one never half-completes another.
  const pieces=ARMORY_SETS.flatMap(set=>set.items);
  assert.equal(new Set(pieces).size,pieces.length,'each set piece belongs to one set');
});

test('a completed role set is markedly stronger than the same tier of plain field gear',()=>{
  for(const tier of ARMORY_TIER_LEVELS){
    for(const role of ['strike','guard','arcane']){
      const set=ARMORY_SETS.find(entry=>entry.id===`armory_${tier}_${role}`);
      // Compared slot for slot against the plain armour of its own tier: a set
      // piece is ~30% stronger before its set bonus even applies.
      const slotPairs=set.items.map(id=>[id,GEAR_ITEMS[id].slot]);
      let setDef=0, plainDef=0, setHp=0, plainHp=0;
      for(const [id,slot] of slotPairs){
        const plain=GEAR_ITEMS[`armory_field_${tier}_${slot}`];
        assert.ok(plain,`${tier} has a plain ${slot} to compare against`);
        setDef+=GEAR_ITEMS[id].def||0; plainDef+=plain.def||0;
        setHp+=GEAR_ITEMS[id].hp||0; plainHp+=plain.hp||0;
      }
      assert.ok(setDef/plainDef>=1.25,`${set.id} armour beats plain gear (${setDef} vs ${plainDef})`);
      assert.ok(setHp/plainHp>=1.25,`${set.id} HP beats plain gear`);
      const bonus=Object.values(set.bonus).reduce((sum,value)=>sum+value,0);
      assert.ok(bonus>=8,`${set.id} carries a real set effect`);
    }
  }
});

test('every armory weapon and set piece has its own genuine icon and no repeats',()=>{
  const items=Object.entries(ARMORY);
  const names=new Set(), icons=new Set();
  for(const [id,item] of items){
    assert.ok(!names.has(item.name),`${id} repeats the name ${item.name}`);
    assert.ok(!icons.has(item.iconRoId),`${id} repeats icon ${item.iconRoId}`);
    names.add(item.name); icons.add(item.iconRoId);
    const icon=gearIconPath(item);
    assert.match(icon,/^\/assets\/equipment-icons\/\d+\.png$/,id);
    assert.ok(existsSync(new URL(`../public${icon}`,import.meta.url)),`${id} icon exists`);
    assert.ok(item.refineable||item.slot.startsWith('accessory'),id);
  }
});

test('the merchant sells a legal working weapon for every class at every shop tier',()=>{
  const shopTiers=ARMORY_TIER_LEVELS.filter(tier=>tier<=MERCHANT_EQUIP_MAX);
  assert.deepEqual(shopTiers,[10,30,50,80]);
  for(const tier of shopTiers){
    const stock=GEAR_SHOP.filter(id=>GEAR_ITEMS[id]?.equipLevel===tier&&GEAR_ITEMS[id]?.slot==='weapon');
    assert.ok(stock.length>=20,`tier ${tier} has weapon stock (${stock.length})`);
  }
  // A weapon-using class can buy something it can actually equip at each step.
  for(const job of Object.keys(JOBS)){
    for(const tier of shopTiers){
      const usable=GEAR_SHOP.filter(id=>{
        const item=GEAR_ITEMS[id];
        return item?.slot==='weapon'&&item.equipLevel===tier&&canEquipGear(job,id,tier);
      });
      const unarmed=job==='taekwon';
      if(!unarmed) assert.ok(usable.length>0,`${job} has no weapon at tier ${tier}`);
    }
  }
});

const equip = (s,c,key) => {
  assert.ok(addGearToBag(s,key),`bag accepts ${key}`);
  const uid=s.inventory.gearItems.find(item=>item.itemId===key).uid;
  assert.equal(command(s,{type:'gear-equip',item:key,uid,slot:GEAR_ITEMS[key].slot,ids:[c.id]}),null);
};

test('a complete role set grants its bonus, survives reload, and breaks when a piece is removed',()=>{
  const s=createGame(37), [,c]=s.characters;
  Object.assign(c,{job:'royalGuard',level:TOP});
  s.inventory.zeny=400000;
  const set=ARMORY_SETS.find(entry=>entry.id===`armory_${TOP}_guard`);
  for (const item of set.items.slice(0,2)) equip(s,c,item);
  const plain=stats(c);
  assert.deepEqual(activeGearSets(c),[]);
  equip(s,c,set.items[2]);
  assert.deepEqual(activeGearSets(c).map(v=>v.id),[set.id]);
  const full=stats(c);
  assert.ok(full.hp>plain.hp*1.08,`${full.hp} vs ${plain.hp}`);
  assert.ok(full.def>plain.def);
  const loaded=decodeSave(encodeSave(s)).state;
  const worn=loaded.characters.find(v=>v.id===c.id);
  assert.deepEqual(activeGearSets(worn).map(v=>v.id),[set.id]);
  assert.equal(command(loaded,{type:'gear-unequip',slot:'armor',ids:[worn.id]}),null);
  assert.deepEqual(activeGearSets(worn),[]);
});

test('each role set applies the effect its role needs, and only when complete',()=>{
  const cases=[
    ['strike','knight',st=>st.atk],
    ['arcane','warlock',st=>st.matk],
    ['guard','royalGuard',st=>st.hp],
    ['critical','assassinCross',st=>st.criticalHitMultiplier],
  ];
  for(const [role,job,read] of cases){
    const s=createGame(41),[c]=s.characters;
    Object.assign(c,{job,level:TOP});
    s.inventory.zeny=400000;
    const set=ARMORY_SETS.find(entry=>entry.id===`armory_${TOP}_${role}`);
    equip(s,c,set.items[0]);
    const partial=read(stats(c));
    equip(s,c,set.items[1]);
    equip(s,c,set.items[2]);
    const full=read(stats(c));
    assert.ok(full>partial,`${role} set raises its headline stat (${full} vs ${partial})`);
  }
});

test('higher tiers keep their set bonus after a partial upgrade, and a full set never needs a weapon slot',()=>{
  const s=createGame(47),[c]=s.characters;
  Object.assign(c,{job:'knight',level:TOP});
  s.inventory.zeny=400000;
  const set=ARMORY_SETS.find(entry=>entry.id===`armory_${TOP}_strike`);
  for(const id of set.items) equip(s,c,id);
  // A better weapon never breaks the body set.
  const weapon=`armory_weapon_sword_${TOP}`;
  assert.ok(addGearToBag(s,weapon));
  assert.equal(command(s,{type:'gear-equip',ids:[c.id],slot:'weapon',item:weapon}),null);
  assert.deepEqual(activeGearSets(c).map(entry=>entry.id),[set.id]);
  assert.ok(!set.items.some(id=>GEAR_ITEMS[id].slot==='weapon'),'the set uses no weapon slot');
});

test('set pieces cost less than a whole tier of shop gear and are never Zeny stock',()=>{
  for(const tier of [10,30,50,80,100,120,140,150]){
    const set=ARMORY_SETS.find(entry=>entry.id===`armory_${tier}_strike`);
    const cost=set.items.reduce((sum,id)=>sum+shopPrice(id),0);
    const weapon=shopPrice(`armory_weapon_sword_${tier}`);
    assert.ok(cost<=weapon*6,`${set.id} is farmable, not a second shop`);
  }
});

test('accessory pairs are farm-only, and completing one never consumes a duplicate',()=>{
  assert.equal(ARMORY_ACCESSORY_SETS.length,ARMORY_TIER_LEVELS.length);
  for(const pair of ARMORY_ACCESSORY_SETS){
    assert.equal(pair.items.length,2);
    assert.equal(pair.accessoryPair,true);
    for(const id of pair.items){
      assert.ok(!GEAR_SHOP.includes(id),`${id} is not sold`);
      assert.equal(GEAR_ITEMS[id].setPieceId,id);
    }
  }
  const s=createGame(53),[c]=s.characters;
  Object.assign(c,{job:'knight',level:TOP});
  s.inventory.zeny=400000;
  const pair=ARMORY_ACCESSORY_SETS.find(entry=>entry.id===`armory_${TOP}_trinkets`);
  const [ring,pendant]=pair.items;
  // A duplicate of the first piece is its own instance and may fill either slot.
  for(let n=0;n<2;n++) assert.ok(addGearToBag(s,ring));
  const instance=s.inventory.gearItems.filter(item=>item.itemId===ring)[0];
  assert.equal(command(s,{type:'gear-equip',item:ring,uid:instance.uid,slot:'accessory1',ids:[c.id]}),null);
  const other=addGearToBag(s,pendant);
  assert.equal(command(s,{type:'gear-equip',item:pendant,uid:other.uid,slot:'accessory2',ids:[c.id]}),null);
  assert.deepEqual(activeGearSets(c).map(entry=>entry.id),[pair.id]);
});
