import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildOfflineWorkerCompat,offlineWorkerCompatFiles} from '../scripts/offline-worker-compat.mjs';
import {createGame,command,settleOffline,setJobCatchUpAdmission} from '../src/sim.js';
import {jobNeed} from '../src/data.js';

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
  const {settleOffline:compat,setJobCatchUpAdmission:setCompat}=await import(pathToFileURL(join(dir,'sim.js')));
  const original=createGame(63);
  assert.equal(command(original,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  const worker=structuredClone(original),native=structuredClone(original);
  assert.deepEqual(compat(worker,180),settleOffline(native,180));
  assert.deepEqual(worker,native);
  // The worker mirror must use the same admission as the main thread, so an
  // away session does not accidentally put catch-up XP in the current job.
  setJobCatchUpAdmission(true);setCompat(true);
  try{
   const sample=createGame(63),c=sample.characters[0];c.level=99;c.jobLevel=10;
   assert.equal(command(sample,{type:'promote',ids:[c.id],job:'gunslinger'}),null);
   c.jobLevel=40;assert.equal(command(sample,{type:'promote',ids:[c.id],job:'rebellion'}),null);
   assert.equal(command(sample,{type:'job-catch-up-select',ids:[c.id],stage:'gunslinger'}),null);
   c.level=1;c.attributes={str:99,agi:99,dex:99};c.jobCatchUp.stages.gunslinger.exp=jobNeed(40,'gunslinger')-1;
   assert.equal(command(sample,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
   const a=structuredClone(sample),b=structuredClone(sample);
   assert.deepEqual(compat(a,180),settleOffline(b,180));assert.deepEqual(a,b);
   assert.ok(a.characters[0].jobCatchUp.stages.gunslinger.level>40,'offline fight earns catch-up XP');
  }finally{setJobCatchUpAdmission(false);setCompat(false);}
 }finally{await rm(dir,{recursive:true,force:true});}
});
