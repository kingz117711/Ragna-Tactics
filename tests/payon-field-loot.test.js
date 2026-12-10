import test from 'node:test';
import assert from 'node:assert/strict';
import {FORGE,MAPS,STEP,monsterMaxHp} from '../src/data.js';
import {advance,command,createGame,stats,tick} from '../src/sim.js';
import {onFloor,planManualRoute} from '../src/dungeon-navigation.js';
import {currentMapIntel,currentMapIntelMarkup} from '../src/current-map-intel.js';
import {regionalSpeciesGearPool,mapSpeciesGearPool} from '../src/field-loot-policy.js';
import {armoryLootItem,armoryLootPool,armoryDraw} from '../src/armory.js';
import {codexIndexPage} from '../src/codex-index.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test('Payon gets 20 walkable ordinary enemies, without moving or duplicating existing saved monsters',()=>{
  const s=createGame(41),old=structuredClone(s),id='forest',field=old.maps[id],entry=MAPS[id].deploy;
  field.monsters=field.monsters.filter(m=>!m.areaMob);
  assert.equal(field.monsters.length,28);
  const saved=decodeSave(encodeSave(old)).state;
  assert.equal(saved.maps[id].monsters.length,48);
  assert.deepEqual(saved.maps[id].monsters.slice(0,28),field.monsters);
  const added=saved.maps[id].monsters.filter(m=>m.areaMob);
  assert.equal(added.length,20);
  for(const m of added){
    assert.ok(!m.isElite&&!m.isMiniBoss&&distance(m,entry)>=26);
    assert.ok(onFloor(id,m)&&planManualRoute(id,entry,m));
  }
  assert.deepEqual(decodeSave(encodeSave(saved)).state.maps[id].monsters,saved.maps[id].monsters);
});

test('a Payon elite retains its cooldown through save, then reappears across walkable map quadrants',()=>{
  let s=createGame(66);
  const id='forest', map=MAPS[id], entry=map.deploy;
  const elite=s.maps[id].monsters.find(m=>m.isElite);
  let c=s.characters[0];
  Object.assign(c,{job:'swordsman',level:150,jobLevel:50,skills:{bash:10}});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:id}),null);
  Object.assign(c,{order:'hold',attackTimer:80,hp:stats(c).hp,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
  Object.assign(elite,{x:c.x,y:c.y,hp:1,timer:80,statuses:{poison:{remaining:3,potency:30,sourceId:c.id}}});
  tick(s,STEP);
  assert.equal(elite.rewarded,true);
  assert.ok(elite.respawn>=60&&elite.respawn<=90);
  s=decodeSave(encodeSave(s)).state;
  const field=s.maps[id],mobile=field.monsters.find(m=>m.id===elite.id);
  assert.equal(mobile.respawn,elite.respawn);
  const options={offline:true,effects:false,idleMaps:new Set(Object.keys(MAPS).filter(x=>x!==id))};
  advance(s,mobile.respawn-.15,options);
  assert.ok(mobile.hp<=0);
  advance(s,.3,options);
  assert.ok(mobile.hp>0);
  const quadrants=new Set();
  for(let i=0;i<24;i++){
    const former=mobile.spawnHome;
    Object.assign(mobile,{hp:0,respawn:0,rewarded:true});
    tick(s,STEP,options);
    assert.equal(field.monsters.filter(m=>m.isElite).length,1);
    assert.ok(mobile.isElite&&mobile.hp===monsterMaxHp(mobile));
    assert.ok(distance(former,mobile.spawnHome)>=16);
    assert.ok(distance(entry,mobile.spawnHome)>=18);
    assert.ok(onFloor(id,mobile)&&planManualRoute(id,entry,mobile));
    quadrants.add([Math.sign(mobile.x),Math.sign(mobile.y)].join(','));
  }
  assert.ok(quadrants.size>=3);
});

test('each ordinary Prontera species has different armory/regular pools, and map info uses those exact pools',()=>{
  const map='meadow',s=createGame(1),tier=10,full=armoryLootPool(tier),rolls=new Set();
  const intel=currentMapIntel(map,s.maps[map],{armory:true});
  for(const row of intel.mobs.filter(x=>x.kind==='normal')){
    const pool=mapSpeciesGearPool(map,row.id,full);
    assert.ok(pool.length<full.length/2);
    assert.deepEqual(row.loot.find(x=>x.title.startsWith('Lv. 10')).items,pool);
    assert.deepEqual(row.loot.find(x=>x.title==='Field equipment').items,regionalSpeciesGearPool(map,row.id));
    assert.equal(row.loot.some(x=>x.title==='Relic drops'),false);
    for(const item of pool){assert.ok(!rolls.has(item));rolls.add(item);}
    const key=Array.from({length:1000},(_,i)=>row.id+i).find(k=>armoryDraw(k+':chance')<.012);
    assert.ok(key);
    const a=armoryLootItem({tier,rank:'normal',key,fieldPool:pool,compatible:()=>false,owned:()=>new Set(pool)});
    const b=armoryLootItem({tier,rank:'normal',key,fieldPool:pool,compatible:()=>true,owned:()=>new Set()});
    assert.ok(pool.includes(a));assert.equal(a,b);
  }
  assert.match(currentMapIntelMarkup(map,s.maps[map],{armory:true}),/regardless of your roster/);
  assert.doesNotMatch(currentMapIntelMarkup(map,s.maps[map],{armory:true}),/Relic drops|Items depend/);
  assert.ok(FORGE.guard&&FORGE.iron);
  assert.ok(codexIndexPage('Guard insignia','items').entries.find(x=>x.id==='guard').sources.every(source=>source.startsWith('Craft:')));
});

test('actual monster deaths cannot grant a starter relic but do grant per-species armory drops',()=>{
  const s=createGame(77),id='meadow',[c]=s.characters,field=s.maps[id],m=field.monsters.find(m=>m.kind==='poring'&&!m.isElite);
  Object.assign(c,{level:150,jobLevel:50,job:'swordsman',skills:{bash:5}});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:id}),null);
  Object.assign(c,{order:'hold',attackTimer:999,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
  field.monsters=[m];
  const options={effects:true,idleMaps:new Set(Object.keys(MAPS).filter(x=>x!==id))};
  for(let i=0;i<550;i++){
    Object.assign(m,{x:c.x,y:c.y,hp:1,timer:999,rewarded:false,respawn:0,statuses:{poison:{remaining:1,potency:40,sourceId:c.id}}});
    tick(s,STEP,options);assert.equal(m.rewarded,true);
  }
  assert.equal(s.inventory.equipment.iron,0);
  assert.equal(s.inventory.equipment.guard,0);
  const dropped=s.inventory.gearItems.filter(x=>x.itemId.startsWith('armory_'));
  assert.ok(dropped.length>0);assert.ok(dropped.every(x=>mapSpeciesGearPool(id,m.kind,armoryLootPool(10)).includes(x.itemId)));
});
