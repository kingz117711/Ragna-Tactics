import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
import {TAVERN_ROOM_ASSET,rewriteTavernRoom} from '../scripts/tavern-overflow.mjs';

const room=new URL('../public/'+TAVERN_ROOM_ASSET,import.meta.url);

test('rewrites the Tavern world stamp and leaves the embedded artwork alone',async()=>{
 const source=await readFile(room,'utf8');
 const output=rewriteTavernRoom(source);
 assert.doesNotThrow(()=>new Script(output));
 const artwork=script=>{
   const boundary=script.indexOf('function drawUnit(');
   assert.ok(boundary>0,'embedded artwork precedes the drawUnit renderer');
   return script.slice(0,boundary);
 };
 assert.ok(artwork(output).startsWith(artwork(source).split('const gap=.26;')[0]),'the overflow-only pass does not replace art');
 assert.match(output,/bodySize=\[tw,th\];origin=hair\.origin\?\?origin/);
 assert.match(output,/depthPivot=anchor\[1\]\*scale\+padY/);
 assert.match(output,/y:bodyY\+Math\.round\(bodyRasterH\*\.29\)/);
 assert.throws(()=>rewriteTavernRoom(output),/expected exactly one renderer marker/);
});

test('rejects duplicate or missing room code instead of patching ambiguously',async()=>{
 const source=await readFile(room,'utf8');
 const marker=' let frame,img;\n';
 assert.ok(source.includes(marker));
 assert.throws(()=>rewriteTavernRoom(source.replace(marker,marker+marker)),/exactly one renderer marker for drawUnit state/);
 assert.throws(()=>rewriteTavernRoom(source.replace(marker,'')),/exactly one renderer marker for drawUnit state/);
});

test('Hearth Hall build keeps native poses and removes the Classic mesh and guest collisions',async()=>{
 const {prepareTavern}=await import('../scripts/tavern-overflow.mjs');
 const source=await readFile(room,'utf8');
 const output=prepareTavern(source);
 assert.doesNotThrow(()=>new Script(output));
 assert.match(output,/hall\?\.frame\(camera,w,h,zoom\)/);
 assert.doesNotMatch(output,/clearOfGuests/);
 assert.match(output,/const canStep=point=>lineClear\(player,point\)/);
 const assets=JSON.parse(output.match(/^const ASSETS=(.+);$/m)[1]);
 assert.equal(assets.meshes,undefined);
 assert.ok(assets.actor && assets.sprite);
 assert.ok(source.length-output.length>2_000_000);
 assert.throws(()=>prepareTavern(source.replace('const gap=.26;', 'const gap=.25;')),/Unexpected Tavern marker/);
});

test('Every Hall seat has a walkable approach from the entrance and a return path',async()=>{
 const {prepareTavern}=await import('../scripts/tavern-overflow.mjs');
 const source=prepareTavern(await readFile(room,'utf8'));
 const model=await readFile(new URL('hearth-model.js',room),'utf8');
 // Run the served navigation functions with the same room layout. The floor
 // shadow bitmap does not affect collision, so no browser or WebGL is needed.
 const brush={save(){},restore(){},translate(){},scale(){},fillRect(){},
  createRadialGradient(){return {addColorStop(){}};}};
 const context={document:{createElement:()=>({getContext:()=>brush,toDataURL:()=>''})}};
 const start=source.indexOf('const entrance='),end=source.indexOf('const demoNames=');
 assert.ok(start>0&&end>start);
 const nav=new Script(model+'\nglobalThis.hearthHall=buildHearthHall();\n'+source.slice(start,end)+
  '\n;({entrance,seats,canWalk,walkRoute,seatApproach,lineClear,distance})').runInNewContext(context);
 assert.equal(nav.seats.length,25);
 assert.equal(new Set(nav.seats.map(s=>s.id)).size,25);
 assert.ok(nav.canWalk(nav.entrance));
 for(const seat of nav.seats){
   const point=nav.seatApproach(seat);
   assert.ok(point&&nav.distance(point,[seat.x,seat.z])<1.65,seat.id);
   for(const [from,to] of [[nav.entrance,point],[point,nav.entrance]]){
     const path=[from,...nav.walkRoute(from,to,.025)];
     assert.ok(nav.distance(path.at(-1),to)<.03,seat.id);
     assert.ok(path.every((p,i)=>!i||nav.lineClear(path[i-1],p)),seat.id);
   }
 }
});
