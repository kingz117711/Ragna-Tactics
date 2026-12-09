import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS,GEAR_SHOP} from '../src/data.js';
import {stats,activeGearSets,canEquipGear,createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

function loadout(job,attrs,ids){
 const s=createGame(131),[c]=s.characters;
 Object.assign(c,{job,level:90,jobLevel:40,attributes:attrs,skills:{}});
 for(const id of ids){
  assert.ok(canEquipGear(job,id,c.level));
  const item=GEAR_ITEMS[id];
  c.gear[item.slot]={uid:id,itemId:id,refine:item.refineable?7:0,affixes:[],cards:[]};
 }
 return s;
}
const power=c=>stats(c).combatMatk*stats(c).magicDamageMultiplier;

test('Spellscale is a relevant, socket-capable two-piece caster option in the approved boss-set band',()=>{
 const attrs={int:80,dex:75,vit:35};
 const core=['progression_90_arcane_armor','progression_90_arcane_footwear'];
 const boss=loadout('warlock',attrs,['jormungand_2020','dragon_breath_2527',...core]);
 const vanguard=loadout('warlock',attrs,['progression_staff_90','progression_90_arcane_garment',...core]);
 const oldStaff=loadout('warlock',attrs,['staff_of_destruction_2000','progression_90_arcane_garment',...core]);
 const [c]=boss.characters;
 assert.ok(power(c)>power(oldStaff.characters[0]));
 assert.ok(power(c)>power(vanguard.characters[0])*1.15);
 assert.ok(power(c)<power(vanguard.characters[0])*1.20);
 assert.equal(GEAR_ITEMS.jormungand_2020.slots,1);
 assert.equal(GEAR_SHOP.includes('jormungand_2020'),false);
 assert.ok(activeGearSets(c).some(x=>x.name==='Spellscale'));
 const reloaded=decodeSave(encodeSave(boss,4000),4000).state.characters[0];
 assert.equal(power(reloaded),power(c));
 c.gear.weapon.cards=['drops'];
 assert.deepEqual(decodeSave(encodeSave(boss,4000),4000).state.characters[0].gear.weapon.cards,['drops']);
 c.gear.weapon.cards=[];
 delete c.gear.garment;
 assert.ok(power(c)<power(oldStaff.characters[0]));
});
