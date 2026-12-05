import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MAPS,STEP} from '../src/data.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {createGame,command,tick,populateFieldMvps} from '../src/sim.js';
import {onFloor,sameFloorRoom,routeStep} from '../src/dungeon-navigation.js';
import {runtimeImportedFields as fields} from '../src/native-world-scale.js';
import region from '../tools/imported-maps/aldebaran-glast.json' with {type:'json'};

test('Clock Tower balcony uses both marked transitions without walking through walls',()=>{
 const id='clock-tower',f=fields[id],s=createGame(42),[c]=s.characters;
 c.level=83;
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:id}),null);
 s.maps[id].monsters=[];
 const world=([x,y])=>({x:f.origin[0]+x*f.step,y:f.origin[1]+y*f.step});
 assert.deepEqual(f.portals,region.maps[id].portals);
 for(const door of f.portals){
  const a=world(door.from), b=world(door.to);
  assert.ok(onFloor(id,a)&&onFloor(id,b));
  assert.ok(!sameFloorRoom(id,a,b));
  assert.deepEqual(routeStep(id,a,b).portalExit,b);
  Object.assign(c,a);
  assert.equal(command(s,{type:'move',ids:[c.id],mapId:id,point:b}),null);
  for(let i=0;i<100&&c.order!=='hold';i++){
   tick(s,STEP,{effects:false});
   assert.ok(onFloor(id,c));
  }
  assert.ok(sameFloorRoom(id,c,b)&&Math.hypot(c.x-b.x,c.y-b.y)<f.step);
 }
});

test('Dark Lord respects spawn settings and has a valid spawn on native Churchyard ground',()=>{
 const map=MAPS['glast-churchyard'],s=createGame(42);
 assert.equal(FIELD_MVP_ENCOUNTERS.darkLord.mapId,map.id);
 assert.deepEqual(populateFieldMvps(s,map,{enabled:[]}),[]);
 const [m]=populateFieldMvps(s,map);
 const p=map.zones.at(-1);
 assert.ok(onFloor(map.id,m));
 assert.ok(Math.hypot(m.x-p.x,m.y-p.y)<fields[map.id].step);
 assert.equal(m.mvpParticipants.length,0);
});
