import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MAPS,STEP} from '../src/data.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {createGame,command,tick,advance,stats,settleOffline,populateFieldMvps} from '../src/sim.js';
import {onFloor,sameFloorRoom,routeStep} from '../src/dungeon-navigation.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {buildLifecycleRoster,finishLifecycleBoss} from './fixtures/dedicated-boss-lifecycle.mjs';
import {runtimeImportedFields as fields,NATIVE_WORLD_EXPANSION,NATIVE_WORLD_V1_UPGRADE,NATIVE_SCENERY_EXPANSION} from '../src/native-world-scale.js';

test('Thanatos keeps his on-floor dais, retinue, Memory Seal and reset',()=>{
 const id='thanatos-tower', map=MAPS[id],s=createGame(1807),ids=buildLifecycleRoster(s,id);
 assert.equal(map.importedSource,'tha_t12');
 assert.equal(map.boss,true);
 assert.deepEqual(map.retinue,['odiumThanatos','desperoThanatos']);
 assert.deepEqual([map.bossSpawn.x,map.bossSpawn.y],[map.zones.at(-1).x,map.zones.at(-1).y]);
 for(const c of s.characters){
  c.level=145;c.job='knight';c.attributes={str:70,vit:90};
  c.hp=stats(c).hp;c.sp=stats(c).sp;
 }
 assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
 const runtime=s.maps[id],boss=runtime.monsters.find(m=>m.kind===map.monster);
 assert.ok(onFloor(id,boss));
 assert.ok(Math.hypot(boss.x-map.bossSpawn.x,boss.y-map.bossSpawn.y)<.1);
 assert.equal(command(s,{type:'hold',ids}),null);
 for(let i=0;i<Math.ceil(9/STEP)&&!runtime.telegraph;i++){
  tick(s,STEP,{effects:true});
  assert.ok(s.characters.every(c=>onFloor(id,c)));
 }
 const first=runtime.telegraph;
 assert.ok(first);
 assert.equal(first.innerRadius,undefined,'the opening warning is a center mark');
 for(let i=0;i<Math.ceil(18/STEP)&&(!runtime.telegraph||runtime.telegraph===first);i++)tick(s,STEP,{effects:true});
 assert.equal(runtime.telegraph?.innerRadius,3,'the next warning is the Memory Seal ring');
 assert.equal(runtime.telegraph?.radius,8);
 const offline=decodeSave(encodeSave(s)).state;
 settleOffline(offline,180);
 assert.ok(offline.characters.every(c=>c.mapId===null));
 finishLifecycleBoss(s,id);
 assert.equal(command(s,{type:'retreat',ids}),null);
 advance(s,4);
 assert.ok(s.characters.every(c=>c.mapId===null));
 assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
 assert.equal(s.maps[id].bossDefeated,true,'returning early does not bypass the respawn timer');
});

for(const [name,id] of [['detardeurus','abyss-lake'],['ifrit','thor-volcano']]){
 test(name+' spawns once at a valid native location',()=>{
  const map=MAPS[id],s=createGame(42);
  assert.equal(FIELD_MVP_ENCOUNTERS[name].mapId,id);
  const [m]=populateFieldMvps(s,map);
  assert.deepEqual(populateFieldMvps(s,map,{enabled:[name]}),[]);
  assert.equal(m.kind,FIELD_MVP_ENCOUNTERS[name].kind);
  assert.ok(onFloor(id,m));
  assert.equal(m.mvpParticipants.length,0);
 });
}

test('Abyss Shore retains both native floors and the ferry crosses both ways',()=>{
 const id='abyss-shore',f=fields[id],s=createGame(42),[c]=s.characters;
 c.level=125;
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:id}),null);
 s.maps[id].monsters=[];
 const world=([x,y])=>({x:f.origin[0]+x*f.step,y:f.origin[1]+y*f.step});
 assert.equal(f.walk.join('').replaceAll('#','').length,43868);
 assert.equal(f.portals.length,2);
 for(const d of f.portals){
  const a=world(d.from),b=world(d.to);
  assert.ok(onFloor(id,a)&&onFloor(id,b));
  assert.ok(!sameFloorRoom(id,a,b));
  assert.deepEqual(routeStep(id,a,b).portalExit,b);
  Object.assign(c,a);
  assert.equal(command(s,{type:'move',ids:[c.id],mapId:id,point:b}),null);
  for(let i=0;i<100&&c.order!=='hold';i++){tick(s,STEP,{effects:false});assert.ok(onFloor(id,c));}
  assert.ok(sameFloorRoom(id,c,b)&&Math.hypot(c.x-b.x,c.y-b.y)<f.step);
 }
});

test('Juno retune increases the field and Nogg levels while keeping a smaller gorge change',()=>{
 assert.ok(NATIVE_WORLD_EXPANSION['juno-field']>1.35);
 assert.equal(NATIVE_WORLD_V1_UPGRADE['juno-gorge'],undefined);
 assert.ok(NATIVE_SCENERY_EXPANSION['juno-gorge']>1);
 for(const id of ['juno-field','magma-dungeon','magma-2f']){
  const k=NATIVE_WORLD_EXPANSION[id],f=fields[id];
  assert.equal(MAPS[id].bounds.x,f.bounds.x);
  assert.ok(k>1 && onFloor(id,MAPS[id].deploy));
 }
});

test('a save from the previous preview applies only the Juno scale difference once',()=>{
 const s=createGame(4166),[hero,neighbor]=s.characters;
 assert.equal(command(s,{type:'deploy',ids:[neighbor.id],mapId:'meadow'}),null);
 const point={...MAPS['juno-field'].deploy};
 const k=NATIVE_WORLD_V1_UPGRADE['juno-field'];
 const old={x:point.x/k,y:point.y/k};
 Object.assign(hero,old,{mapId:'juno-field',home:old,farmCenter:old,destination:old});
 Object.assign(neighbor,MAPS.meadow.deploy,{mapId:'meadow'});
 s.nativeWorldScaleVersion=1;
 s.milestones.expeditionStep=1; // this preview save has already begun its first expedition
 const loaded=decodeSave(encodeSave(s)).state;
 assert.equal(loaded.nativeWorldScaleVersion,2);
 const actual=loaded.characters[0];
 for(const p of [actual,actual.home,actual.farmCenter,actual.destination]){
  assert.deepEqual({x:p.x,y:p.y},point);
  assert.ok(onFloor('juno-field',p));
 }
 assert.deepEqual(loaded.characters[1],neighbor);
 assert.deepEqual(loaded.inventory,s.inventory);
 assert.deepEqual(loaded.milestones,s.milestones);
 assert.deepEqual(decodeSave(encodeSave(loaded)).state.characters,loaded.characters);
});
