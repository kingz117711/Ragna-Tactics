import {test,expect} from '@playwright/test';
import {command,createGame,stats} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';

test('the Stand Still control casts Earth Strain down its lane without walking',async({page})=>{
 test.setTimeout(45000);
 const s=createGame(170),[c]=s.characters,mapId='meadow',id='wl_earth_strain';
 Object.assign(c,{job:'warlock',level:145,jobLevel:65,buildId:null,skills:{[id]:5},activeSkills:[id],activeSkill:id,autoBuffEnabled:false});
 expect(command(s,{type:'deploy',ids:[c.id],mapId})).toBeNull();
 Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:0,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:true}});
 const [target,off]=s.maps[mapId].monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
 s.maps[mapId].monsters=[target,off];const origin={x:c.x,y:c.y};
 for(const [i,m] of [target,off].entries()){
   Object.assign(m,{x:c.x+7.6,y:c.y+i*2.8,hp:10000,timer:70,targetId:null,statuses:{stun:{remaining:20,potency:0,sourceId:c.id}}});
 }
 const raw=encodeSave(s);expect(decodeSave(raw)?.state.characters[0].skills?.[id]).toBe(5);
 await page.setViewportSize({width:390,height:844});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),raw);
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('#map-transition')).toBeHidden({timeout:10000});
 await page.evaluate(({target,off})=>{
   const live=window.__ragnaDebug.renderer.previousFrame.state,monsters=live.maps.meadow.monsters;
   for(const id of [target,off])monsters.find(m=>m.id===id).hp=1e7;
 },{target:target.id,off:off.id});
 await page.locator('#roster [data-character="c1"]').click();
 await page.locator('#auto-battle').click();
 await page.locator('#auto-enabled').check();
 await page.getByRole('button',{name:'Stand still',exact:true}).click();
 await page.locator('[data-auto-apply]').click();
 await page.keyboard.press('r');
 const proof=()=>page.evaluate(({id,target,off})=>{
  const live=window.__ragnaDebug.renderer.previousFrame.state,c=live.characters[0];
  const mobs=live.maps.meadow.monsters;
  return {cast:c.skillTimers?.[id]>0&&mobs.find(m=>m.id===target).hp<1e7,off:mobs.find(m=>m.id===off).hp,x:c.x,y:c.y,attack:c.attackTimer};
 },{id,target:target.id,off:off.id});
 await expect.poll(proof,{timeout:12000}).toEqual({cast:true,off:1e7,...origin,attack:0});
});
