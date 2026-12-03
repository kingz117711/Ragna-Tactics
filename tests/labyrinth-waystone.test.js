import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAPS,STEP} from '../src/data.js';
import {createGame,command,tick,advance} from '../src/sim.js';
import {onFloor,clearFloorLine,routeStep} from '../src/dungeon-navigation.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import data from '../src/imported-map-data.json' with {type:'json'};

const id='labyrinth-2f', map=MAPS[id], field=data[id];
const read=name=>JSON.parse(readFileSync('public/assets/imported-maps/labyrinth-2f/'+name));
const p=read('provenance.json'), scene=read('scene.json');
import {runtimeImportedFields,expandImportedArt} from '../src/native-world-scale.js';
const runtime=runtimeImportedFields[id];
const point=([x,y])=>({x:runtime.origin[0]+x*runtime.step,y:runtime.origin[1]+y*runtime.step});
const farm=()=>{
 const s=createGame(20261203);
 for(const c of s.characters)c.level=16;
 assert.equal(command(s,{type:'deploy',ids:['c1','c2'],mapId:id}),null);
 return s;
};

test('native bridge joins two islands at the approved scale, without adding routes',()=>{
 assert.equal(field.source,'prt_maze02');
 assert.equal(field.worldScale,1.5);
 assert.equal(field.step,.96);
 assert.deepEqual(map.bounds,runtime.bounds);
 assert.equal(field.walk.join('').replaceAll('#','').length,9504);
 assert.deepEqual(p.excludedComponents.map(c=>c.count),[400,399]);
 assert.deepEqual(scene.layout.entry,field.entry);
 const expanded=structuredClone(scene);expandImportedArt(id,expanded,new Float32Array());
 assert.deepEqual(expanded.layout.entry,map.deploy);
 assert.deepEqual(p.nativeBridgeLandings,[[106,74],[106,126]]);
 assert.ok(clearFloorLine(id,...p.nativeBridgeLandings.map(point)));
 assert.deepEqual(map.levels,[16,22]);
 assert.deepEqual(map.species,['yoyo','mantis','savage']);
 for(const zone of map.zones){
  assert.ok(onFloor(id,zone));
  for(const [start,target] of [[map.deploy,zone],[zone,map.deploy]]){
   let x=start;
   for(let n=0;n<100&&Math.hypot(x.x-target.x,x.y-target.y)>runtime.step;n++){
    const next=routeStep(id,x,target);
    assert.notDeepEqual(next,x,zone.label);
    assert.ok(clearFloorLine(id,x,next),zone.label);
    x=next;
   }
   assert.ok(Math.hypot(x.x-target.x,x.y-target.y)<=runtime.step,zone.label);
  }
 }
});

test('level 16 party farms on the native floor online and offline; old saves repair positions',()=>{
 const live=farm();
 for(let i=0;i<Math.round(60/STEP);i++){
  tick(live,STEP,{effects:false});
  assert.ok(live.characters.every(c=>onFloor(id,c)));
 }
 assert.ok(live.milestones.enemiesDefeated>0);
 const offline=farm();
 advance(offline,1800,{offline:true,effects:false});
 assert.ok(offline.milestones.enemiesDefeated>0);
 const saved=farm(), blocked=point([0,0]);
 Object.assign(saved.characters[0],blocked,{home:blocked});
 const loaded=decodeSave(encodeSave(saved)).state;
 assert.ok(onFloor(id,loaded.characters[0]));
 assert.ok(onFloor(id,loaded.characters[0].home));
 assert.deepEqual(loaded.inventory,saved.inventory);
 assert.deepEqual(decodeSave(encodeSave(loaded)).state.characters,loaded.characters);
});
