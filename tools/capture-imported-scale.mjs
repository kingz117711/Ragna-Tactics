import {chromium} from '@playwright/test';
import {spawn,execFileSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {createGame,command} from '../src/sim.js';
import {encodeSave,SAVE_KEY} from '../src/persistence.js';
import {ATLAS_REGIONS} from '../src/atlas.js';

// Compare the merged pilot and the current renderer at identical zoom, logical
// positions and sprite scale. Baseline overrides are confined to test contexts.
const baseline=process.env.SCALE_BASELINE||'19d27b8';
const originals=new Map(['renderer.js','world-art.js','imported-terrain.js'].map(name=>
 [name,execFileSync('git',['show',`${baseline}:src/${name}`],{encoding:'utf8'})]));
const port=Number(process.env.CAPTURE_PORT||5197),base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
await new Promise((resolve,reject)=>{server.stdout.on('data',data=>{if(String(data).includes('Ragna Tactics'))resolve();});server.once('error',reject);server.once('exit',code=>{if(code)reject(Error('Preview exited '+code));});});
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH});
 await mkdir('artifacts/imported-scale',{recursive:true});const results=[];
 for(const id of ['meadow','forest','prontera-culvert'])for(const phase of ['before','after']){
  const state=createGame();command(state,{type:'deploy',ids:['c1','c2'],mapId:id});
  for(const c of state.characters){c.autoBattle.enabled=false;c.tactics.autoSkill=false;}
  command(state,{type:'hold',ids:['c1','c2']});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  await context.addInitScript(({key,save})=>localStorage.setItem(key,save),{key:SAVE_KEY,save:encodeSave(state)});
  if(phase==='before')await context.route('**/src/*.js',route=>{
   const old=originals.get(new URL(route.request().url()).pathname.split('/').at(-1));
   return old?route.fulfill({status:200,contentType:'text/javascript',body:old}):route.continue();
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base);await page.locator('#loading').waitFor({state:'hidden'});
  if(id!=='meadow'){
   const region=ATLAS_REGIONS.find(r=>r.destinations.some(m=>m.id===id));
   await page.locator(`[data-map-region="${region.id}"]`).click();
   const destination=page.locator(`#map-destinations [data-map="${id}"]`),group=destination.locator('xpath=ancestor::details');
   if(await group.count()&&await group.getAttribute('open')===null)await group.locator('summary').click();
   await destination.click();
  }
  await page.waitForFunction(id=>window.__ragnaDebug.renderer.terrainSurface.imported.active?.id===id,id);
  await page.evaluate(()=>{
   const r=window.__ragnaDebug.renderer;r.camera.zoom=.72;r.centerOn(r.fieldArt.active.layout.entry);
  });
  await page.locator('#zoom-in').click();await page.locator('#zoom-out').click();
  await page.waitForTimeout(250);
  await page.screenshot({path:`artifacts/imported-scale/${id}-${phase}.png`});
  results.push(await page.evaluate(({id,phase,errors})=>{
   const r=window.__ragnaDebug.renderer,g=r.terrainSurface.imported,s=r.fieldArt.active;
   const p=s.layout.entry,at=r.screen(p),back=r.world(at.x,at.y);
   return {id,phase,zoom:r.camera.zoom,environment:r.environmentScale??1,pickError:Math.hypot(p.x-back.x,p.y-back.y),glError:g.gl.getError(),errors};
  },{id,phase,errors}));
  if(phase==='after'&&id==='meadow'){
   await page.setViewportSize({width:390,height:844});await page.keyboard.press('f');await page.waitForTimeout(250);
   await page.screenshot({path:'artifacts/imported-scale/meadow-phone.png'});
  }
  await context.close();
 }
 await writeFile('artifacts/imported-scale/review.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
 if(results.some(r=>r.errors.length||r.glError||r.pickError>.03))throw Error('Scale capture failed');
}finally{await browser?.close();server.kill();}
