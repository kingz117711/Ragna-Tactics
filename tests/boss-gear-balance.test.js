import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS,GEAR_SHOP,MAPS,JOBS,jobIsSelectable,gearIconPath,reservedGear} from "../src/data.js";
import {FIELD_MVP_GEAR_POOLS,fieldSpeciesGearPool,fieldGearResidents,miniGearFor} from "../src/field-loot-policy.js";
import {codexIndexPage} from "../src/codex-index.js";
import {stats,activeGearSets,canEquipGear,createGame,command} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {setArmoryAdmission} from '../src/armory-save-admission.js';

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
 const field120=loadout('warlock',attrs,['armory_weapon_staff_120','armory_set_80_arcane_garment',...core],120);
 const [c]=boss.characters;
 // The boss two-piece is worth more than the plain field loadout of its own
 // tier, and still trails the later tier so later farming stays worthwhile.
 assert.ok(power(c)>power(field80.characters[0]));
 assert.ok(power(c)<power(field120.characters[0]));
 assert.equal(GEAR_ITEMS.jormungand_2020.slots,1);
 assert.equal(GEAR_SHOP.includes('jormungand_2020'),false);
 assert.ok(activeGearSets(c).some(x=>x.name==='Spellscale'));
 const reloaded=decodeSave(encodeSave(boss,4000),4000).state.characters[0];
 assert.equal(power(reloaded),power(c));
 c.gear.weapon.cards=['drops'];
 assert.deepEqual(decodeSave(encodeSave(boss,4000),4000).state.characters[0].gear.weapon.cards,['drops']);
 c.gear.weapon.cards=[];
 delete c.gear.garment;
 assert.ok(power(c)<power(reloaded),'removing the garment removes the boss set boost');
});

test('named hunt gear is playable, discoverable and absent from ordinary acquisition',()=>{
 const jobs=Object.keys(JOBS).filter(jobIsSelectable);
 const fields=new Set();
 const minis=new Set();
 for(const [mapId,map] of Object.entries(MAPS)){
  if(map.boss)continue;
  for(const kind of fieldGearResidents(map)){
   for(const options of [{},{armory:true},{armory:true,forgeGear:true}]){
    const pool=fieldSpeciesGearPool(mapId,kind,options);
    assert.ok(pool.length>=2,`${mapId}/${kind}`);
    for(const id of pool)fields.add(id);
   }
  }
  if(map.miniBoss&&map.count>=4)minis.add(miniGearFor(mapId,map.miniBoss));
 }
 const mvpIds=new Set([...Object.values(FIELD_MVP_GEAR_POOLS).flat(),...Object.values(MAPS).filter(m=>m.boss).flatMap(m=>m.loot)]);
 assert.equal(mvpIds.size,31);
 for(const [id,item] of Object.entries(GEAR_ITEMS)){
  if(!reservedGear(id))continue;
  assert.ok(!GEAR_SHOP.includes(id)&&!fields.has(id),id);
  if(!item.hunt)continue;
  assert.ok(jobs.some(job=>canEquipGear(job,id,150)),id);
  assert.match(gearIconPath(item),/equipment-icons\/\d+\.png$/);
  const sources=codexIndexPage(item.name,'items',0,{obtainableOnly:true}).entries.find(row=>row.id===id)?.sources;
  assert.ok(sources?.length&&sources.every(source=>source.startsWith(item.hunt+':')),id);
  if(item.hunt==='MVP')assert.ok(mvpIds.has(id));
  else assert.ok(minis.has(id)&&item.slots>=1,id);
 }
 const bossNames=new Set([...mvpIds].map(id=>GEAR_ITEMS[id].name));
 const bossIcons=new Set([...mvpIds].map(id=>gearIconPath(GEAR_ITEMS[id])));
 for(const [id,item] of Object.entries(GEAR_ITEMS)){
  if(!id.startsWith('armory_'))continue;
  assert.ok(!bossNames.has(item.name)&&!bossIcons.has(gearIconPath(item)),id);
 }
});

test('caster merchants sell separate progression staves; existing boss staves keep their base power',()=>{
 const listed=[['armory_weapon_staff_50','Dea Staff'],['armory_weapon_staff_80','Soul Staff']];
 const s=createGame(156),[c]=s.characters;
 Object.assign(c,{job:'wizard',level:80,jobLevel:40});
 s.inventory.zeny=1_000_000;
 setArmoryAdmission(true);
 try{
 for(const [id,name] of listed){
  assert.equal(GEAR_ITEMS[id].name,name);
  assert.equal(command(s,{type:'gear-buy',item:id,id:c.id}),null);
  assert.ok(s.inventory.gearItems.some(x=>x.itemId===id));
 }
 }finally{setArmoryAdmission(false);}
 for(const [id,matk,cards] of [['kronos_2004',240,[]],['staff_of_destruction_2000',280,['drops']]]){
  const item=GEAR_ITEMS[id];
  assert.equal(item.matk,matk);
  assert.equal(item.weaponLevel,4);
  assert.equal(item.hunt,'MVP');
  assert.match(command(s,{type:'gear-buy',item:id,id:c.id}),/not on the merchant/);
  const weapon={uid:'existing-'+id,itemId:id,refine:20,affixes:[],cards};
  c.gear.weapon=weapon;
  const loaded=decodeSave(encodeSave(s,4000),4000).state.characters[0];
  for(const key of Object.keys(weapon))assert.deepEqual(loaded.gear.weapon[key],weapon[key],key);
  assert.equal(power(loaded),power(c));
 }
});
