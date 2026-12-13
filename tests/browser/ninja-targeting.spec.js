import {test,expect} from '@playwright/test';
import {createGame,command,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';
for(const width of [390,1440])test.describe(width+'px',()=>{
 test.use({hasTouch:width===390});
 for(const [id,job,skill] of [['ninja_ice','kagerou','Frost Weave'],['kagerou_shuriken','kagerou','Shadow Shuriken'],['oboro_dance','oboro','Veil Dance']])test(skill+' quick slot and contact '+width,async({page})=>{
 const s=createGame(71),c=s.characters[0],mapId='meadow',key='ragna-tactics:save:v1', frost=id==='ninja_ice';
 Object.assign(c,{job,level:110,jobLevel:50,skills:{[id]:5},activeSkills:[id],activeSkill:id,autoBuffEnabled:false,manualHotbar:[id,null,null,null,null,null,null,null]});
 expect(command(s,{type:'deploy',ids:[c.id],mapId})).toBeNull();
 Object.assign(c,{x:-81,y:-36,home:{x:-81,y:-36},hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:90,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false,potionAt:0,spPotionAt:0}});
 const mobs=s.maps[mapId].monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp).slice(0,3);
 const points=frost?[[5.75,0],[6.25,1],[-1.5,0]]:[[2.8,0],[5,1],[-1.5,0]];
 for(const [i,m] of mobs.entries()){const [a,b]=points[i],x=c.x+a,y=c.y+b; Object.assign(m,{x,y,home:{x,y},hp:50000,timer:90,statuses:{stun:{remaining:30,potency:0,sourceId:c.id}}});}
 s.maps[mapId].monsters=mobs;const ids=mobs.map(m=>m.id);
 await page.setViewportSize({width,height:844});await page.route('https://**',r=>r.abort());
 const raw=encodeSave(s,Date.now());await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key,raw});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/?skip-login=1');await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await expect(page.locator('#map-transition')).toBeHidden();
 const shortcut=page.locator('#manual-hotbar [data-manual-slot="0"]');await expect(shortcut).toBeVisible();
 const read=()=>page.evaluate(({id,ids,frost})=>{
  const r=window.__ragnaDebug?.renderer,s=r?.previousFrame?.state;if(!s)return null;
  const c=s.characters[0],t=s.maps.meadow.monsters.find(m=>m.id===ids[0]), e=[...s.effects].reverse().find(e=>e.catalogSound===id);
  return {hp:ids.map(id=>s.maps.meadow.monsters.find(m=>m.id===id).hp),pos:[c.x,c.y],fx:e?(e.renewalTarget??e.pronteraTarget??{x:e.x,y:e.y}):null,origin:frost?{x:t.x,y:t.y}:{x:c.x,y:c.y}};
 },{id,ids,frost});
 await expect.poll(read,{timeout:18000}).not.toBeNull();const before=await read();
 if(width===1440)await page.keyboard.press('1');else await shortcut.tap();
 if(frost){
  await expect(page.locator('#manual-hint')).toContainText('Click a monster to aim');
  await page.evaluate(id=>{const r=window.__ragnaDebug.renderer;r.centerOn(r.previousFrame.state.maps.meadow.monsters.find(x=>x.id===id));},ids[0]);
  const point=await page.waitForFunction(({id,width})=>{
   const r=window.__ragnaDebug.renderer,hit=r.hits.find(h=>h.id===id);
   if(!hit)return false;
   const c=document.querySelector('#battlefield'),b=c.getBoundingClientRect();
   const x=b.left+hit.x,y=b.top+hit.y;
   return document.elementFromPoint(x,y)===c&&r.pickActors(hit.x,hit.y,width===390?'touch':'mouse').enemy?.id===id?{x,y,id}:false;
  },{id:ids[0],width},{timeout:18000}).then(h=>h.jsonValue());
  if(width===390)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
 }
 await expect(shortcut.locator('.manual-slot-cooldown')).toBeVisible({timeout:10000});
 const last=await read(); expect(last.hp[0]).toBeLessThan(before.hp[0]);expect(last.hp[1]<before.hp[1]).toBe(frost);expect(last.hp[2]<before.hp[2]).toBe(!frost);expect(last.pos).toEqual([-81,-36]);expect(last.fx).toEqual(last.origin);expect(errors).toEqual([]);
});
});
