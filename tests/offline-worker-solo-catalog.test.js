import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Worker} from 'node:worker_threads';
import {buildOfflineWorkerCompat} from '../scripts/offline-worker-compat.mjs';
import {CARDS,monsterMaxHp} from '../src/data.js';
import {createGame,settleOffline,advance,stats} from '../src/sim.js';
import {installSoloMvpCards} from '../src/mvp-reward-catalog.js';

const boot=new URL('data:text/javascript,'+encodeURIComponent(`
  import {parentPort,workerData} from 'node:worker_threads';
  globalThis.self={postMessage:data=>parentPort.postMessage(data)};
  await import(workerData.entry);
  parentPort.on('message',data=>globalThis.self.onmessage({data}));
`));

async function runWorker(entry,payload){
  const worker=new Worker(boot,{workerData:{entry:String(entry)}});
  try{
    return await new Promise((resolve,reject)=>{
      worker.on('error',reject);
      worker.on('message',row=>{if(row.error||row.state)resolve(row);});
      worker.on('exit',code=>reject(new Error('Replay exited before its result ('+code+').')));
      worker.postMessage(payload);
    });
  }finally{await worker.terminate();}
}

test('negotiated MVP equipment replays in native and mirrored offline workers without minting cards',async()=>{
 const source=new URL('../src/',import.meta.url);
 const dir=await mkdtemp(join(tmpdir(),'rt-solo-cards-worker-'));
 try{
  await writeFile(join(dir,'package.json'),'{"type":"module"}');
  await buildOfflineWorkerCompat(source.pathname,dir);
  const routes=[new URL('offline-worker.js',source),pathToFileURL(join(dir,'offline-worker.js'))];
  const original=createGame(28),c=original.characters[0],map=original.maps.meadow,m=map.monsters[0];
  Object.assign(c,{mapId:map.id,x:m.x,y:m.y,home:{x:m.x,y:m.y},level:125,jobLevel:10,hp:950,sp:120,order:'farm',status:'farming'});
  c.gear.accessory1={uid:'synthetic-existing-ifrit',itemId:'clip',cards:['ifrit'],cardStars:[3],refine:0,affixes:[]};
  original.collection.cards.ifrit=true;
  const starting=structuredClone(original);
  installSoloMvpCards(CARDS);
  assert.equal(stats(c).futureMvp.ifrit,1.25,'the test has a functional and previously owned socketed card');
  for(const entry of routes){
   const unavailable=await runWorker(entry,{state:original,elapsed:20,mode:'offline',soloMvpCatalog:false});
   assert.ok(unavailable.error,'a cold worker did not install an unnegotiated card catalog');
   for(const mode of ['offline','active-tab']){
    const expected=structuredClone(starting);
    const report=mode==='offline'?settleOffline(expected,20):null;
    if(mode==='active-tab')advance(expected,20,{effects:false,activeTabCatchup:true});
    const adopted=await runWorker(entry,{state:original,elapsed:20,mode,soloMvpCatalog:true});
    assert.equal(adopted.error,undefined,adopted.error);
    assert.deepEqual(adopted.report,report);
    assert.deepEqual(adopted.state,expected);
    assert.equal(adopted.state.inventory.cards.ifrit,undefined,'ordinary replay did not mint a reserved card');
    assert.deepEqual(adopted.state.characters[0].gear.accessory1,starting.characters[0].gear.accessory1);
    assert.deepEqual(original,starting,'the source checkpoint remains untouched');
   }
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});
