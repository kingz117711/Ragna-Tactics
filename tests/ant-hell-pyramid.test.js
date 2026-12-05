import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,STEP} from '../src/data.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {createGame,populateFieldMvps,command,tick} from '../src/sim.js';
import {routeStep,onFloor,sameFloorRoom} from '../src/dungeon-navigation.js';
import {runtimeImportedFields as fields} from '../src/native-world-scale.js';
import config from '../tools/imported-maps/ant-hell-pyramid.json' with {type:'json'};

const sanctum='sphinx-sanctum';
const field=fields[sanctum];
const world=([x,y])=>({x:field.origin[0]+x*field.step,y:field.origin[1]+y*field.step});

test('Sphinx Sanctum uses original doors in both directions and keeps all three floors',()=>{
 const map=MAPS[sanctum], game=createGame(20261203);
 game.characters[0].level=63;
 assert.equal(command(game,{type:'deploy',ids:['c1'],mapId:sanctum}),null);
 game.maps[sanctum].monsters=[];
 const c=game.characters[0];
 const doors=config.maps[sanctum].portals;
 assert.deepEqual(field.portals,doors);
 for(const d of doors){
  const a=world(d.from),b=world(d.to);
  assert.ok(onFloor(sanctum,a)&&onFloor(sanctum,b),d.id);
  assert.ok(!sameFloorRoom(sanctum,a,b),d.id);
  assert.deepEqual(routeStep(sanctum,a,b).portalExit,b,d.id);
  Object.assign(c,a);
  assert.equal(command(game,{type:'move',ids:['c1'],mapId:sanctum,point:{x:b.x,y:b.y+2*field.step}}),null);
  let jumped=false;
  for(let k=0;k<200&&c.order!=='hold';k++){
   const prev={x:c.x,y:c.y};
   tick(game,STEP,{effects:false});
   assert.ok(onFloor(sanctum,c));
   if(!sameFloorRoom(sanctum,prev,c)){
    assert.deepEqual(prev,a,d.id);
    assert.deepEqual({x:c.x,y:c.y},b,d.id);
    jumped=true;
   }
  }
  assert.ok(jumped&&c.order==='hold'&&sameFloorRoom(sanctum,c,b),d.id);
 }
 assert.ok(sameFloorRoom(sanctum,map.deploy,map.zones.at(-1)));
});

for (const [id,mapId] of [['osiris','pyramid-dungeon'],['pharaoh',sanctum]]) {
 test(id+' respects spawn settings and spawns on native hunt ground',()=>{
  const s=createGame(20261203),map=MAPS[mapId],p=map.zones.at(-1);
  assert.equal(FIELD_MVP_ENCOUNTERS[id].mapId,mapId);
  assert.deepEqual(populateFieldMvps(s,map,{enabled:[]}),[]);
  const [m]=populateFieldMvps(s,map);
  assert.equal(m.kind,FIELD_MVP_ENCOUNTERS[id].kind);
  assert.ok(onFloor(mapId,m));
  assert.ok(Math.hypot(m.x-p.x,m.y-p.y)<fields[mapId].step);
  assert.ok(sameFloorRoom(mapId,m,map.deploy));
  assert.equal(m.mvpParticipants.length,0);
 });
}
