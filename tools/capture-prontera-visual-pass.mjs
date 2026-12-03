// Real Chromium rendering: the same merged game, state and camera with/without the three presentation profiles.
import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createGame,command} from '../src/sim.js';
import {encodeSave,SAVE_KEY} from '../src/persistence.js';

const out=path.resolve(process.argv[2]||'artifacts/prontera-visual-pass');
const port=5207, viewport={width:1440,height:1000}, zoom=.78;
const fixtures=[
 {id:'meadow',name:'orchard',actor:{x:10.08,y:53.92},mob:{x:11.1,y:53.9}},
 {id:'meadow-east',name:'izlude',actor:{x:-13.76,y:26.4},mob:{x:-12.7,y:26.55}},
 {id:'meadow-west',name:'cloverfield',actor:{x:6,y:56},mob:{x:7,y:56.2}},
];
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH,
 args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const server=spawn(process.execPath,['scripts/serve.mjs'],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
try{
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Preview server did not start')),15000);
  server.stdout.on('data',d=>{if(String(d).includes('Ragna Tactics')){clearTimeout(timer);resolve();}});
  server.once('error',e=>{clearTimeout(timer);reject(e);});
  server.once('exit',c=>{clearTimeout(timer);reject(Error('Preview exited '+c));});
 });
 await mkdir(out,{recursive:true});
 const results=[];
 for(const enabled of [false,true]){
  const context=await browser.newContext({viewport,deviceScaleFactor:1});
  try{
   if(!enabled)await context.route('**/src/prontera-visuals.js',r=>r.fulfill({contentType:'text/javascript',body:
    'export function pronteraVisualProfile(){return null} export function pronteraPropVisual(){return null} export function foregroundOpacity(){return 1} export function propVisualKey(){return ""}'}));
   const initial=createGame(20261231);
   command(initial,{type:'deploy',ids:['c1','c2'],mapId:'meadow'});
   await context.addInitScript(({key,save})=>localStorage.setItem(key,save),{key:SAVE_KEY,save:encodeSave(initial)});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`http://127.0.0.1:${port}/?skip-login=1`);
   await page.locator('#loading').waitFor({state:'hidden'});
   await page.waitForFunction(()=>window.__ragnaDebug?.renderer.fieldArt.active?.id==='meadow');
   await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
   for(const fixture of fixtures){
    const state=createGame(20261231);
    assert.equal(command(state,{type:'deploy',ids:['c1','c2'],mapId:fixture.id}),null);
    const render=async (moveAway=false)=>page.evaluate(async ({fixture,zoom,state,moveAway})=>{
     const r=window.__ragnaDebug.renderer;
     r.mapId=fixture.id;
     await r.fieldArt.select(fixture.id);
     if(r.fieldArt.active?.id!==fixture.id)throw Error('Field art did not load');
     const hero=state.characters[0];Object.assign(hero,moveAway?{x:-0.16,y:-32}:fixture.actor,{status:'fighting'});
     state.characters=[hero];
     const map=state.maps[fixture.id],mob=map.monsters[0];
     if(!mob)throw Error('Missing staged monster');
     Object.assign(mob,fixture.mob);map.monsters=[mob];
     const p=r.surface(fixture.actor.x,fixture.actor.y);
     const {pronteraVisualProfile,pronteraPropVisual}=await import('/src/prontera-visuals.js');
     const profile=pronteraVisualProfile(fixture.id);
     const hidden=r.fieldArt.active.recipe.objects.filter(prop=>pronteraPropVisual(profile,prop)?.hide).length;
     r.camera={x:p.x,y:p.y,zoom};r.previousFrame=null;r.followId=null;
     let fading=0;
     const drawImage=r.ctx.drawImage;
     r.ctx.drawImage=function(...args){if(this.globalAlpha>.22&&this.globalAlpha<.24)fading++;return drawImage.apply(this,args);};
     try{
      for(let i=0;i<5;i++){
       fading=0;r.draw(state,new Set([hero.id]),null,0,null,0);
       if(i<4)await new Promise(resolve=>setTimeout(resolve,220));
      }
     }finally{r.ctx.drawImage=drawImage;}
     return {map:fixture.id,zoom:r.camera.zoom,fadedProps:fading,hidden,
       visibleProps:r.fieldArt.active.details.foreground.length,glError:r.terrainSurface.imported?.gl.getError()??0};
    },{fixture,zoom,state,moveAway});
    const metrics=await render();
    assert.equal(metrics.glError,0);assert.deepEqual(errors,[]);
    const file=`${fixture.name}-${enabled?'after':'before'}.png`;
    await page.locator('#battlefield').screenshot({path:path.join(out,file)});
    results.push({...metrics,file,enabled});
    if(enabled && fixture.id==='meadow'){
     const clear=await render(true);
     assert.equal(clear.fadedProps,0,'foreground must return to full opacity when the player clears it');
     await page.locator('#battlefield').screenshot({path:path.join(out,'orchard-wall-restored.png')});
    }
   }
  }finally{await context.close();}
 }
 const before=results.find(r=>r.map==='meadow'&&!r.enabled),after=results.find(r=>r.map==='meadow'&&r.enabled);
 assert.equal(before.fadedProps,0);assert.ok(after.fadedProps>0,'Fabre Orchard must exercise foreground fade in the game renderer');
 for(const {id} of fixtures){
  const old=results.find(r=>r.map===id&&!r.enabled),next=results.find(r=>r.map===id&&r.enabled);
  assert.equal(old.hidden,0);
  assert.ok(next.hidden>0,`expected plan to thin trees in ${id}`);
 }
 await writeFile(path.join(out,'capture.json'),JSON.stringify({viewport,fixtures,results},null,2)+'\n');
 console.log(JSON.stringify(results));
}finally{await browser.close();server.kill();}
