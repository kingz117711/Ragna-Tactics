import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAPS,STEP} from '../src/data.js';
import {createGame,command,tick,advance,stats,autoAllocationPlan} from '../src/sim.js';
import {ARMORY_TIER_LEVELS} from '../src/armory.js';
import {onFloor,clearFloorLine,routeStep} from '../src/dungeon-navigation.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import data from '../src/imported-map-data.json' with {type:'json'};
import {runtimeImportedFields,expandImportedArt} from '../src/native-world-scale.js';
import authored from '../src/dungeon-fields.json' with {type:'json'};
import byalan from '../tools/imported-maps/byalan-mjolnir.json' with {type:'json'};
import payon from '../tools/imported-maps/payon.json' with {type:'json'};
import alberta from '../tools/imported-maps/alberta-islands.json' with {type:'json'};
import morroc from '../tools/imported-maps/morroc.json' with {type:'json'};

import ant from '../tools/imported-maps/ant-hell-pyramid.json' with {type:'json'};

import geffen from '../tools/imported-maps/geffen-orc.json' with {type:'json'};

import glast from '../tools/imported-maps/aldebaran-glast.json' with {type:'json'};

import juno from '../tools/imported-maps/juno-hugel.json' with {type:'json'};

import rachel from '../tools/imported-maps/rachel-lighthalzen.json' with {type:'json'};

import west from '../tools/imported-maps/west-prontera.json' with {type:'json'};

for (const config of [byalan,payon,alberta,morroc,ant,geffen,glast,juno,rachel,west]) for (const [id,cfg] of Object.entries(config.maps)) {
 const map=MAPS[id],baked=data[id],field=runtimeImportedFields[id];
 const read=(name)=>JSON.parse(readFileSync('public/assets/imported-maps/'+id+'/'+name));
 const point=([x,y])=>({x:field.origin[0]+x*field.step,y:field.origin[1]+y*field.step});
 const farm=()=>{
  const s=createGame(20261203);
  // A level number alone does not upgrade a Novice's equipment, attributes,
  // skills or current HP. Exercise regional farming with the same geared
  // Knight fixture used by the dedicated dungeon lifecycle tests.
  for(const c of s.characters){
   c.level=authored[id].levels[1];c.job='knight';c.jobLevel=50;
   c.attributes=autoAllocationPlan(c);
   c.skills={bash:10,magnum_break:10,bowling_bash:10};
   c.activeSkills=['bowling_bash','bash'];c.activeSkill='bowling_bash';
   const tier=ARMORY_TIER_LEVELS.filter(n=>n<=c.level).at(-1);
   if(tier)c.gear=Object.fromEntries(Object.entries({weapon:`armory_weapon_sword_${tier}`,
     shield:`armory_field_${tier}_shield`,armor:`armory_set_${tier}_guard_armor`,
     garment:`armory_set_${tier}_guard_garment`,footwear:`armory_set_${tier}_guard_footwear`})
     .map(([slot,itemId])=>[slot,{itemId,uid:`regional-test-${id}-${c.id}-${slot}`,refine:5}]));
   c.hp=stats(c).hp;c.sp=stats(c).sp;
  }
  assert.equal(command(s,{type:'deploy',ids:['c1','c2'],mapId:id}),null);
  return s;
 };
 test(id+': verified native layout, preserved tuning and two-way routes',()=>{
  const scene=read('scene.json'),p=read('provenance.json');
  assert.equal(field.source,cfg.source);
  assert.equal(baked.worldScale,cfg.scale);
  assert.equal(p.packageSha256,config.sha256);
  assert.deepEqual(p.anchors,cfg.anchors);
  assert.equal(field.walk.join('').replaceAll('#','').length,cfg.roomCells?.reduce((sum,n)=>sum+n,0)??cfg.main);
  assert.deepEqual(p.excludedComponents.map(c=>c.count),cfg.excluded);
  assert.deepEqual(scene.layout.entry,baked.entry);
  expandImportedArt(id,scene,new Float32Array());
  assert.deepEqual(scene.layout.entry,map.deploy);
  assert.deepEqual(map.zones.map(z=>[z.label,z.r]),authored[id].zones.map(z=>[z.label,z.r]));
  assert.ok(scene.layout.routes.length>=map.zones.length);
  for(const route of scene.layout.routes)for(let i=1;i<route.length;i++){
   const [x,y]=route[i-1], [a,b]=route[i];
   assert.ok(clearFloorLine(id,{x,y},{x:a,y:b}),'display route stays on native floor');
  }
  for(const target of map.zones)for(const [a,b] of [[map.deploy,target],[target,map.deploy]]){
   let position=a;
   for(let n=0;n<650&&Math.hypot(position.x-b.x,position.y-b.y)>field.step;n++){
    const next=routeStep(id,position,b);
    assert.notDeepEqual(next,position,target.label);
    assert.ok(clearFloorLine(id,position,next),target.label);
    position=next.portalExit??next;
   }
   assert.ok(Math.hypot(position.x-b.x,position.y-b.y)<=field.step,target.label);
  }
 });
 if(map.boss)continue; // Dedicated arenas have an independent encounter lifecycle test.
 test(id+': live and offline farming plus scoped old-save repair',()=>{
  const live=farm();
  for(let i=0;i<Math.round(95/STEP);i++){
   tick(live,STEP,{effects:false});
   assert.ok(live.characters.every(c=>onFloor(id,c)));
  }
  assert.ok(live.milestones.enemiesDefeated>0, 'online combat');
  const offline=farm();
  advance(offline,1800,{offline:true,effects:false});
  assert.ok(offline.milestones.enemiesDefeated>0, 'offline combat');
  const saved=farm(),blocked=point([0,0]);
  Object.assign(saved.characters[0],blocked,{home:blocked,destination:blocked,farmCenter:blocked});
  const loaded=decodeSave(encodeSave(saved)).state;
  for(const p of [loaded.characters[0],loaded.characters[0].home,loaded.characters[0].destination,loaded.characters[0].farmCenter]){
   assert.ok(onFloor(id,p));
  }
  assert.deepEqual(loaded.inventory,saved.inventory);
  assert.deepEqual(decodeSave(encodeSave(loaded)).state.characters,loaded.characters);
 });
}
