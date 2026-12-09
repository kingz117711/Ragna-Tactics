import {test} from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS, MONSTERS} from '../src/data.js';
import {FIELD_MVP_ENCOUNTERS, FIELD_MVP_IDS} from '../src/field-mvp.js';
import {CARD_DROP_CHANCE} from '../src/field-card-expansion.js';
import {legacyFieldArmamentAvailable, fieldMvpGearChance, FIELD_MVP_GEAR_POOLS} from '../src/field-loot-policy.js';
import {createGame, createFieldMvpFixture, command, stats} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

test('starter gear stays in early fields and legacy boss arenas, not mid or late farms',()=>{
  for (const map of ['meadow','meadow-west','prontera-culvert-2f','payon-sanctum','arena','lair'])
    assert.equal(legacyFieldArmamentAvailable(map),true,map);
  for (const map of ['pyramid-1f','orc-village','juno-field','abyss-lake','biolabs-crucible'])
    assert.equal(legacyFieldArmamentAvailable(map),false,map);
  assert.deepEqual(CARD_DROP_CHANCE,{normal:.001,elite:.015,miniboss:.01,mvp:.01});
});

test('every Field MVP has a native gear pool suitable for its own encounter level',()=>{
  assert.deepEqual(Object.keys(FIELD_MVP_GEAR_POOLS).sort(),[...FIELD_MVP_IDS].sort());
  for (const id of FIELD_MVP_IDS) {
    const level = MONSTERS[FIELD_MVP_ENCOUNTERS[id].kind].level;
    const pool = FIELD_MVP_GEAR_POOLS[id];
    assert.ok(pool.length >= 3);
    for (const key of pool) assert.ok(GEAR_ITEMS[key] && (GEAR_ITEMS[key].equipLevel||0)<=level,`${id}: ${key}`);
    assert.equal(fieldMvpGearChance(id,{rewarded:true,firstClear:true}),1);
    assert.equal(fieldMvpGearChance(id,{rewarded:true,firstClear:false}),.25);
    assert.equal(fieldMvpGearChance(id,{rewarded:false,firstClear:true}),0);
  }
});

test('the first paid clear grants exactly one real gear instance for the whole party; a blocked replay grants none',()=>{
  const s=createGame(47), [a,b]=s.characters, ids=[a.id,b.id],mapId='prontera-culvert-4f';
  for (const c of [a,b]) {
    Object.assign(c,{job:'swordsman',level:40,jobLevel:20,skills:{bash:5},activeSkill:'bash',activeSkills:['bash']});
    c.hp=stats(c).hp;c.sp=stats(c).sp;c.tactics.autoSkill=false;
  }
  assert.equal(command(s,{type:'party',ids}),null);
  assert.equal(command(s,{type:'deploy',ids,mapId}),null);
  Object.assign(b,{x:a.x,y:a.y});
  const m=createFieldMvpFixture(s,'goldenThiefBug',{at:a});
  s.maps[mapId].monsters=[m];
  const start=s.inventory.gearItems.length;
  assert.equal(command(s,{type:'focus',ids,targetId:m.id}),null);
  s.seed=0; m.hp=1;
  assert.equal(command(s,{type:'skill',ids:[a.id]}),null);
  const ledger=s.mvpRewards.bosses.goldenThiefBug;
  assert.equal(ledger.rewardedKills,1);
  assert.equal(s.inventory.gearItems.length,start+2);
  assert.ok(s.inventory.gearItems.slice(start).some(instance=>FIELD_MVP_GEAR_POOLS.goldenThiefBug.includes(instance.itemId)));
  const loaded=decodeSave(encodeSave(s)).state;
  assert.equal(loaded.inventory.gearItems.length,start+2);
  const restored=loaded.maps[mapId].monsters[0], striker=loaded.characters[0];
  Object.assign(restored,{hp:1,respawn:0,rewarded:false,mvpPhase:'roaming'});
  Object.assign(striker,{cooldown:0,skillTimers:{},attackTimer:0,sp:stats(striker).sp});
  loaded.seed=0;
  assert.equal(command(loaded,{type:'focus',ids,targetId:restored.id}),null);
  assert.equal(command(loaded,{type:'skill',ids:[a.id]}),null);
  assert.equal(loaded.mvpRewards.bosses.goldenThiefBug.rewardedKills,1);
  assert.equal(loaded.inventory.gearItems.length,start+2);
});
