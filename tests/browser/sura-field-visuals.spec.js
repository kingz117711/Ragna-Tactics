import {writeFileSync} from 'node:fs';
import {test,expect} from '@playwright/test';
import {createGame,command,stats} from '../../src/sim.js';
import {decodeSave,encodeSave,SAVE_KEY} from '../../src/persistence.js';
for(const [width,sex] of [[1440,'m'],[390,'f']])test('Field spheres persist and Asura plays real fist, leap and ground contact at '+width,async({page})=>{
 test.setTimeout(45000);
 const s=createGame(14),c=s.characters[0],mapId='meadow';
 Object.assign(c,{job:'sura',sex,level:145,jobLevel:50,skills:{asura_strike:5},activeSkills:['asura_strike'],activeSkill:'asura_strike',autoBuffEnabled:false});
 expect(command(s,{type:'deploy',mapId,ids:[c.id]})).toBeNull();
 Object.assign(c,{x:-81,y:-36,home:{x:-81,y:-36},sp:stats(c).sp,hp:stats(c).hp,order:'hold',attackTimer:60,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
 const mob=s.maps[mapId].monsters.find(m=>m.kind==='poring'&&m.hp>0);
 Object.assign(mob,{x:-79.55,y:-36,home:{x:-79.55,y:-36},timer:60,statuses:{stun:{remaining:20,potency:0,sourceId:c.id}}});
 for(const other of s.maps[mapId].monsters)if(other!==mob){other.hp=0;other.respawn=60;}
 expect(command(s,{type:'manual-hotbar-slot',slot:0,skillId:'asura_strike',ids:[c.id]})).toBeNull();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width,height:900});
 await page.route('https://**',r=>r.abort());
 await page.route('**/api/**',r=>r.abort());
 const raw=encodeSave(s,Date.now());
 expect(decodeSave(raw)?.state?.characters?.[0]?.job).toBe('sura');
 await page.addInitScript(({raw,key})=>{localStorage.setItem(key,raw);},{raw,key:SAVE_KEY});
 await page.goto('/?skip-login=1&hud-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.evaluate(async(capture)=>{
   const {SuraFieldVisuals}=await import('/src/sura-field-visuals.js');
   const {Sprites}=await import('/src/sprites.js');
   const {command}=await import('/src/sim.js');
   window.suraQA={orbits:[],paint:[],impact:[],cast:null};
   const orbit=SuraFieldVisuals.prototype.drawOrbit;
   SuraFieldVisuals.prototype.drawOrbit=function(ctx,points,front,lift){
    const drawn=orbit.call(this,ctx,points,front,lift);
    if(drawn&&front&&window.suraQA.orbits.length<500)window.suraQA.orbits.push({count:points.length,lift});
    return drawn;
   };
   const strike=Sprites.prototype.hero;
   Sprites.prototype.hero=function(...args){
    const f=strike.apply(this,args),pose=args[8];
    if(f&&pose)window.suraQA.paint.push([pose.fistFrame,pose.lift]);
    return f;
   };
   const ground=SuraFieldVisuals.prototype.drawImpact;
   SuraFieldVisuals.prototype.drawImpact=function(...args){
    const ok=ground.apply(this,args);
    if(ok){
      window.suraQA.impact.push(args[2]);
      if(capture&&!window.suraQA.capture)window.suraQA.capture=args[0].canvas.toDataURL('image/png');
    }
    return ok;
   };
   window.suraQA.fire=()=>{
    const state=window.__ragnaDebug.renderer.previousFrame.state;
    const actor=state.characters[0], foe=state.maps.meadow.monsters.find(v=>v.kind==='poring'&&v.hp>0);
    window.suraQA.cast=command(state,{type:'manual-skill',skillId:'asura_strike',targetId:foe.id,ids:[actor.id],mapId:'meadow'});
    return window.suraQA.cast;
   };
 },Boolean(process.env.SURAVISUAL_EVIDENCE));
 await expect.poll(()=>page.evaluate(()=>window.suraQA.orbits.some(x=>x.count===5&&x.lift===0))).toBe(true);
 if(process.env.SURAVISUAL_EVIDENCE)await page.screenshot({path:process.env.SURAVISUAL_EVIDENCE+'/idle-'+width+'.png'});
 expect(await page.evaluate(()=>window.suraQA.fire())).toBeNull();
 await expect.poll(()=>page.evaluate(()=>window.suraQA.paint.some(([phase,lift])=>phase<=2&&lift>8))).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.suraQA.paint.some(([phase,lift])=>phase===3&&lift===0)&&window.suraQA.impact.length>0)).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.suraQA.orbits.some(x=>x.count===5&&x.lift>8))).toBe(true);
 expect(await page.evaluate(()=>{const a=window.__ragnaDebug.renderer.previousFrame.state.characters[0];return [a.x,a.y];})).toEqual([-81,-36]);
 if(process.env.SURAVISUAL_EVIDENCE){
  const img=await page.evaluate(()=>window.suraQA.capture);
  writeFileSync(process.env.SURAVISUAL_EVIDENCE+'/contact-'+width+'.png',Buffer.from(img.split(',')[1],'base64'));
 }
 expect(errors).toEqual([]);
});
