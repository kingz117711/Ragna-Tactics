import test from 'node:test';
import assert from 'node:assert/strict';
import {addGearToBag,advance,command,createGame,settleOffline,stats} from '../src/sim.js';
import {IDLE_ORDINARY_GEAR_CHANCE,ordinaryGearChance} from '../src/idle-gear-rates.js';
import {PROGRESSION_DROP_CHANCE,progressionLootPool} from '../src/progression-loot.js';
import {MAPS,MONSTERS} from '../src/data.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

test('ordinary rates are independently capped and curated progression rates are unchanged',()=>{
  assert.deepEqual(IDLE_ORDINARY_GEAR_CHANCE,{regional:.01,starterRelic:.004,species:.012});
  assert.equal(ordinaryGearChance('species',.08),.012);
  assert.equal(ordinaryGearChance('species',.003),.003);
  assert.deepEqual(PROGRESSION_DROP_CHANCE,{normal:.001,elite:.05,miniboss:.07,boss:.12});
  const curated=new Set([85,110,135].flatMap(progressionLootPool));
  assert.ok(curated.size>100);
  for(const {loot=[]} of Object.values(MAPS))assert.ok(loot.every(id=>!curated.has(id)));
  for(const {gearDrop} of Object.values(MONSTERS))assert.ok(!gearDrop||gearDrop.pool.every(id=>!curated.has(id)));
});

function fixture(seed=41){
  const s=createGame(seed), c=s.characters[0];
  c.level=15;c.job='archer';c.jobLevel=13;c.attributes={dex:24,agi:18};
  c.skills={double_strafe:5};c.activeSkill='double_strafe';c.activeSkills=['double_strafe'];
  const bow=addGearToBag(s,'bow');
  assert.equal(command(s,{type:'gear-equip',slot:'weapon',item:bow.itemId,uid:bow.uid,ids:[c.id]}),null);
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  assert.equal(command(s,{type:'deploy',mapId:'prontera-culvert-2f',ids:[c.id]}),null);
  return s;
}
const loot=s=>({
  gear:s.inventory.gearItems.map(({uid,...data})=>data),
  legacy:s.inventory.equipment, cards:s.inventory.cards, materials:s.inventory.materials,
  zeny:s.inventory.zeny, items:s.inventory.items,
  kills:s.milestones.enemiesDefeated,
  levels:s.characters.map(c=>[c.level,c.jobLevel,c.exp,c.jobExp,c.hp,c.sp])
});

test('deployed active and settled offline give the same loot and preserve unique instance IDs on save',()=>{
  const active=fixture(), offline=structuredClone(active);
  advance(active,180,{effects:false});
  const report=settleOffline(offline,180);
  assert.ok(report.kills>20);
  assert.equal(active.seed,offline.seed);
  assert.deepEqual(loot(active),loot(offline));
  const reopened=decodeSave(encodeSave(offline)).state;
  assert.deepEqual(reopened.inventory.gearItems,offline.inventory.gearItems);
  assert.equal(new Set(reopened.inventory.gearItems.map(g=>g.uid)).size,reopened.inventory.gearItems.length);
});
