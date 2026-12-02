import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {createGame,command} from '../src/sim.js';
import {encodeSave,SAVE_KEY} from '../src/persistence.js';
import {ATLAS_REGIONS} from '../src/atlas.js';
const port=Number(process.env.CAPTURE_PORT||5197),base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
await new Promise((resolve,reject)=>{server.stdout.on('data',data=>{if(String(data).includes('Ragna Tactics'))resolve();});server.once('error',reject);server.once('exit',code=>{if(code)reject(Error('Preview exited '+code));});});
let browser;
try{
 const options={executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH};
 if(process.env.CHROMIUM_ARGS)options.args=JSON.parse(process.env.CHROMIUM_ARGS);
 browser=await chromium.launch(options);
 await mkdir('artifacts/imported-maps',{recursive:true});
 const results=[];
 for(const id of ['meadow','forest','prontera-culvert']){
  const state=createGame();command(state,{type:'deploy',ids:['c1','c2'],mapId:id});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  await context.addInitScript(({key,save})=>localStorage.setItem(key,save),{key:SAVE_KEY,save:encodeSave(state)});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base);await page.locator('#loading').waitFor({state:'hidden'});
  if(id!=='meadow'){
   const region=ATLAS_REGIONS.find(r=>r.destinations.some(m=>m.id===id));
   await page.locator(`[data-map-region="${region.id}"]`).click();
   const destination=page.locator(`#map-destinations [data-map="${id}"]`);
   const group=destination.locator('xpath=ancestor::details');
   if(await group.count()&&await group.getAttribute('open')===null)await group.locator('summary').click();
   await destination.click();
  }
  await page.waitForFunction(id=>window.__ragnaDebug.renderer.fieldArt.active?.id===id&&window.__ragnaDebug.renderer.terrainSurface.imported.active?.id===id,id);
  await page.locator('#fit-camera').click();await page.waitForTimeout(250);
  await page.screenshot({path:`artifacts/imported-maps/${id}-fit.png`});
  for(let i=0;i<4;i++)await page.locator('#zoom-in').click();
  await page.waitForTimeout(250);await page.screenshot({path:`artifacts/imported-maps/${id}-combat.png`});
  const probe=await page.evaluate(()=>{
   const r=window.__ragnaDebug.renderer,s=r.fieldArt.active,g=r.terrainSurface.imported;
   return {map:s.id,source:s.source,instances:s.sourceModelInstances,terrainVertices:s.groundVertices,glError:g.gl.getError(),zoom:r.camera.zoom};
  });
  results.push({...probe,errors});
  if(id==='meadow'){
   await page.setViewportSize({width:390,height:844});await page.keyboard.press('f');await page.waitForTimeout(250);await page.screenshot({path:'artifacts/imported-maps/meadow-phone.png'});
  }
  await context.close();
 }
 await writeFile('artifacts/imported-maps/review.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
 if(results.some(r=>r.errors.length||r.glError))throw Error('Imported pilot rendering errors');
}finally{await browser?.close();server.kill();}
