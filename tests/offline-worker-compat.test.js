import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildOfflineWorkerCompat,offlineWorkerCompatFiles} from '../scripts/offline-worker-compat.mjs';
import {createGame,command,settleOffline} from '../src/sim.js';

test('the compatibility worker packages the same data without native JSON module imports',async()=>{
 const files=await offlineWorkerCompatFiles(resolve('src'));
 assert.ok(files.has('offline-worker.js'));
 assert.ok(files.has('preview/prontera/matches.js'));
 assert.match(files.get('data.js'),/from '\.\/gear-catalog\.json\.js'/);
 assert.doesNotMatch(files.get('data.js'),/\.json' with\s*\{/);
 const dir=await mkdtemp(join(tmpdir(),'rt-farm-worker-test-'));
 try{
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  await buildOfflineWorkerCompat(resolve('src'),dir);
  const {default:data}=await import(pathToFileURL(join(dir,'gear-catalog.json.js')));
  assert.deepEqual(data,JSON.parse(await readFile('src/gear-catalog.json','utf8')));
  const {settleOffline:compat}=await import(pathToFileURL(join(dir,'sim.js')));
  const original=createGame(63);
  assert.equal(command(original,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  const worker=structuredClone(original),native=structuredClone(original);
  assert.deepEqual(compat(worker,180),settleOffline(native,180));
  assert.deepEqual(worker,native);
 }finally{await rm(dir,{recursive:true,force:true});}
});
