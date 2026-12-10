import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,command,createGame,stats,tick} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {FIELD_MINIBOSS_REPLACEMENTS} from '../src/field-minibosses.js';
import {fieldRespawnDelay} from '../src/field-respawn.js';

function combatDeath(mapId,select){
  const s=createGame(41),hero=s.characters[0];
  hero.level=150;hero.hp=stats(hero).hp;hero.tactics.autoSkill=false;
  assert.equal(command(s,{type:'deploy',ids:[hero.id],mapId}),null);
  const mob=s.maps[mapId].monsters.find(select);
  assert.ok(mob);
  Object.assign(mob,{x:hero.x,y:hero.y,hp:1,timer:100});
  assert.equal(command(s,{type:'focus',ids:[hero.id],targetId:mob.id}),null);
  for(let i=0;i<40&&mob.hp>0;i++)tick(s);
  assert.ok(mob.hp<=0&&mob.rewarded);
  // No more attacks while verifying the countdown.
  hero.targetId=null;hero.mapId=null;hero.status='camp';hero.order='farm';
  return {s,mob};
}

test('ordinary field draws stay at 3–8 seconds; elites take 60–90 seconds',()=>{
  assert.equal(fieldRespawnDelay({},0),3);
  assert.equal(fieldRespawnDelay({isElite:true},0.5),75);
  assert.equal(fieldRespawnDelay({},1),8);
  const {s,mob}=combatDeath('meadow',m=>!m.isMiniBoss&&!m.isFieldMvp);
  assert.ok(mob.respawn>=2.9&&mob.respawn<=8);
  advance(s,mob.respawn-.1,{effects:false});
  assert.ok(mob.hp<=0);
  advance(s,.2,{effects:false});
  assert.ok(mob.hp>0);
});

test('a killed miniboss stays down five minutes through reload and offline countdown',()=>{
  const mapId=Object.keys(FIELD_MINIBOSS_REPLACEMENTS)[0];
  const {s,mob}=combatDeath(mapId,m=>m.isMiniBoss);
  assert.equal(fieldRespawnDelay(mob,.99),300);
  assert.ok(mob.respawn>=299.9&&mob.respawn<=300);
  const restored=decodeSave(encodeSave(s)).state;
  const after=restored.maps[mapId].monsters.find(m=>m.id===mob.id);
  assert.equal(after.respawn,mob.respawn);
  advance(restored,after.respawn-.1,{offline:true,effects:false});
  assert.ok(after.hp<=0);
  advance(restored,.2,{offline:true,effects:false});
  assert.ok(after.hp>0);
});

test('a Payon miniboss chooses a reachable location across the map, never the previous pocket',async()=>{
  const {MAPS}=await import('../src/data.js');
  const {planManualRoute,onFloor}=await import('../src/dungeon-navigation.js');
  const id='forest',{s,mob}=combatDeath(id,m=>m.isMiniBoss);
  assert.ok(mob.respawn>=299.8&&mob.respawn<=300);
  const options={effects:false,idleMaps:new Set(Object.keys(MAPS).filter(x=>x!==id))};
  advance(s,mob.respawn-.2,options);
  assert.ok(mob.hp<=0);
  advance(s,.4,options);
  assert.ok(mob.hp>0);
  const quadrants=new Set();
  for(let i=0;i<24;i++){
    const former=mob.spawnHome;
    Object.assign(mob,{hp:0,respawn:0,rewarded:true});
    tick(s,.1,options);
    assert.ok(mob.isMiniBoss&&!mob.isElite&&mob.hp>0);
    assert.ok(Math.hypot(mob.x-former.x,mob.y-former.y)>=16);
    assert.ok(onFloor(id,mob)&&planManualRoute(id,MAPS[id].deploy,mob));
    quadrants.add([Math.sign(mob.x),Math.sign(mob.y)].join(','));
  }
  assert.ok(quadrants.size>=3);
  const after=decodeSave(encodeSave(s)).state.maps[id].monsters.find(m=>m.id===mob.id);
  assert.deepEqual(after.spawnHome,mob.spawnHome);
});
