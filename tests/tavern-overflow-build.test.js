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
 const artwork=script=>script.slice(0,script.indexOf('function drawUnit(unit)'));
 assert.equal(artwork(output),artwork(source));
 assert.match(output,/bodySize=\[tw,th\];origin=hair\.origin/);
 assert.match(output,/depthPivot=anchor\[1\]\*scale\+padY/);
 assert.match(output,/y:bodyY\+Math\.round\(bodyRasterH\*\.29\)/);
 assert.throws(()=>rewriteTavernRoom(output),/expected exactly one renderer marker/);
});

test('rejects duplicate or missing room code instead of patching ambiguously',async()=>{
 const source=await readFile(room,'utf8');
 const marker=' let frame=poseFrame(mode,face,unit.elapsed??0), img=actors;\n';
 assert.ok(source.includes(marker));
 assert.throws(()=>rewriteTavernRoom(source.replace(marker,marker+marker)),/exactly one renderer marker for drawUnit state/);
 assert.throws(()=>rewriteTavernRoom(source.replace(marker,'')),/exactly one renderer marker for drawUnit state/);
});
