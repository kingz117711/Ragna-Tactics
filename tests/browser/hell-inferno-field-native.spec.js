import {test,expect} from '@playwright/test';
import {createRenewalCombatReplay} from '../../src/skill-review-renewal-combat.js';

for(const width of [1440,390])test(`actual Hell Inferno cast retains base art and paints the native target underlay at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:840});
 await page.route('**/hell-field-proof',r=>r.fulfill({contentType:'text/html',body:'<canvas width="600" height="420"></canvas>'}));
 await page.goto('/hell-field-proof');
 const replay=createRenewalCombatReplay('wl_hell_inferno');
 const cast=replay.events.find(e=>e.renewalFxId==='wl_hell_inferno');
 expect(cast.kind).toBe('skill');
 await page.evaluate(async(e)=>{
   const {drawFieldRenewalFx,fieldRenewalFrame}=await import('/src/renewal-field-fx.js');
   const {nativeHellGroundReady}=await import('/src/hell-inferno-native-ground.js');
   const {loadRenewalBlenderFx}=await import('/src/renewal-blender-fx.js');
   const base=await loadRenewalBlenderFx(e.renewalFxId);
   const canvas=document.querySelector('canvas');
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   const draw=ctx.drawImage.bind(ctx);
   let observed=[];
   ctx.drawImage=function(image,...args){observed.push({width:image.naturalWidth,mode:ctx.globalCompositeOperation,alpha:ctx.globalAlpha,dest:args.slice(-4)});return draw(image,...args);};
   const project=o=>o.x===e.renewalTarget.x&&o.y===e.renewalTarget.y?{x:330,y:200}:{x:180,y:200};
   window.drawNativeField=age=>{
     observed=[];ctx.fillStyle='#262626';ctx.fillRect(0,0,600,420);
     const frame=fieldRenewalFrame(e,project,.64,age);
     const painted=drawFieldRenewalFx(ctx,frame,()=>Promise.resolve(base));
     return {painted,observed};
   };
   nativeHellGroundReady();
 },cast);
 await expect.poll(()=>page.evaluate(()=>window.drawNativeField(.64).observed.map(x=>x.width))).toEqual([900,768]);
 const got=await page.evaluate(()=>window.drawNativeField(.64));
 expect(got.observed[0]).toMatchObject({width:900,mode:'lighter',dest:[90,-50,120,100]});
 expect(got.observed[0].alpha).toBeCloseTo(.38,2);
 expect(got.observed[1].width).toBe(768);
 expect(await page.evaluate(()=>window.drawNativeField(1).observed)).toEqual([]);
});
