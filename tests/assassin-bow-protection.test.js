import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS,GEAR_SHOP} from '../src/data.js';
import {addGearToBag,autoGearPlan,canEquipGear,command,createGame,sellPrice} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {collectGearWorkbench} from '../src/gear-workbench.js';
import {FIELD_MVP_GEAR_POOLS} from '../src/field-loot-policy.js';
import {bossSetProtectionNote,bulkGearProtection} from '../src/trade-in.js';

const assassins=['assassin','assassinCross','guillotineCross'];
const weapon=(slot,copy)=>({type:'gear-equip',ids:['c1'],slot,item:copy.itemId,uid:copy.uid});
const bow={uid:'original-bow',itemId:'bow',refine:8,affixes:[],cards:['skeleton'],cardStars:[0],saleLocked:true};
const configure=(s,job)=>Object.assign(s.characters[0],{job,level:90,jobLevel:50});

test('every catalog bow is blocked on the Assassin line, not on eligible Thief, Rogue and Archer lines',()=>{
  const bows=Object.entries(GEAR_ITEMS).filter(([,item])=>item.slot==='weapon'&&item.kind==='Bow');
  assert.ok(bows.some(([id])=>id.startsWith('armory_')));
  for(const [id] of bows)for(const job of assassins)assert.equal(canEquipGear(job,id,150),false,job+' '+id);
  for(const job of ['thief','rogue','stalker','shadowChaser','archer','hunter','ranger'])assert.equal(canEquipGear(job,'bow',150),true,job);
});
test('direct equip, build-fit and auto gear never recommend or admit a bow for Assassin Cross',()=>{
  const s=createGame(11),c=configure(s,'assassinCross');
  const first=addGearToBag(s,'bow');
  const second=addGearToBag(s,'armory_weapon_katar_50');
  const before=JSON.stringify(s);
  assert.match(command(s,weapon('weapon',first)),/Assassins cannot equip bows/);
  assert.equal(JSON.stringify(s),before);
  const view=collectGearWorkbench(c,s.inventory.gearItems,{slot:'weapon'});
  assert.ok(!view.groups.some(v=>v.item.kind==='Bow'));
  assert.equal(view.unavailable.find(v=>v.item.kind==='Bow')?.rows[0].reason,'Assassins cannot equip bows.');
  assert.equal(view.unavailable.find(v=>v.item.kind==='Bow')?.rows[0].fit,false);
  assert.ok(view.groups.some(v=>v.item.kind==='Katar'));
  assert.ok(!autoGearPlan(s,c).changes.some(v=>GEAR_ITEMS[v.after.itemId]?.kind==='Bow'));
  assert.equal(command(s,weapon('weapon',second)),null);
});
test('promotion returns the same Thief bow, and legacy checkpoints return it once without removing upgrades',()=>{
  const s=createGame(42),c=configure(s,'thief');
  c.gear.weapon=structuredClone(bow);
  assert.equal(command(s,{type:'promote',ids:[c.id],job:'assassin'}),null);
  assert.equal(c.gear.weapon,undefined);
  assert.deepEqual(s.inventory.gearItems.find(v=>v.uid===bow.uid),bow);
  for(const job of assassins){
    const legacy=createGame(45),hero=configure(legacy,job);
    hero.gear.weapon=structuredClone(bow);
    const a=decodeSave(encodeSave(legacy)).state,b=decodeSave(encodeSave(a)).state;
    assert.equal(b.characters[0].gear.weapon,undefined,job);
    assert.deepEqual(b.inventory.gearItems.filter(v=>v.uid===bow.uid),[bow],job);
    assert.equal(b.inventory.gear.bow,(legacy.inventory.gear.bow||0)+1,job);
  }
});
test('merchant explains Meteo protection by actual active boss-set identity, not a guessed drop origin',()=>{
  const s=createGame(23),id='meteo_plate_armor_2364';
  const meteo=addGearToBag(s,id),ordinary=addGearToBag(s,'armory_weapon_katar_50');
  assert.ok(!GEAR_SHOP.includes(id));
  assert.ok(FIELD_MVP_GEAR_POOLS.orcLord.includes(id));
  assert.equal(bulkGearProtection(meteo,new Set()),'Boss set');
  assert.match(bossSetProtectionNote(GEAR_ITEMS[id]),/Warlord’s Bulwark.*regardless of where/);
  assert.equal(bulkGearProtection(ordinary,new Set()),'');
  assert.equal(bossSetProtectionNote(GEAR_ITEMS[ordinary.itemId]),'');
  const before=JSON.stringify(s);
  assert.match(command(s,{type:'gear-sell',uid:meteo.uid}),/Boss-set/);
  assert.match(command(s,{type:'gear-sell-bulk',uids:[meteo.uid],expectedZeny:sellPrice(id)}),/Boss set/);
  assert.equal(JSON.stringify(s),before);
});

test('ten-thousand-loose legacy bows remain readable after returning the worn copy and reloading',()=>{
  const s=createGame(29),c=configure(s,'assassinCross');
  c.gear.weapon=structuredClone(bow);
  s.inventory.gearItems=Array.from({length:10_000},(_,i)=>({uid:'old-'+i,itemId:'bow',refine:0,affixes:[]}));
  s.inventory.gear={bow:10_000};
  const converted=decodeSave(encodeSave(s)).state;
  assert.equal(converted.inventory.gear.bow,10_001);
  assert.equal(converted.characters[0].gear.weapon,undefined);
  assert.deepEqual(decodeSave(encodeSave(converted)).state.inventory.gearItems.filter(x=>x.uid===bow.uid),[bow]);
});
