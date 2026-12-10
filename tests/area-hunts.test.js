import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/data.js';
import {onFloor} from '../src/dungeon-navigation.js';
import {AREA_HUNTS,firstAreaSlot} from '../src/hunt-density.js';
import basePlan from '../src/area-hunt-plan.json' with {type:'json'};
import densityExtras from '../src/area-hunt-density-v2.json' with {type:'json'};
import {createGame,command,stats,tick} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

test('area rollout is sized to eligible floor space and preserves trial and boss populations',()=>{
  const s=createGame(41);
  assert.equal(Object.keys(MAPS).length,81);
  assert.equal(Object.keys(densityExtras).length,15);
  for(const [id,old] of Object.entries(basePlan)){
    assert.equal(AREA_HUNTS[id].firstRoamer,old.firstRoamer,id);
    assert.deepEqual(AREA_HUNTS[id].points.slice(0,old.points.length),old.points,id);
  }
  for(const id of ['meadow-west','orc-village'])assert.equal(s.maps[id].monsters.length,198);
  for(const [id,map] of Object.entries(MAPS)){
    const mobs=s.maps[id].monsters,plan=AREA_HUNTS[id],added=mobs.filter(m=>m.areaMob);
    if(!plan){assert.equal(added.length,0,id);if(map.boss)assert.equal(mobs.length,map.count,id);continue;}
    assert.equal(added.length,plan.points.length,id);
    const base=mobs.length-added.length;
    assert.equal(mobs.length,base+(basePlan[id]?.points.length??0)+(densityExtras[id]?.points.length??0),id);
    for(const m of added){
      assert.ok(!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp,id);
      assert.ok(map.species.includes(m.kind),id);
      assert.ok(onFloor(id,m),id);
      assert.ok(Math.hypot(m.x-map.deploy.x,m.y-map.deploy.y)>=26,id);
      assert.ok(m.huntPackSlot>=firstAreaSlot(id),id);
    }
  }
  assert.equal(s.maps.forest.monsters.length,84);
  assert.ok(s.maps['morroc-mesa'].monsters.length>s.maps['meadow'].monsters.length*3);
});

test('older saves gain area mobs once; compact saves preserve damage, position, timers and order',()=>{
  const s=createGame(41);
  const old=structuredClone(s);
  for(const field of Object.values(old.maps))field.monsters=field.monsters.filter(m=>!m.areaMob);
  const loaded=decodeSave(encodeSave(old)).state;
  for(const id of Object.keys(MAPS)){
    assert.deepEqual(loaded.maps[id].monsters.filter(m=>!m.areaMob),old.maps[id].monsters,id);
    assert.equal(loaded.maps[id].monsters.length,s.maps[id].monsters.length,id);
  }
  const field=loaded.maps.morroc,m=field.monsters.find(m=>m.areaMob);
  m.hp=0;m.respawn=3.12456789;m.rewarded=true;m.x+=.1;
  const idx=field.monsters.indexOf(m);
  const raw=encodeSave(loaded);
  assert.ok(new TextEncoder().encode(raw).length<1_150_000);
  assert.ok(Array.isArray(JSON.parse(raw).state.maps.morroc.monsters[idx]));
  const again=decodeSave(raw).state;
  assert.deepEqual(again.maps,loaded.maps);
  assert.deepEqual(again.inventory,old.inventory);
  const ids=Object.values(again.maps).flatMap(m=>m.monsters.map(a=>a.id));
  assert.equal(new Set(ids).size,ids.length);
});

test('new area mobs do not pressure troops holding at the gate',()=>{
  for(const id of ['meadow','forest','morroc-mesa','pyramid-1f','juno-field']){
    const s=createGame(41),point=MAPS[id].deploy,ids=s.characters.map(c=>c.id);
    for(const c of s.characters){c.level=100;c.job='lordKnight';c.hp=stats(c).hp;}
    assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
    assert.equal(command(s,{type:'hold',ids,mapId:id,point}),null);
    const added=s.maps[id].monsters.filter(m=>m.areaMob);
    for(let j=0;j<400;j++){
      tick(s,.1,{effects:false});
      if(j%10===0)for(const m of added)assert.ok(m.targetId===null&&Math.hypot(m.x-point.x,m.y-point.y)>15,id);
    }
  }
});

test('old packed Culvert 2F slots keep their cooldowns but take safe native homes',()=>{
  const s=createGame(41),id='prontera-culvert-2f',gate=MAPS[id].deploy;
  s.nativeSectionSaveVersion=1;
  const mob=s.maps[id].monsters.find(m=>m.areaMob);
  Object.assign(mob,{hp:0,respawn:2.25,rewarded:true,x:gate.x,y:gate.y,home:{...gate},spawnHome:{...gate}});
  const loaded=decodeSave(encodeSave(s)).state;
  const fixed=loaded.maps[id].monsters.find(m=>m.id===mob.id);
  assert.equal(loaded.nativeSectionSaveVersion,2);
  assert.equal(fixed.hp,0);assert.equal(fixed.respawn,2.25);
  assert.equal(fixed.huntPackSlot,mob.huntPackSlot);
  assert.ok(onFloor(id,fixed.spawnHome));
  assert.ok(Math.hypot(fixed.x-gate.x,fixed.y-gate.y)>=26);
  assert.deepEqual(decodeSave(encodeSave(loaded)).state.maps[id],loaded.maps[id]);
});
