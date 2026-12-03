// Capture South Prontera at identical actor positions, camera and viewport across two revisions.
import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createGame,command} from '../src/sim.js';
import {encodeSave,SAVE_KEY} from '../src/persistence.js';

const before=process.argv[2];
if(!before) throw Error('Usage: node tools/capture-meadow-comparison.mjs <baseline checkout> [output folder]');
const output=path.resolve(process.argv[3]||'artifacts/meadow-comparison');
const after=process.cwd(), viewport={width:1440,height:1000}, zoom=0.78;
const staged=[
 {id:'gate',camera:{x:0,y:-35},actor:{x:-0.16,y:-32},mob:{x:0.8,y:-30.9}},
 {id:'orchard',camera:{x:11,y:54.7},actor:{x:10.08,y:53.92},mob:{x:11.1,y:53.9}},
];
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH,
 args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const captures=[];
try {
 await mkdir(output,{recursive:true});
 for (const [label,cwd,port] of [['base',path.resolve(before),5198],['pilot',after,5199]]) {
  const server=spawn(process.execPath,['scripts/serve.mjs'],{cwd,env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
  let context;
  try {
   await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Preview startup timed out: '+label)),15000);
    server.stdout.on('data',data=>{if(String(data).includes('Ragna Tactics')){clearTimeout(timer);resolve();}});
    server.once('error',e=>{clearTimeout(timer);reject(e);});
    server.once('exit',code=>{clearTimeout(timer);reject(Error('Preview exited '+code));});
   });
   const state=createGame(20261231);
   command(state,{type:'deploy',ids:['c1','c2'],mapId:'meadow'});
   // Use the exact same staged sprite state on both revisions; this is a
   // visibility/proportion fixture, not a claim that combat occurs at these coordinates.
   context=await browser.newContext({viewport,deviceScaleFactor:1});
   await context.addInitScript(({key,save})=>localStorage.setItem(key,save),{key:SAVE_KEY,save:encodeSave(state)});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`http://127.0.0.1:${port}/?skip-login=1`);
   await page.locator('#loading').waitFor({state:'hidden'});
   await page.waitForFunction(()=>window.__ragnaDebug?.renderer.fieldArt.active?.id==='meadow');
   await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
   for (const pos of staged) {
    const metrics=await page.evaluate(async ({state,pos,zoom})=>{
     const s=structuredClone(state), r=window.__ragnaDebug.renderer;
     const hero=s.characters[0];
     Object.assign(hero,pos.actor,{status:'fighting'});
     s.characters=[hero];
     const mob=s.maps.meadow.monsters.find(m=>m.kind==='poring');
     if(!mob) throw Error('Missing Poring fixture');
     Object.assign(mob,pos.mob);
     s.maps.meadow.monsters=[mob];
     const p=r.surface(pos.camera.x,pos.camera.y);
     r.camera={x:p.x,y:p.y,zoom};
     for(let i=0;i<5;i++){
      r.capturePositions(s);
      r.draw(s,new Set([hero.id]),null,0,null,0);
      await new Promise(resolve=>setTimeout(resolve,200));
     }
     return {map:r.fieldArt.active.id,zoom:r.camera.zoom,instances:r.fieldArt.active.sourceModelInstances,
       glError:r.terrainSurface.imported.gl.getError()};
    },{state,pos,zoom});
    if(metrics.glError||errors.length)throw Error(JSON.stringify({pos:pos.id,metrics,errors}));
    const file=`${pos.id}-${label}.png`;
    await page.locator('#battlefield').screenshot({path:path.join(output,file)});
    captures.push({label,site:pos.id,file,...metrics});
   }
  } finally { await context?.close(); server.kill(); }
 }
 await writeFile(path.join(output,'capture.json'),JSON.stringify({viewport,zoom,staged,captures},null,2)+'\n');
 console.log(JSON.stringify(captures));
} finally {await browser.close();}
