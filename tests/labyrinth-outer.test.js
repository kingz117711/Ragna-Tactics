import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAPS, STEP} from '../src/data.js';
import {createGame,command,tick,advance} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {onFloor,routeStep,clearFloorLine} from '../src/dungeon-navigation.js';
import imported from '../src/imported-map-data.json' with {type:'json'};
import {runtimeImportedFields,NATIVE_WORLD_EXPANSION} from '../src/native-world-scale.js';
const id='labyrinth-outer',map=MAPS[id],baked=imported[id],field=runtimeImportedFields[id];
const path='public/assets/imported-maps/'+id+'/';
const read=f=>JSON.parse(readFileSync(path+f));
const scene=read('scene.json'),provenance=read('provenance.json');

test('retains 25 native rooms and has 28 rendered, walkable boardwalk links',()=>{
 assert.equal(field.source,'prt_maze01');
 assert.equal(provenance.nativeRoomCount,25);
 assert.equal(provenance.connections.length,28);
 assert.equal(provenance.excludedComponents.length,2);
 assert.equal(scene.recipe.objects.length,529);
 assert.equal(readFileSync(path+'ground.bin').byteLength,scene.groundVertices*32);
 const walkCount=field.walk.join('').replaceAll('#','').length;
 assert.equal(walkCount,provenance.nativeWalkableCells-provenance.excludedComponents.reduce((s,x)=>s+x.count,0)+provenance.connectorCells);
 assert.equal(walkCount,provenance.connectedPlayableCells);
 for(const link of provenance.connections){
  const [a,b]=link.landings.map(([x,y])=>({x:field.origin[0]+x*field.step,y:field.origin[1]+y*field.step}));
  assert.ok(link.addedCells>0);
  assert.ok(clearFloorLine(id,a,b),JSON.stringify(link));
 }
});

test('every hunting spot is distinct, reachable from arrival, and keeps a return route',()=>{
 assert.equal(map.count,36);
 assert.deepEqual(map.levels,[12,18]);
 assert.deepEqual(map.species,['smokie','horn','creamy']);
 for(const z of map.zones){
  assert.ok(Math.hypot(z.x-field.entry.x,z.y-field.entry.y)>=3);
  for(const [start,end] of [[field.entry,z],[z,field.entry]]){
   let p=start;let n=0;
   while(Math.hypot(p.x-end.x,p.y-end.y)>field.step&&n++<70){
    const q=routeStep(id,p,end);
    assert.ok(clearFloorLine(id,p,q),z.label);
    assert.notDeepEqual(q,p,z.label);
    p=q;
   }
   assert.ok(Math.hypot(p.x-end.x,p.y-end.y)<=field.step,z.label);
  }
 }
});

test('level 12 party auto-farms for 30 simulated seconds and settles 30 minutes offline',()=>{
 const make=()=>{
  const s=createGame(20261231);
  for(const c of s.characters)c.level=12;
  assert.equal(command(s,{type:'deploy',ids:['c1','c2'],mapId:id}),null);
  return s;
 };
 const s=make();
 for(let i=0;i<Math.round(30/STEP);i++){
  tick(s,STEP,{effects:false});
  for(const c of s.characters)assert.ok(onFloor(id,c),`${c.id} left the floor during combat`);
 }
 assert.ok(Math.abs(s.time-30)<1e-8);
 assert.ok(s.milestones.enemiesDefeated>0);
 const offline=make();const start=performance.now();
 advance(offline,1800,{offline:true,effects:false});
 assert.ok(offline.milestones.enemiesDefeated>0);
 assert.ok(performance.now()-start<60000);
 console.log(JSON.stringify({combatKills:s.milestones.enemiesDefeated,offlineKills:offline.milestones.enemiesDefeated,
   offlineZeny:offline.inventory.zeny,offlineSeconds:Math.round((performance.now()-start)/100)/10}));
});

test('version 1 saves repair old Outer Hedge locations without moving units on other maps',()=>{
 const state=createGame(17);
 for(const c of state.characters)c.level=12;
 assert.equal(command(state,{type:'deploy',ids:['c1'],mapId:id}),null);
 assert.equal(command(state,{type:'deploy',ids:['c2'],mapId:'meadow'}),null);
 const blocked={x:field.origin[0],y:field.origin[1]};
 assert.ok(!onFloor(id,blocked));
 const hero=state.characters[0], enemy=state.maps[id].monsters[0];
 Object.assign(hero,blocked,{home:blocked,destination:blocked,farmCenter:blocked});
 Object.assign(enemy,blocked,{home:blocked,spawnHome:blocked});
 const decoded=decodeSave(encodeSave(state)).state;
 const restored=decoded.characters[0], mob=decoded.maps[id].monsters[0];
 for(const point of [restored,restored.home,restored.destination,restored.farmCenter,mob,mob.home,mob.spawnHome]){
  assert.ok(onFloor(id,point));
 }
 assert.deepEqual(decoded.characters[1],state.characters[1]);
 assert.deepEqual(decoded.inventory,state.inventory);
 assert.deepEqual(decodeSave(encodeSave(decoded)).state.characters,decoded.characters);
});

test('enlarges only the Outer Hedge world, with the same grid and aligned scene anchors', () => {
 assert.equal(field.worldScale,1.5);
 assert.equal(baked.step,.9);
 assert.equal(field.step,baked.step*NATIVE_WORLD_EXPANSION[id]);
 assert.deepEqual(map.bounds,field.bounds);
 assert.deepEqual(scene.layout.relief.origin,baked.origin);
 assert.equal(scene.layout.relief.step,baked.step);
 assert.deepEqual(map.worldGate,{...field.entry,label:'Arrival Portal'});
 assert.deepEqual(scene.layout.routes,provenance.connections.map(link=>link.landings.map(([x,y])=>
   [x,y].map((v,i)=>+((baked.origin[i]+v*baked.step).toFixed(6))))));
});

test('all boardwalks share watertight corners and meet the native floor at their landings', () => {
 const bytes=readFileSync(path+'ground.bin');
 assert.equal(scene.deckVertices,provenance.deckMeshCells*6);
 assert.ok(scene.deckDepthBias>0 && scene.deckDepthBias<.025);
 const deckStart=bytes.length-scene.deckVertices*32;
 const grid=(offset,axis)=>Math.round((bytes.readFloatLE(offset+axis*4)-baked.origin[axis])/baked.step+.5);
 const xyz=offset=>[grid(offset,0),grid(offset,1),bytes.readFloatLE(offset+8)];
 const quads=new Map(), decks=new Map(), deckCells=new Set();
 for(let offset=0;offset<deckStart;offset+=3*32){
  const vs=[0,32,64].map(i=>xyz(offset+i));
  const xs=vs.map(v=>v[0]), ys=vs.map(v=>v[1]);
  const x=Math.min(...xs),y=Math.min(...ys);
  if(Math.max(...xs)-x!==2||Math.max(...ys)-y!==2)continue;
  const key=x+','+y;
  if(!quads.has(key))quads.set(key,[]);
  quads.get(key).push(vs);
 }
 for(let offset=deckStart;offset<bytes.length;offset+=6*32){
  const [x,y]=xyz(offset);
  deckCells.add(x+','+y);
  assert.equal(field.walk[y][x],'.','deck visuals must not imply a blocked crossing');
  for(let i=0;i<6;i++){
   const [cx,cy,z]=xyz(offset+i*32), key=cx+','+cy;
   if(decks.has(key))assert.equal(decks.get(key),z);
   decks.set(key,z);
  }
 }
 assert.equal(deckCells.size,provenance.deckMeshCells);
 const apronCells=new Set(provenance.deckAprons.map(p=>p.join(',')));
 assert.equal(apronCells.size,provenance.deckMeshCells-provenance.connectorCells);
 let welded=0;
 for(const [key,z] of decks){
  const [x,y]=key.split(',').map(Number), heights=[];
  for(const cx of [x-1,x])for(const cy of [y-1,y]){
   if(field.walk[cy]?.[cx]!=='.'||(deckCells.has(cx+','+cy)&&!apronCells.has(cx+','+cy)))continue;
   for(const [a,b,c] of quads.get(2*Math.floor(cx/2)+','+2*Math.floor(cy/2))||[]){
    const dx=b[0]-a[0], dy=b[1]-a[1], ex=c[0]-a[0], ey=c[1]-a[1];
    const det=dx*ey-dy*ex, u=((x-a[0])*ey-(y-a[1])*ex)/det, v=(dx*(y-a[1])-dy*(x-a[0]))/det;
    if(Math.min(u,v,1-u-v)>=0)heights.push((1-u-v)*a[2]+u*b[2]+v*c[2]);
   }
  }
  if(heights.length){welded++;assert.ok(heights.some(h=>Math.abs(z-provenance.deckLift-h)<.0001),key+' has a gap');}
 }
 assert.equal(welded,provenance.weldedTerrainCorners);
 assert.ok(welded>100);
});
