import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import fields from '../src/imported-map-data.json' with {type:'json'};
import {runtimeImportedFields,expandImportedArt,NATIVE_WORLD_EXPANSION} from '../src/native-world-scale.js';
import {MAPS} from '../src/data.js';
import {onFloor,clearFloorLine,routeStep} from '../src/dungeon-navigation.js';
import {createGame,command,advance,settleOffline} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {Renderer} from '../src/renderer.js';
const root=id=>'public/assets/imported-maps/'+id+'/';
const json=file=>JSON.parse(readFileSync(file,'utf8'));
test('pilot source geometry and fixed-camera scenery are complete and destinations stay stable',()=>{
 for(const [id,field]of Object.entries(fields)){
  const scene=json(root(id)+'scene.json'),proof=json(root(id)+'provenance.json');
  assert.equal(MAPS[id].roCode,field.variantCode||field.source);assert.equal(scene.source,field.source);
  if(field.variantCode)assert.notDeepEqual(JSON.stringify(field.zones),JSON.stringify(json('src/imported-map-data.json')[field.sharedSource||'meadow'].zones),'authored variants need distinct layouts');
  assert.equal(statSync(root(id)+'ground.bin').size,scene.groundVertices*32);
  assert.equal(scene.recipe.objects.length,scene.sourceModelInstances);
  assert.ok(proof.verifiedSourceFiles.length>=10);assert.ok(scene.sheets.length>0);
  assert.ok(onFloor(id,MAPS[id].deploy));assert.ok(MAPS[id].zones.every(p=>onFloor(id,p)));
 }
});
test('native-resolution routes stay on the source floor and connect entrance to hunting pockets',()=>{
 for(const [id,field]of Object.entries(runtimeImportedFields))for(const target of field.zones){
  let p={...field.entry};let travelled=0;
  for(let n=0;n<1500&&Math.hypot(p.x-target.x,p.y-target.y)>.1;n++){
   const q=routeStep(id,p,target);
   if(q.portalExit){
    assert.ok(field.portals?.length && onFloor(id,q.portalExit));
    assert.ok(!clearFloorLine(id,q,q.portalExit),'doors are not walkable line of sight');
    p=q.portalExit;continue;
   }
   const d=Math.hypot(q.x-p.x,q.y-p.y);
   assert.ok(d>1e-8,`${id}: route stuck`);
   const amount=Math.min(.5,d),to={x:p.x+(q.x-p.x)/d*amount,y:p.y+(q.y-p.y)/d*amount};
   assert.ok(clearFloorLine(id,p,to),`${id}: segment crosses blocked cells`);assert.ok(onFloor(id,to));p=to;travelled+=amount;
  }
  assert.ok(Math.hypot(p.x-target.x,p.y-target.y)<.11,id+' target reached');assert.ok(travelled>0);
 }
});
test('height projection and click inversion agree at all imported entry and zone anchors',()=>{
 for(const id of Object.keys(fields)){
  const scene=json(root(id)+'scene.json'),renderer=Object.create(Renderer.prototype);
  expandImportedArt(id,scene,new Float32Array());
  renderer.fieldArt={active:scene};
  for(const point of [runtimeImportedFields[id].entry,...runtimeImportedFields[id].zones]){
   const screen=renderer.surface(point.x,point.y),back=renderer.surfaceInverse(screen.x,screen.y);
   assert.ok(Math.hypot(back.x-point.x,back.y-point.y)<.03,`${id}: projection round trip`);
  }
 }
});
test('legacy save migration repairs imported-floor positions once without changing items or progression',()=>{
 const s=createGame();delete s.importedMapVersion;
 const hero=s.characters[0];hero.mapId='meadow';hero.x=83;hero.y=0;hero.home={x:83,y:0};hero.farmCenter={x:83,y:0};hero.destination={x:83,y:0};
 const inventory=structuredClone(s.inventory),milestones=structuredClone(s.milestones),seed=s.seed;
 const loaded=decodeSave(encodeSave(s)).state;
 assert.equal(loaded.importedMapVersion,1);assert.equal(loaded.seed,seed);assert.deepEqual(loaded.inventory,inventory);assert.deepEqual(loaded.milestones,milestones);
 for(const p of [loaded.characters[0],loaded.characters[0].home,loaded.characters[0].farmCenter,loaded.characters[0].destination])assert.ok(onFloor('meadow',p));
 assert.deepEqual(decodeSave(encodeSave(loaded)).state.characters,loaded.characters);
});
test('blocked imported ground refuses a move and all initial imported spawns are walkable',()=>{
 const s=createGame();command(s,{type:'deploy',ids:['c1'],mapId:'meadow'});
 const before={x:s.characters[0].x,y:s.characters[0].y};
 assert.ok(command(s,{type:'move',ids:['c1'],point:{x:83*NATIVE_WORLD_EXPANSION.meadow,y:0}}));assert.deepEqual({x:s.characters[0].x,y:s.characters[0].y},before);
 for(const id of Object.keys(fields))assert.ok(s.maps[id].monsters.every(m=>onFloor(id,m)));
});
test('imported fields preserve exact live/offline results with teams farming different maps',()=>{
 const a=createGame(42),b=createGame(42);
 for(const s of [a,b]){command(s,{type:'deploy',ids:['c1'],mapId:'meadow'});command(s,{type:'deploy',ids:['c2'],mapId:'forest'});}
 advance(a,20,{effects:false});settleOffline(b,20);
 assert.deepEqual(a.characters,b.characters);assert.deepEqual(a.inventory,b.inventory);const withoutLiveOnlyMvp = maps => Object.fromEntries(Object.entries(maps).map(([id, map]) =>
    [id, {...map, monsters:map.monsters.filter(m=>!m.isFieldMvp)}]));
  assert.ok(Object.values(a.maps).some(map=>map.monsters.some(m=>m.isFieldMvp)), 'the active world spawns field MVPs');
  assert.ok(!Object.values(b.maps).some(map=>map.monsters.some(m=>m.isFieldMvp)), 'offline catch-up does not spawn field MVPs');
  assert.deepEqual(withoutLiveOnlyMvp(a.maps), b.maps);
});

test('native scale migration keeps the same occupied cells and preserves progress exactly once',()=>{
 const id='labyrinth-outer',raw=fields[id],runtime=runtimeImportedFields[id],k=NATIVE_WORLD_EXPANSION[id];
 const game=createGame(1257),hero=game.characters[0];
 delete game.nativeWorldScaleVersion;
 const zone=raw.zones[0],enemy=game.maps[id].monsters[0];
 Object.assign(hero,raw.entry,{mapId:id,home:{...raw.entry},farmCenter:{...zone},destination:{...zone}});
 Object.assign(enemy,zone,{home:{...zone},spawnHome:{...zone}});
 const restored=decodeSave(encodeSave(game)).state;
 const spot=p=>({x:p.x,y:p.y});
 const sameCell=(p,q)=>Math.hypot(p.x-q.x*k,p.y-q.y*k)<1e-6;
 assert.equal(runtime.step,raw.step*k);
 assert.equal(runtime.walk,raw.walk,'the walkable grid must not be regenerated or stretched');
 for(const [p,q] of [[restored.characters[0],raw.entry],[restored.characters[0].farmCenter,zone],
  [restored.characters[0].destination,zone],[restored.maps[id].monsters[0].spawnHome,zone]]){
  assert.ok(sameCell(p,q));assert.ok(onFloor(id,p));
 }
 assert.deepEqual(spot(restored.characters[0]),runtime.entry);
 assert.deepEqual(restored.inventory,game.inventory);
 assert.deepEqual(restored.milestones,game.milestones);
 const roundTrip=decodeSave(encodeSave(restored)).state;
 assert.deepEqual(roundTrip.characters,restored.characters);
 assert.deepEqual(roundTrip.maps[id].monsters,restored.maps[id].monsters);
});

test('a field populated while loading a very old save already uses the new coordinates',()=>{
 const id='labyrinth-outer',current=createGame(4251);
 delete current.maps[id];
 const old=structuredClone(current);
 delete old.nativeWorldScaleVersion;
 const expected=decodeSave(encodeSave(current)).state.maps[id].monsters;
 const actual=decodeSave(encodeSave(old)).state.maps[id].monsters;
 assert.ok(actual.length>0);
 assert.deepEqual(actual,expected);
});

test('only world positions and scenery scale; the native tiles and texture coordinates remain intact',()=>{
 const ids=Object.keys(NATIVE_WORLD_EXPANSION);
 assert.ok(ids.length>=50,'the earlier regions must all be addressed');
 for(const id of ids){
  const k=NATIVE_WORLD_EXPANSION[id],before=fields[id],after=runtimeImportedFields[id];
  const art=json(root(id)+'scene.json'),old=structuredClone(art);
  const ground=new Float32Array([20,30,-3,.25,.75,.5,.4,.6]);
  const tail=ground.slice(3);
  expandImportedArt(id,art,ground);
  assert.equal(after.walk,before.walk,id);
  assert.equal(after.portals,before.portals,id);
  assert.equal(after.step,before.step*k,id);
  assert.equal(art.layout.relief.step,old.layout.relief.step*k,id);
  assert.deepEqual(art.layout.entry,after.entry,id);
  assert.deepEqual(art.layout.landmarks,after.zones,id);
  assert.deepEqual(ground.slice(3),tail,id);
  assert.ok(Math.abs(ground[0]-20*k)<.0001&&Math.abs(ground[1]-30*k)<.0001&&Math.abs(ground[2]+3*k)<.0001,id);
  for(const [i,o] of art.recipe.objects.entries()){
   const raw=old.recipe.objects[i];
   assert.deepEqual(o.sourceRect,raw.sourceRect,id);
   assert.equal(o.imageHeight,raw.imageHeight*k,id);
  }
 }
 for(const id of ['orc-village','meadow-west']){
  assert.equal(fields[id].worldScale,3.6);
  assert.equal(runtimeImportedFields[id],fields[id]);
 }
});

test('Prontera selectively thins hunt-side canopies without removing landmarks',async()=>{
 const {prunePronteraCanopy,pronteraVisualProfile,propVisualKey,pronteraFightSightlines}=await import('../src/prontera-visuals.js');
 assert.ok(pronteraFightSightlines('meadow-west'));
 assert.ok(!pronteraFightSightlines('forest'));
 for(const id of ['meadow','meadow-east','meadow-west','forest']){
  const scene=json(root(id)+'scene.json');
  expandImportedArt(id,scene,new Float32Array());
  const before=scene.recipe.objects;
  const kept=prunePronteraCanopy(id,scene.layout,before,NATIVE_WORLD_EXPANSION[id]);
  if(id==='meadow'||id==='meadow-east'){
   assert.ok(kept.length<before.length-10&&kept.length>before.length*.65,id);
   const remaining=new Set(kept),p=pronteraVisualProfile(id);
   for(const removed of before.filter(o=>!remaining.has(o))){
    const key=propVisualKey(removed);
    assert.ok(p.trees.has(key)||p.palms.has(key));
    assert.ok(!p.groveLandmarks?.[key]);
   }
  }else assert.equal(kept,before);
 }
});
