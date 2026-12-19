import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS,SKILLS} from '../src/data.js';
import {addGearToBag,command,createGame,stats,activeGearSets,canEquipGear} from '../src/sim.js';
import {gearTrait,traitText} from '../src/gear-traits.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {codexIndexPage} from '../src/codex-index.js';
const [grace,pendant,asteria]=['armory_trinket_150_trinket1','armory_trinket_140_trinket1','armory_trinket_150_trinket2'];
test('only Grace upgrades, with the same sources and gear requirements',()=>{
 for(const [id,bonus] of [[grace,{skillDamagePct:8,spRegenPct:8}],[pendant,{skillDamagePct:4,spRegenPct:4}],[asteria,{crit:2,critDamagePct:5}]]){
  assert.deepEqual(gearTrait(GEAR_ITEMS[id]).stats,bonus);
  assert.equal(GEAR_ITEMS[id].slots,1);
  assert.equal(GEAR_ITEMS[id].refineable,false);
 }
 assert.equal(canEquipGear('archBishop',grace,149),false);
 assert.equal(canEquipGear('archBishop',grace,150),true);
 const entry=codexIndexPage('Grace Magic Ring','items',0,{obtainableOnly:true}).entries.find(x=>x.id===grace);
 assert.deepEqual(entry.sources,['Armory drop: Eremes Guile · Containment Commander (Biolabs 3F)']);
 assert.match(traitText(GEAR_ITEMS[grace],SKILLS),/Damaging skills \+8% · SP recovery \+8%/);
});
test('a previously owned Grace works in either slot and survives save reload without changing anyone else',()=>{
 const s=createGame(300),[c,other]=s.characters;
 Object.assign(c,{job:'archBishop',level:150,jobLevel:50});
 const p=addGearToBag(s,pendant,[]),g=addGearToBag(s,grace,[]);
 assert.ok(p&&g);
 const compareBefore=stats(other);
 const equip=(item,slot)=>command(s,{type:'gear-equip',item,slot,ids:[c.id]});
 const bare=stats(c);
 assert.equal(equip(p.itemId,'accessory1'),null);
 const lv140=stats(c);
 assert.equal(equip(g.itemId,'accessory1'),null);
 const lv150=stats(c);
 assert.equal(lv150.skillDamagePct-lv140.skillDamagePct,4);
 assert.ok(Math.abs((lv150.regen-lv140.regen)/bare.regen-.04)<1e-9);
 for(const k of ['atk','matk','interval','healingMultiplier','speed','crit','sp'])assert.equal(lv150[k],lv140[k],k);
 assert.equal(command(s,{type:'gear-unequip',ids:[c.id],slot:'accessory1'}),null);
 assert.equal(equip(g.itemId,'accessory2'),null);
 const restored=decodeSave(encodeSave(s,1000),1000).state;
 assert.equal(restored.characters[0].gear.accessory2.uid,g.uid);
 assert.equal(stats(restored.characters[0]).skillDamagePct,lv150.skillDamagePct);
 assert.equal(stats(restored.characters[0]).regen,lv150.regen);
 assert.deepEqual(stats(restored.characters[1]),compareBefore);
 assert.deepEqual(activeGearSets(restored.characters[0]),[]);
});
