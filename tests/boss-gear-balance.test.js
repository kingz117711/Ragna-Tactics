import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS,GEAR_SHOP} from '../src/data.js';
import {stats,activeGearSets,canEquipGear,createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

function loadout(job,attrs,ids,level=90){
 const s=createGame(131),[c]=s.characters;
 Object.assign(c,{job,level,jobLevel:40,attributes:attrs,skills:{}});
 for(const id of ids){
  assert.ok(canEquipGear(job,id,c.level));
  const item=GEAR_ITEMS[id];
  c.gear[item.slot]={uid:id,itemId:id,refine:item.refineable?7:0,affixes:[],cards:[]};
 }
 return s;
}
const power=c=>stats(c).combatMatk*stats(c).magicDamageMultiplier;

test('Spellscale is a relevant, socket-capable two-piece caster option without a blanket boss boost',()=>{
 const attrs={int:80,dex:75,vit:35};
 // A boss two-piece (Spellscale) is measured against the armory staff of the
 // same tier and against the older staff it replaced.
 const core=['armory_set_80_arcane_armor','armory_set_80_arcane_footwear'];
 const boss=loadout('warlock',attrs,['jormungand_2020','dragon_breath_2527',...core],90);
 const field80=loadout('warlock',attrs,['armory_weapon_staff_80','armory_set_80_arcane_garment',...core],90);
 const field100=loadout('warlock',attrs,['armory_weapon_staff_100','armory_set_80_arcane_garment',...core],100);
 const [c]=boss.characters;
 // The boss two-piece is worth more than the plain field loadout of its own
 // tier, and still trails the next tier so later farming stays worthwhile.
 assert.ok(power(c)>power(field80.characters[0]));
 assert.ok(power(c)<power(field100.characters[0]));
 assert.equal(GEAR_ITEMS.jormungand_2020.slots,1);
 assert.equal(GEAR_SHOP.includes('jormungand_2020'),false);
 assert.ok(activeGearSets(c).some(x=>x.name==='Spellscale'));
 const reloaded=decodeSave(encodeSave(boss,4000),4000).state.characters[0];
 assert.equal(power(reloaded),power(c));
 c.gear.weapon.cards=['drops'];
 assert.deepEqual(decodeSave(encodeSave(boss,4000),4000).state.characters[0].gear.weapon.cards,['drops']);
 c.gear.weapon.cards=[];
 delete c.gear.garment;
 assert.ok(power(c)<power(field80.characters[0]),'the set is what makes the pieces worth wearing');
});
