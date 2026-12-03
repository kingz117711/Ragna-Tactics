// task-01 evidence capture: real browser gameplay on the adapted Prontera fields.
// Mirrors tools/capture-imported-pilot.mjs. Set PLAYWRIGHT_CHROMIUM_PATH (plus
// LD_LIBRARY_PATH when using the @sparticuz/chromium bundle) to run headless.
import {chromium} from '@playwright/test';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {createGame,command,advance} from '../src/sim.js';
import {encodeSave,SAVE_KEY} from '../src/persistence.js';
import {ATLAS_REGIONS} from '../src/atlas.js';
const port=Number(process.env.CAPTURE_PORT||5198),base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
await new Promise((resolve,reject)=>{server.stdout.on('data',data=>{if(String(data).includes('Ragna Tactics'))resolve();});server.once('error',reject);server.once('exit',code=>{if(code)reject(Error('Preview exited '+code));});});
let browser;
try{
 const options={executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH};
 if(process.env.CHROMIUM_ARGS)options.args=JSON.parse(process.env.CHROMIUM_ARGS);
 browser=await chromium.launch(options);
 await mkdir('artifacts/prontera-fields',{recursive:true});
 const results=[];
 for(const [id,extra] of [['meadow',['fit','combat','anchor']],['meadow-east',['fit','combat','anchor','phone']],['meadow-west',['fit','combat','anchor']]]){
  const state=createGame();command(state,{type:'deploy',ids:['c1','c2'],mapId:id});
  advance(state,12,{effects:false}); // deterministic early-combat seed for the frames
  // focus the close-up on whoever is actually fighting: the engaged hero, or the
  // nearest monster to the party if the sim has not clashed yet
  const hero=state.characters[0];
  const mob=state.maps[id].monsters.map(m=>({m,d:Math.hypot(m.x-hero.x,m.y-hero.y)})).sort((a,b)=>a.d-b.d)[0].m;
  const focus={x:(hero.x+mob.x)/2,y:(hero.y+mob.y)/2,hero:{x:hero.x,y:hero.y},
    distance:Math.round(Math.hypot(hero.x-mob.x,hero.y-mob.y)*100)/100};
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
  await page.waitForFunction(id=>window.__ragnaDebug.renderer.fieldArt.active?.id===id,id,{timeout:30000});
  if(extra.includes('fit')){
   await page.locator('#fit-camera').click();await page.waitForTimeout(350);
   await page.screenshot({path:`artifacts/prontera-fields/${id}-fit.png`});
  }
  if(extra.includes('combat')){
   // gameplay zoom, centred on the engagement: hero, mob and the nearest scenery in
   // one frame is the proportion + clear-visibility proof
   await page.evaluate(point=>{
    const r=window.__ragnaDebug.renderer;
    const p=r.surface(point.x,point.y);
    r.camera={x:p.x,y:p.y,zoom:0.78};
   },focus);
   await page.waitForTimeout(700);
   await page.screenshot({path:`artifacts/prontera-fields/${id}-combat.png`});
  }
  if(extra.includes('anchor')){
   // fixed gameplay zoom centred on the first hunting pocket: actor, mob and the
   // nearest tall scenery in one frame — the scale/visibility review shot.
   const info=await page.evaluate(id=>{
    const r=window.__ragnaDebug.renderer,scene=r.fieldArt.active;
    const zone=scene.layout.hunts?.[0]||scene.layout.landmarks[0];
    const point=r.surface(zone.x,zone.y);
    r.camera={x:point.x,y:point.y,zoom:0.72};
    return {label:zone.label};
   },id);
   await page.waitForTimeout(350);
   await page.screenshot({path:`artifacts/prontera-fields/${id}-pocket-${info.label.replace(/[^a-z0-9]+/gi,'-').toLowerCase()}.png`});
   await page.locator('#fit-camera').click();
  }
  if(extra.includes('phone')){
   await page.setViewportSize({width:390,height:844});await page.keyboard.press('f');await page.waitForTimeout(350);
   await page.screenshot({path:'artifacts/prontera-fields/meadow-east-phone.png'});
  }
  const probe=await page.evaluate(focus=>{
   const r=window.__ragnaDebug.renderer,s=r.fieldArt.active,g=r.terrainSurface?.imported;
   const roster=[...document.querySelectorAll('#roster [data-character]')].map(n=>n.textContent.replace(/\s+/g,' ').trim());
   const log=[...document.querySelectorAll('#journal > *')].slice(-4).map(n=>n.textContent.replace(/\s+/g,' ').trim());
   return {map:s.id,source:s.source,instances:s.sourceModelInstances,terrainVertices:s.groundVertices,
    glError:g?g.gl.getError():'no-gl',zoom:r.camera.zoom,focus,roster,log,
    minimapHasOverview:Boolean(s.overview),navTarget:null};
  },focus);
  results.push({...probe,errors});
  await context.close();
 }
 await writeFile('artifacts/prontera-fields/review.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
 if(results.some(r=>r.errors.length||r.glError&&r.glError!==0))throw Error('Prontera field capture rendering errors');
}finally{await browser?.close();server.kill();}
