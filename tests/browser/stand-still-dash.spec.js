import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';

for(const width of [390,1440])test('Stand Still keeps Stalker in place at '+width+'px without disabling Ambush in normal hunt',async({page})=>{
 test.setTimeout(55000);
 const s=createGame(170),[c]=s.characters,mapId='meadow',id='dagger_ambush',prep='stalker_chase_walk';
 Object.assign(c,{job:'stalker',level:100,jobLevel:50,buildId:null,skills:{[id]:8,[prep]:10},activeSkills:[prep,id],activeSkill:prep,autoBuffEnabled:false});
 c.gear.weapon={uid:'stalker-test-dagger',itemId:'knife',cards:[],refine:0,affixes:[]};
 expect(command(s,{type:'deploy',ids:[c.id],mapId})).toBeNull();
 Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:0,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:true}});
 const [target]=s.maps[mapId].monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
 s.maps[mapId].monsters=[target];const origin={x:c.x,y:c.y};
 Object.assign(target,{x:c.x+3.2,y:c.y,hp:10000,timer:70,targetId:null,statuses:{stun:{remaining:20,potency:0,sourceId:c.id}}});
 const raw=encodeSave(s);expect(decodeSave(raw)?.state.characters[0].skills?.[id]).toBe(8);
 await page.setViewportSize({width,height:844});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),raw);
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('#map-transition')).toBeHidden({timeout:10000});
 await page.evaluate(target=>window.__ragnaDebug.renderer.previousFrame.state.maps.meadow.monsters.find(m=>m.id===target).hp=1e7,target.id);
 await page.locator('#roster [data-character="c1"]').click();
 const apply=async standing=>{
   await page.locator('#auto-battle').click();
   await page.locator('#auto-enabled').check();
   const button=page.getByRole('button',{name:'Stand still',exact:true});
   if((await button.getAttribute('aria-pressed')==='true')!==standing)await button.click();
   await page.locator('[data-auto-apply]').click();
 };
 const proof=()=>page.evaluate(({id,prep,origin})=>{
   const c=window.__ragnaDebug.renderer.previousFrame.state.characters[0];
   return {ambush:c.skillTimers?.[id]>0,prepared:c.skillTimers?.[prep]>0,moved:Math.hypot(c.x-origin.x,c.y-origin.y)>0.1,standing:c.autoBattle.standing};
 },{id,prep,origin});
 await apply(true);
 await expect.poll(proof,{timeout:12000}).toEqual({ambush:false,prepared:true,moved:false,standing:true});
 // Chase Walk ends on Ambush, so let the normal auto-rotation finish its
 // cooldown with the target still near enough, before flipping the control.
 await page.waitForTimeout(1100);
 expect(await proof()).toEqual({ambush:false,prepared:true,moved:false,standing:true});
 await apply(false);
 await expect.poll(proof,{timeout:12000}).toMatchObject({ambush:true,moved:true,standing:false});
});
