import test from 'node:test';
import assert from 'node:assert/strict';
import {EXTRA_HUNT_PACKS,firstTripleSlot,huntSlotCount,isDensityRoamer} from '../src/hunt-density.js';
import { EXPANSION_MAP_IDS, MAPS, GEAR_ITEMS } from '../src/data.js';
import { ARMORY_TIER_LEVELS } from '../src/armory.js';
import { onFloor, clearFloorLine, routeStep } from '../src/dungeon-navigation.js';
import { createGame, command, advance, tick, stats, settleOffline } from '../src/sim.js';
import { encodeSave, decodeSave } from '../src/persistence.js';
import {buildLifecycleRoster,finishLifecycleBoss} from './fixtures/dedicated-boss-lifecycle.mjs';

function equipFieldKnight(hero,id){
  const tier=ARMORY_TIER_LEVELS.filter(n=>n<=hero.level).at(-1);
  if(hero.job!=='knight'||!tier)return;
  const cap=hero.level>=99?120:99;
  hero.attributes={str:Math.min(cap,hero.level),vit:Math.min(cap,Math.floor(hero.level*.67)),
    dex:Math.min(70,Math.ceil(hero.level*.52)),agi:Math.min(60,Math.ceil(hero.level*.34))};
  const items={weapon:`armory_weapon_sword_${tier}`,shield:`armory_field_${tier}_shield`,
    armor:`armory_set_${tier}_guard_armor`,garment:`armory_set_${tier}_guard_garment`,footwear:`armory_set_${tier}_guard_footwear`};
  hero.gear=Object.fromEntries(Object.entries(items).map(([slot,itemId])=>{
    assert.ok(GEAR_ITEMS[itemId]&&GEAR_ITEMS[itemId].equipLevel<=hero.level,itemId);
    return [slot,{itemId,uid:`field-test-${id}-${hero.id}-${slot}`,refine:tier>=100?10:5}];
  }));
  hero.jobLevel=50;
  hero.skills={bash:10,magnum_break:10,bowling_bash:10};
  hero.activeSkills=['bowling_bash','bash'];
  hero.activeSkill='bowling_bash';
  hero.tactics={...hero.tactics,autoSkill:true};
  hero.travelPack={white_potion:100,blue_potion:100};
  hero.sp=stats(hero).sp;
}
function assertSavedMonsters(actual,expected){
  assert.equal(actual.length,expected.length);
  for(const [i,a] of actual.entries()){
    const {hp,...rest}=a, {hp:want,...fields}=expected[i];
    assert.ok(Math.abs(hp-want)<=Math.max(1,Math.abs(want))*Number.EPSILON*8,a.id);
    assert.deepEqual(rest,fields);
  }
}

for (const id of EXPANSION_MAP_IDS) {
  if (MAPS[id].boss) {
    test(id+' supports party deployment, telegraphs, victory, offline retreat and a fresh challenge',()=>{
      const s=createGame(22),ids=buildLifecycleRoster(s,id);
      for(const hero of s.characters) {
        hero.level=150;hero.job='runeKnight';hero.attributes={str:70,vit:55};
        hero.hp=stats(hero).hp;hero.sp=stats(hero).sp;
      }
      assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
      assert.equal(s.maps[id].monsters.length,MAPS[id].count);
      assert.equal(s.maps[id].monsters[0].kind,MAPS[id].monster);
      advance(s,8.2);
      assert.ok(s.maps[id].telegraph);
      assert.ok(decodeSave(encodeSave(s)).state.maps[id].telegraph);
      const offline=structuredClone(s);settleOffline(offline,120);
      assert.ok(offline.characters.every(c=>c.mapId===null));
      const zeny=s.inventory.zeny;
      finishLifecycleBoss(s,id);
      assert.ok(s.inventory.zeny>zeny);
      assert.ok(decodeSave(encodeSave(s)).state.maps[id].bossDefeated);
      assert.equal(command(s,{type:'retreat',ids}),null);
      advance(s,3);
      assert.ok(s.characters.every(c=>c.mapId===null && c.status==='camp'));
      assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
      assert.equal(s.maps[id].bossDefeated,true,'returning early does not bypass the respawn timer');
      assert.equal(s.maps[id].monsters[0].hp,0);
    });
    continue;
  }
  test(id + ' supports travel to hunt pockets and casting retreat from any floor', () => {
    const state = createGame(17), hero = state.characters[0], field = state.maps[id];
    tick(state); // Complete first-active-tick MVP population before isolating movement.
    assert.equal(command(state,{type:'deploy',ids:[hero.id],mapId:id}),null);
    assert.ok(field.monsters.every(enemy => onFloor(id,enemy)));
    field.monsters = []; // Isolate the travel and retreat orders from combat.
    // The scaled Juno Gorge Sky Bridge approach takes 1513 normal ticks
    // on the ordinary Novice route. Keep a bounded timeout without assuming
    // this long winding section can finish inside every other map's budget.
    const walkBudget=id==='juno-gorge'?1800:1500;
    for (const {x,y,label} of MAPS[id].zones) {
      assert.equal(command(state,{type:'move',ids:[hero.id],mapId:id,point:{x,y}}),null);
      for (let n=0; n<walkBudget && hero.order==='move'; n++) {
        const previous = {x:hero.x,y:hero.y};
        tick(state);
        assert.ok(onFloor(id,hero));
        if(!clearFloorLine(id,previous,hero)){
          const door=routeStep(id,previous,{x,y}).portalExit;
          assert.ok(door && Math.hypot(hero.x-door.x,hero.y-door.y)<1e-6,'non-walking movement uses a verified door');
        }
      }
      assert.ok(Math.hypot(x-hero.x,y-hero.y)<0.3,'reached hunt pocket '+label);
    }
    const oldMap = hero.mapId, oldPosition = { x: hero.x, y: hero.y };
    assert.equal(command(state,{type:'retreat',ids:[hero.id]}),null);
    assert.equal(hero.mapId,oldMap);
    advance(state,3);
    assert.equal(hero.mapId,null);
    assert.equal(hero.status,'camp');
    assert.ok(state.effects.some(effect => effect.mapId === oldMap && effect.text === 'Butterfly Wing'
      && effect.x === oldPosition.x && effect.y === oldPosition.y));
    assert.deepEqual([hero.x,hero.y],[0,0]);
  });
  test(id + ' farms without a camera while a second adventurer hunts South Prontera', () => {
    const state=createGame(88);
    for(const [i,hero] of state.characters.entries()){
      hero.level=Math.max(55,MAPS[id].levels[1]); hero.job='knight';
      // This asserts farm/replay parity, not that beginner kit clears late maps.
      if(!i)equipFieldKnight(hero,id);
      hero.hp=stats(hero).hp;
      assert.equal(command(state,{type:'deploy',ids:[hero.id],mapId:i?'meadow':id}),null);
    }
    const offline=structuredClone(state);
    advance(state,75,{effects:false}); settleOffline(offline,75);
    assert.ok(state.characters.every(c=>c.kills>0),'both teams earned kills');
    assert.deepEqual(offline.inventory,state.inventory);
    assert.deepEqual(offline.characters.map(c=>c.kills),state.characters.map(c=>c.kills));
    assert.ok(state.maps[id].monsters.every(enemy=>onFloor(id,enemy)));
    const savedField=decodeSave(encodeSave(state)).state.maps[id];
    // HP is stored as a fraction of the checkpoint maximum. Allow only
    // floating-point roundoff there; every other persisted field stays exact.
    const {monsters,...rest}=savedField;
    const {monsters:liveMonsters,...liveRest}=state.maps[id];
    assertSavedMonsters(monsters,liveMonsters);
    assert.deepEqual(rest,liveRest);
  });
}
test('v1 guilds gain populated dungeon fields without rerolling the existing guild', () => {
  const state=createGame(99);
  for(const id of EXPANSION_MAP_IDS) delete state.maps[id];
  const loaded=decodeSave(encodeSave(state)).state;
  assert.equal(loaded.seed,state.seed);
  assert.deepEqual(loaded.maps.meadow,state.maps.meadow);
  const ids=Object.values(loaded.maps).flatMap(field=>field.monsters.map(m=>m.id));
  assert.equal(ids.length,new Set(ids).size);
  for(const id of EXPANSION_MAP_IDS){
    const monsters=loaded.maps[id].monsters,extras=monsters.filter(m=>m.huntPackSlot!==undefined);
    assert.equal(monsters.length-extras.length,MAPS[id].count);
    assert.equal(extras.length,huntSlotCount(id));
  }
});

test('extra hunt packs add ordinary on-floor mobs and only top up a previous save once',()=>{
 const id='meadow-west',s=createGame(41),field=s.maps[id];
 const extra=field.monsters.filter(m=>m.huntPackSlot<EXTRA_HUNT_PACKS[id].length*2);
 assert.equal(extra.length,EXTRA_HUNT_PACKS[id].length*2);
 assert.equal(new Set(extra.map(m=>m.huntPackSlot)).size,extra.length);
 for(const m of extra){
  const pocket=MAPS[id].zones[EXTRA_HUNT_PACKS[id][Math.floor(m.huntPackSlot/2)]];
  assert.ok(MAPS[id].species.includes(m.kind));
  assert.ok(onFloor(id,m)&&onFloor(id,m.spawnHome)&&clearFloorLine(id,pocket,m));
  assert.ok(Math.hypot(m.x-MAPS[id].deploy.x,m.y-MAPS[id].deploy.y)>6);
  assert.ok(!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
 }
 field.monsters=field.monsters.filter(m=>!extra.includes(m));
 const one=decodeSave(encodeSave(s)).state;
 assert.deepEqual(one.maps[id].monsters.filter(m=>!(m.huntPackSlot<extra.length)),field.monsters);
 assert.equal(one.maps[id].monsters.length,field.monsters.length+extra.length);
 assert.deepEqual(one.inventory,s.inventory);
 assert.deepEqual(one.maps[id].monsters,decodeSave(encodeSave(one)).state.maps[id].monsters);
 const ids=Object.values(one.maps).flatMap(m=>m.monsters.map(x=>x.id));
 assert.equal(new Set(ids).size,ids.length);
 assert.equal(one.maps.arena.monsters.length,MAPS.arena.count);
});

test('new hunt packs have the same live and offline combat outcomes at a matched level',()=>{
 for(const id of ['meadow-west','orc-village','juno-field']){
  const online=createGame(41),level=Math.round((MAPS[id].levels[0]+MAPS[id].levels[1])/2),ids=online.characters.map(c=>c.id);
  for(const c of online.characters){
   c.level=level;c.job=level<10?'novice':'knight';
   equipFieldKnight(c,id);
   c.hp=stats(c).hp;c.sp=stats(c).sp;
  }
  assert.equal(command(online,{type:'deploy',ids,mapId:id}),null);
  const offline=structuredClone(online);
  advance(online,90,{effects:false});settleOffline(offline,90);
  assert.ok(online.characters.every(c=>onFloor(id,c)),id);
  assert.ok(online.characters.reduce((n,c)=>n+c.kills,0)>0,id);
  assert.deepEqual(online.inventory,offline.inventory,id);
  assert.deepEqual(online.characters.map(c=>c.kills),offline.characters.map(c=>c.kills),id);
 }
});

test('respawning hunt-pack mobs stay ordinary so their saves remain valid',()=>{
 const s=createGame(88),id='orc-village';
 for(const c of s.characters){c.level=65;c.job='knight';c.hp=stats(c).hp;}
 assert.equal(command(s,{type:'deploy',ids:['c1','c2'],mapId:id}),null);
 assert.equal(command(s,{type:'hold',ids:['c1','c2']}),null);
 const bonus=s.maps[id].monsters.filter(m=>m.huntPackSlot!==undefined);
 assert.ok(bonus.length>0);
 for(let i=0;i<35;i++){
  for(const m of bonus){m.hp=0;m.rewarded=true;m.respawn=0;}
  tick(s);
  for(const m of bonus){
   assert.ok(m.hp>0&&onFloor(id,m));
   assert.ok(!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
  }
 }
 assert.deepEqual(decodeSave(encodeSave(s)).state.maps[id],s.maps[id]);
});

test('density trial tops up only the two approved maps and preserves first-pass saves',()=>{
 for(const id of ['meadow-west','orc-village']){
  const map=MAPS[id],s=createGame(41),field=s.maps[id],existingSlots=EXTRA_HUNT_PACKS[id].length*2;
  const added=field.monsters.filter(m=>m.huntPackSlot>=existingSlots&&m.huntPackSlot<firstTripleSlot(id));
  assert.equal(field.monsters.length,198,id);
  assert.ok(field.monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp).length>=60,id);
  assert.equal(added.filter(m=>!isDensityRoamer(id,m.huntPackSlot)).length,12);
  assert.equal(added.filter(m=>isDensityRoamer(id,m.huntPackSlot)).length,id==='meadow-west'?14:16);
  for(const m of added){
   assert.ok(onFloor(id,m.spawnHome)&&map.species.includes(m.kind));
   assert.ok(Math.hypot(m.x-map.deploy.x,m.y-map.deploy.y)>=25);
   assert.ok(!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
   const next=routeStep(id,m,map.deploy);
   assert.ok(Math.hypot(next.x-m.x,next.y-m.y)>.1 && clearFloorLine(id,m,next));
  }
  field.monsters=field.monsters.filter(m=>!added.includes(m));
  const original=field.monsters[0];
  original.hp=Math.max(1,original.hp-1);
  const loaded=decodeSave(encodeSave(s)).state;
  assertSavedMonsters(loaded.maps[id].monsters.slice(0,field.monsters.length),field.monsters);
  assert.deepEqual(loaded.inventory,s.inventory);
  assert.equal(loaded.maps[id].monsters.length,198,id);
  assert.deepEqual(decodeSave(encodeSave(loaded)).state.maps[id].monsters,loaded.maps[id].monsters);
 }
});

test('trial packs and roamers stay clear of the deployment gate',()=>{
 for(const id of ['meadow-west','orc-village']){
  const s=createGame(41),point=MAPS[id].deploy,ids=s.characters.map(c=>c.id);
  for(const c of s.characters){c.level=55;c.job='knight';c.hp=stats(c).hp;}
  assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
  assert.equal(command(s,{type:'hold',ids,mapId:id,point}),null);
  const added=s.maps[id].monsters.filter(m=>m.huntPackSlot>=EXTRA_HUNT_PACKS[id].length*2);
  for(let i=0;i<1200;i++){
   tick(s);
   if(i%10===0)for(const m of added){
    assert.ok(!m.targetId,id);
    assert.ok(Math.hypot(m.x-point.x,m.y-point.y)>15,id);
   }
  }
 }
});

test('triple-density trial preserves the 66-mob save and only adds ordinary on-floor slots',()=>{
 const s=createGame(41),ids=['meadow-west','orc-village'];
 for(const id of ids){
  const field=s.maps[id],gate=MAPS[id].deploy;
  const extra=field.monsters.filter(m=>m.huntPackSlot>=firstTripleSlot(id));
  assert.equal(extra.length,132,id);
  assert.equal(extra.filter(m=>isDensityRoamer(id,m.huntPackSlot)).length,72,id);
  assert.equal(new Set(extra.map(m=>m.huntPackSlot)).size,132,id);
  for(const m of extra){
   assert.ok(!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp,id);
   assert.ok(onFloor(id,m)&&Math.hypot(m.x-gate.x,m.y-gate.y)>=26,id);
  }
  field.monsters=field.monsters.filter(m=>!extra.includes(m));
  assert.equal(field.monsters.length,66,id);
  const previous=field.monsters.at(-1);
  previous.hp=0;previous.rewarded=true;previous.respawn=3.4;
 }
 const raw=encodeSave(s);
 assert.ok(raw.length<2_000_000);
 const state=decodeSave(raw).state;
 assert.deepEqual(state.inventory,s.inventory);
 for(const id of ids){
  const mobs=state.maps[id].monsters;
  assert.equal(mobs.length,198,id);
  assert.deepEqual(mobs.slice(0,66),s.maps[id].monsters,id);
 }
 for(const id of Object.keys(s.maps).filter(id=>!ids.includes(id))){
  assert.deepEqual(state.maps[id].monsters,s.maps[id].monsters,id);
 }
 assert.deepEqual(decodeSave(encodeSave(state)).state.maps,state.maps);
});
