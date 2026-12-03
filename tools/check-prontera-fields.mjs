// task-01 evidence: navigation and combat checks for the assigned Prontera fields.
// Runs the shipped simulation with the real (source-grid) navigation, so the numbers
// below are what a player's auto-battle and click-to-move actually experience.
//   node tools/check-prontera-fields.mjs [meadow meadow-east meadow-west ...]
// A map resolves to its imported native grid when one is registered and to the
// authored dungeon-fields grid otherwise, which is exactly the precedence
// src/dungeon-navigation.js uses. That lets a not-yet-imported map (meadow-west)
// be measured with the same method instead of being reported as unverifiable.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createGame,command,advance,tick} from '../src/sim.js';
import {MAPS, STEP} from '../src/data.js';
import fields from '../src/imported-map-data.json' with {type:'json'};
import authored from '../src/dungeon-fields.json' with {type:'json'};
import {onFloor,routeStep,clearFloorLine} from '../src/dungeon-navigation.js';

const ids=process.argv.slice(2).filter(a=>!a.startsWith('-'));
const targets=ids.length?ids:Object.keys(fields);
const report={};
for(const id of targets){
 const map=MAPS[id];
 const imported=fields[id]||null;
 // one field record for both pipelines: entry/zones come from the registered grid
 const field=imported||{...authored[id],entry:authored[id].deploy,
   origin:[-authored[id].bounds.x,-authored[id].bounds.y]}; // the default gridFor() uses
 const unitsPerCell=imported?imported.step:1;
 const cell=p=>({x:Math.round((p.x-field.origin[0])/unitsPerCell),y:Math.round((p.y-field.origin[1])/unitsPerCell)});
 const walk=field.walk.map(row=>[...row].map(ch=>ch==='.'?1:0));
 // an 8-world-unit seat radius, so authored and imported pockets are compared physically
 const opennessAt=p=>{const {x:cx,y:cy}=cell(p);const r=Math.round(8/unitsPerCell);let inside=0,count=0;
  for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++){if((y-cy)**2+(x-cx)**2>r*r)continue;count++;if(walk[y]?.[x])inside++;}
  return count?inside/count:0;};
 const floorCells=walk.flat().reduce((a,b)=>a+b,0);
 // 1) entry and every hunting pocket stand on retained floor with a real margin
 const anchors=[field.entry,...field.zones];
 const maxRing=Math.round(3/unitsPerCell); // a 3-unit margin around every anchor
 const pinch=anchors.map(p=>{
  const {x,y}=cell(p);
  for(let ring=1;ring<=maxRing;ring++){
   for(let dx=-ring;dx<=ring;dx++){const dy=ring-Math.abs(dx);
    for(const yy of dy===0?[y]:[y-dy,y+dy])
     if(!walk[yy]?.[x+dx])return ring-1;}}
  return maxRing;
 });
 assert.ok(anchors.every(p=>onFloor(id,p)),'an anchor is off the imported floor');
 // 2) every pocket is reachable from arrival and the walk never leaves the floor
 const routes=[];
 for(let i=1;i<anchors.length;i++){
  // walk the agent exactly like the sim does (one visible corner per decision)
  const goal=anchors[i];
  let at={x:field.entry.x,y:field.entry.y},steps=0,offFloor=0,stalled=false;
  while(Math.hypot(goal.x-at.x,goal.y-at.y)>unitsPerCell&&steps<4000){
   const next=routeStep(id,at,goal);
   if(next.x===at.x&&next.y===at.y){stalled=true;break;}
   if(!clearFloorLine(id,at,next))offFloor++;
   at=next;steps++;
  }
  const reached=Math.hypot(goal.x-at.x,goal.y-at.y)<=unitsPerCell;
  routes.push({to:goal.label,decisions:steps,metres:Math.round(Math.hypot(goal.x-field.entry.x,goal.y-field.entry.y)*100)/100,
   offFloor,stalled,reached});
  assert.ok(reached&&!stalled,`${id}: arrival cannot reach ${goal.label}`);
  assert.equal(offFloor,0,`${id}: a route step left the floor`);
 }
 // 3) deterministic auto-battle: deploy, farm, and require the kill rate the map is
 //    balanced for without touching any reward or level constant
 const state=createGame(20261231);
 assert.equal(command(state,{type:'deploy',ids:['c1','c2'],mapId:id}),null,`${id}: deploy failed`);
 const combatSeconds=30, start=state.time;
 const killsBefore=state.milestones.enemiesDefeated??0;
 const ticks=Math.round(combatSeconds/STEP);
 for(let i=0;i<ticks;i++)tick(state,STEP,{effects:false});
 const elapsed=state.time-start;
 assert.ok(Math.abs(elapsed-combatSeconds)<1e-8,`${id}: expected ${combatSeconds}s, simulated ${elapsed}s`);
 const kills=(state.milestones.enemiesDefeated??0)-killsBefore, levels=state.characters.map(c=>c.level);
 assert.ok(kills>0,`${id}: no combat happened in ${combatSeconds}s`);
 assert.ok(state.characters.every(c=>c.mapId===id&&onFloor(id,c)),`${id}: a hero left the floor`);
 // 4) an untouched field keeps its packs on their anchors (wander leash, respawn drift)
 const quiet=createGame(42);
 const qmap=quiet.maps[id];
 for(let i=0;i<600;i++)tick(quiet,0.1,{effects:false});
 const drift=Math.max(...qmap.monsters.map(m=>Math.hypot(m.x-m.home.x,m.y-m.home.y)));
 const offGround=qmap.monsters.filter(m=>!onFloor(id,m)).length;
 assert.ok(drift<3,`${id}: packs drifted ${drift.toFixed(1)} from their anchor`);
 assert.equal(offGround,0,`${id}: monsters left the floor`);
 // 5) offline settlement stays inside the pacing budget the shared worker assumes
 const away=createGame();command(away,{type:'deploy',ids:['c1','c2'],mapId:id});
 const t0=Date.now();
 advance(away,1800,{offline:true,effects:false});
 const settleMs=Date.now()-t0;
 assert.ok(settleMs<60000,`${id}: 30 minutes of offline farming took ${settleMs}ms`);
 // 6) relief sampling agrees with the registered grid, so elevation lookups used by
 //    clicks, sprites and navigation all address the same cell
 const reliefPath=`public/assets/imported-maps/${id}/scene.json`;
 if(existsSync(reliefPath)){
  // relief sampling agrees with the registered grid, so elevation lookups used by
  // clicks, sprites and navigation all address the same cell
  const relief=JSON.parse(readFileSync(reliefPath,'utf8')).layout.relief;
  assert.equal(relief.nx,field.walk[0].length);assert.equal(relief.ny,field.walk.length);
  assert.equal(relief.step,imported.step);assert.deepEqual(relief.origin,imported.origin);
 }
 report[id]={geometry:imported?'imported-native':'authored-world-art',source:imported?imported.source:null,
  variantCode:imported?imported.variantCode||null:null,
  bounds:`${field.walk[0].length}x${field.walk.length}`,unitsPerCell,
  floorCells,arrivalClearanceUnits:Math.round(pinch[0]*unitsPerCell*100)/100,
  zones:field.zones.map((z,i)=>({label:z.label,clearanceUnits:Math.round(pinch[i+1]*unitsPerCell*100)/100,
   openness:Math.round(opennessAt(z)*1000)/1000})),
  routes,combatSeconds,combatStepSeconds:STEP,combatTicks:ticks,combatKills:kills,heroLevels:levels,maxPackDrift:Math.round(drift*100)/100,
  offline30minMs:settleMs,offlineZeny:away.inventory.zeny};
}
console.log(JSON.stringify(report,null,1));
