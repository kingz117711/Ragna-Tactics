import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';

for(const [job,id,width] of [['hunter','blitz_beat',1440],['hunter','blitz_beat',390]])test(job+' casts Blitz Beat before backstepping on '+width,async({page})=>{
 test.setTimeout(45000);
 const s=createGame(41),[c]=s.characters;
 Object.assign(c,{job,level:95,jobLevel:45,buildId:null,skills:{[id]:5,falconry_mastery:1},activeSkills:[id],activeSkill:id,autoBuffEnabled:false});
 expect(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
 Object.assign(c,{x:-82,y:-36,home:{x:-82,y:-36},hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:60,
   autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:true}});
 const m=s.maps.meadow.monsters.find(m=>m.kind==='poring'&&!m.isElite&&!m.areaMob);
 Object.assign(m,{x:-80,y:-36,home:{x:-80,y:-36},hp:10000,timer:70,statuses:{stun:{remaining:7,potency:0,sourceId:c.id}}});
 s.maps.meadow.monsters=[m];
 const raw=encodeSave(s);
 expect(decodeSave(raw)?.state.characters[0].skills?.falconry_mastery).toBe(1);
 await page.setViewportSize({width,height:900});await page.route('https://**',r=>r.abort());
 await page.addInitScript(({raw,job})=>{
   localStorage.setItem('ragna-tactics:save:v1',raw);
   const trace=window.falconProof={motion:[],play:[]};
   const draw=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
     if(this.canvas.id==='battlefield'&&image.src?.endsWith('/'+job+'-falcon.webp')&&args.length===8) {
       const kind=args[1]===8*128?'glide':'perch';
       if(trace.motion.at(-1)!==kind)trace.motion.push(kind);
     }
     return draw.call(this,image,...args);
   };
 },{raw,job});
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('#map-transition')).toBeHidden({timeout:10000});
 await page.evaluate(async id=>{
   const {combatAudio}=await import('/src/ro-combat-audio.js');
   const play=combatAudio.play.bind(combatAudio);
   combatAudio.play=async(key,opt)=>{
     const result=await play(key,opt);
     if(key===id)window.falconProof.play.push({result,actor:opt.attackActorId,delay:opt.impactDelay});
     return result;
   };
 },id);
 await page.locator('#roster [data-character="c1"]').dblclick();
 await expect.poll(()=>page.evaluate(()=>window.falconProof.motion)).toEqual(['perch']);
 const sound=page.waitForResponse(r=>r.url().endsWith('/hunter_blitzbeat.wav')&&r.ok(),{timeout:12000});
 await page.locator('#auto-battle').click();
 await page.locator('#auto-enabled').check();
 await page.locator('[data-auto-apply]').click();
 await page.keyboard.press('r');
 await sound;
 await expect.poll(()=>page.evaluate(()=>window.falconProof.motion)).toEqual(['perch','glide','perch']);
 await expect.poll(()=>page.evaluate(()=>window.falconProof.play.length)).toBe(1);
 const [played]=await page.evaluate(()=>window.falconProof.play);
 expect(played).toMatchObject({result:true,actor:'c1'});
 expect(played.delay).toBeGreaterThanOrEqual(0);
 expect(played.delay).toBeLessThanOrEqual(.34);
});
