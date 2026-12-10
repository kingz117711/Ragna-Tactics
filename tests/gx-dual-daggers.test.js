import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,addGearToBag,command,random,stats} from '../src/sim.js';
import {GEAR_ITEMS,OFFHAND_DAGGER_SLOT,refineCost,refineSuccessPercent,characterGearSlots,dualDaggersEquipped} from '../src/data.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

const cJob='guillotineCross',mainId='armory_weapon_dagger_150',extraId='armory_weapon_dagger_120',katarId='armory_weapon_katar_150';
const fixture=()=>{
  const s=createGame(22),c=s.characters[0];
  Object.assign(c,{job:cJob,level:150,jobLevel:60,skills:{},gear:{}});
  const equip=(item,slot)=>command(s,{type:'gear-equip',slot,item:item.itemId,uid:item.uid,ids:[c.id]});
  const bag=id=>addGearToBag(s,id);
  return {s,c,bag,equip,unequip:slot=>command(s,{type:'gear-unequip',slot,ids:[c.id]})};
};
test('GX uses two distinct worn daggers with balanced attack and an unchanged weapon family',()=>{
  const {s,c,bag,equip}=fixture();
  const main=bag(mainId),secondary=bag(extraId);
  assert.equal(characterGearSlots('assassinCross')[OFFHAND_DAGGER_SLOT],undefined);
  assert.match(equip(secondary,OFFHAND_DAGGER_SLOT),/main-hand dagger/);
  assert.equal(equip(main,'weapon'),null);
  const single=stats(c);
  assert.match(equip(main,OFFHAND_DAGGER_SLOT),/not in your bag/);
  assert.equal(equip(secondary,OFFHAND_DAGGER_SLOT),null);
  assert.equal(dualDaggersEquipped(c),true);
  const paired=stats(c);
  assert.equal(paired.equipAtk-single.equipAtk,Math.floor(GEAR_ITEMS[extraId].atk*.5));
  assert.ok(paired.combatAtk>single.combatAtk);
  assert.equal(paired.range,single.range);
  assert.equal(paired.isRangedAtk,false);
  const back=decodeSave(encodeSave(s)).state;
  assert.equal(dualDaggersEquipped(back.characters[0]),true);
  assert.equal(back.characters[0].gear.offhand.uid,secondary.uid);
  assert.equal(stats(back.characters[0]).atk,paired.atk);
});
test('switching to katar, shield, or bare main safely returns the same off-hand instance',()=>{
  for(const swap of ['katar','shield','unarmed']){
    const {s,c,bag,equip,unequip}=fixture();
    const main=bag(mainId),secondary=bag(extraId);
    secondary.refine=3;secondary.cards=['poring'];
    assert.equal(equip(main,'weapon'),null);
    assert.equal(equip(secondary,OFFHAND_DAGGER_SLOT),null);
    if(swap==='katar')assert.equal(equip(bag(katarId),'weapon'),null);
    if(swap==='shield')assert.equal(equip(bag('guard'),'shield'),null);
    if(swap==='unarmed')assert.equal(unequip('weapon'),null);
    assert.equal(c.gear.offhand,undefined);
    assert.equal(dualDaggersEquipped(c),false);
    assert.deepEqual(s.inventory.gearItems.find(g=>g.uid===secondary.uid),secondary);
    assert.match(equip(secondary,OFFHAND_DAGGER_SLOT),/main-hand dagger/);
    assert.doesNotThrow(()=>decodeSave(encodeSave(s)));
  }
});
test('off-hand rejects a katar and invalid or duplicated saved instances',()=>{
  const {s,c,bag,equip}=fixture();
  const main=bag(mainId),secondary=bag(extraId),katar=bag(katarId),shield=bag('guard');
  assert.equal(equip(main,'weapon'),null);
  assert.match(equip(katar,OFFHAND_DAGGER_SLOT),/does not fit/);
  assert.equal(equip(secondary,OFFHAND_DAGGER_SLOT),null);
  const encoded=encodeSave(s);
  for(const mutate of [
    c=>{c.job='assassinCross';},
    c=>{c.gear.weapon={...katar};},
    c=>{c.gear.shield={...shield};},
    c=>{c.gear.offhand={...main};},
    c=>{c.level=100;},
  ]){
    const broken=decodeSave(encoded).state;
    mutate(broken.characters[0]);
    assert.throws(()=>decodeSave(encodeSave(broken)),/invalid/i);
  }
});
test('a failed main-dagger refine preserves both weapons and downgrades only the target',()=>{
  const {s,c,bag,equip}=fixture();
  const main=bag(mainId),secondary=bag(extraId);
  assert.equal(equip(main,'weapon'),null);
  assert.equal(equip(secondary,OFFHAND_DAGGER_SLOT),null);
  main.refine=4;secondary.refine=3;
  const cost=refineCost(GEAR_ITEMS[mainId],main.refine);
  const threshold=refineSuccessPercent(GEAR_ITEMS[mainId],main.refine);
  s.seed=Array.from({length:10000},(_,i)=>i).find(seed=>random({seed})*100>=threshold);
  s.inventory.zeny=cost.zeny;s.inventory.items[cost.material]=cost.amount;
  assert.equal(command(s,{type:'refine-gear',ids:[c.id],uid:main.uid}),null);
  assert.deepEqual(c.gear.weapon,main);
  assert.deepEqual(c.gear.offhand,secondary);
  assert.equal(c.gear.weapon.refine,3);
  assert.equal(c.gear.offhand.refine,3);
  assert.ok(!s.inventory.gearItems.some(g=>g.uid===main.uid||g.uid===secondary.uid));
  assert.doesNotThrow(()=>decodeSave(encodeSave(s)));
});
test('GM edits return an off-hand instead of creating an invalid checkpoint',()=>{
  for(const edit of [{action:'change-job',job:'ranger'},{action:'set-levels',level:118}]){
    const {s,c,bag,equip}=fixture();
    const main=bag(mainId),secondary=bag(extraId);
    assert.equal(equip(main,'weapon'),null);
    assert.equal(equip(secondary,OFFHAND_DAGGER_SLOT),null);
    assert.equal(command(s,{type:'gm',ids:[c.id],...edit}),null);
    assert.equal(c.gear.offhand,undefined);
    assert.ok(s.inventory.gearItems.some(g=>g.uid===secondary.uid));
    assert.doesNotThrow(()=>decodeSave(encodeSave(s)));
  }
});
