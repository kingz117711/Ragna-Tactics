import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import fields from '../src/imported-map-data.json' with {type:'json'};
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
  assert.equal(MAPS[id].roCode,field.source);assert.equal(scene.source,field.source);
  assert.equal(statSync(root(id)+'ground.bin').size,scene.groundVertices*32);
  assert.equal(scene.recipe.objects.length,scene.sourceModelInstances);
  assert.ok(proof.verifiedSourceFiles.length>=10);assert.ok(scene.sheets.length>0);
  assert.ok(onFloor(id,MAPS[id].deploy));assert.ok(MAPS[id].zones.every(p=>onFloor(id,p)));
 }
});
test('native-resolution routes stay on the source floor and connect entrance to hunting pockets',()=>{
 for(const [id,field]of Object.entries(fields))for(const target of field.zones){
  let p={...field.entry};let travelled=0;
  for(let n=0;n<1500&&Math.hypot(p.x-target.x,p.y-target.y)>.1;n++){
   const q=routeStep(id,p,target),d=Math.hypot(q.x-p.x,q.y-p.y);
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
  renderer.fieldArt={active:scene};
  for(const point of [fields[id].entry,...fields[id].zones]){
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
 assert.ok(command(s,{type:'move',ids:['c1'],point:{x:83,y:0}}));assert.deepEqual({x:s.characters[0].x,y:s.characters[0].y},before);
 for(const id of Object.keys(fields))assert.ok(s.maps[id].monsters.every(m=>onFloor(id,m)));
});
test('imported fields preserve exact live/offline results with teams farming different maps',()=>{
 const a=createGame(42),b=createGame(42);
 for(const s of [a,b]){command(s,{type:'deploy',ids:['c1'],mapId:'meadow'});command(s,{type:'deploy',ids:['c2'],mapId:'forest'});}
 advance(a,20,{effects:false});settleOffline(b,20);
 assert.deepEqual(a.characters,b.characters);assert.deepEqual(a.inventory,b.inventory);
 // Field MVP encounters are parked while offline by design, so the parity check
 // excludes their instances and any telegraph they own. Everything else on every
 // imported field must still match exactly.
 const strip=state=>Object.fromEntries(Object.entries(state.maps).map(([id,f])=>{
   const mvp=f.monsters.some(m=>m.isFieldMvp);
   return [id,{...f,telegraph:mvp?null:f.telegraph,monsters:f.monsters.filter(m=>!m.isFieldMvp)}];
 }));
 assert.deepEqual(strip(a),strip(b));
});
