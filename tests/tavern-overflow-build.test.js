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
 assert.ok(artwork(output)===artwork(source),'only renderer code changed');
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

test('Hall and Classic share a guarded build with valid camera and pose hooks',async()=>{
 const {prepareTavern}=await import('../scripts/tavern-overflow.mjs');
 const source=await readFile(room,'utf8');
 const output=prepareTavern(source);
 assert.doesNotThrow(()=>new Script(output));
 assert.match(output,/hall\?\.frame\(camera,w,h,zoom\)/);
 assert.throws(()=>prepareTavern(source.replace('const gap=.26;', 'const gap=.25;')),/Unexpected Tavern marker/);
});
