import {test,expect} from '@playwright/test';
import {createGame,command,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';
import {SKILLS} from '../../src/data.js';
const reviewed = [
 ['ninja_ice','kagerou','Frost Weave','enemy',5.75],
 ['kagerou_shuriken','kagerou','Shadow Shuriken','self'],
 ['oboro_dance','oboro','Veil Dance','self'],
 ['magnum_break','swordsman','Magnum Break','self'],
 ['ignition_break','runeKnight','Ignition Break','self'],
 ['raid','rogue','Raid','self'],
 ['meteor_assault_cross','assassinCross','Meteor Assault','self'],
 ['solar_wrath','starGladiator','Solar Wrath','self'],
 ['grand_cross','crusader','Grand Cross','self'],
 ['magnetic_earth','sage','Magnetic Earth','ground',5.3],
 ['diamond_dust','sorcerer','Diamond Dust','ground',5.3],
 ['psychic_wave','sorcerer','Psychic Wave','ground',5.3],
 ['severe_rainstorm','minstrel','Severe Rainstorm','ground',5.3],
 ['judex','archBishop','Judex','enemy',5.3],
 ['blitz_beat','hunter','Blitz Beat','enemy',4.1],
 ['tarot_card','clown','Tarot Card of Fate','enemy',5.3],
 ['gate_of_hell','sura','Gate of Hell','enemy',4.9],
];
for(const width of [390,1440])test.describe(width+'px',()=>{
 test.use({hasTouch:width===390});
 for(const [id,job,skill,mode,dx] of reviewed)test(skill+' quick slot and contact '+width,async({page})=>{
 const s=createGame(71),c=s.characters[0],mapId='meadow',key='ragna-tactics:save:v1', remote=mode!=='self';
 Object.assign(c,{job,level:110,jobLevel:50,skills:{...Object.fromEntries(SKILLS[id].prereq),[id]:5},activeSkills:[id],activeSkill:id,autoBuffEnabled:false,manualHotbar:[id,null,null,null,null,null,null,null]});
 expect(command(s,{type:'deploy',ids:[c.id],mapId})).toBeNull();
 Object.assign(c,{x:-81,y:-36,home:{x:-81,y:-36},hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:90,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false,potionAt:0,spPotionAt:0}});
 const mobs=s.maps[mapId].monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp).slice(0,3);
 const points=remote?[[dx,0],[dx+.5,1],[-1.5,0]]:[[1.3,0],[5,1],[-1.5,0]];
 for(const [i,m] of mobs.entries()){const [a,b]=points[i],x=c.x+a,y=c.y+b; Object.assign(m,{x,y,home:{x,y},hp:50000,timer:90,statuses:{stun:{remaining:30,potency:0,sourceId:c.id}}});}
 s.maps[mapId].monsters=mobs;const ids=mobs.map(m=>m.id);
 await page.setViewportSize({width,height:844});await page.route('https://**',r=>r.abort());
 const raw=encodeSave(s,Date.now());await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key,raw});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/?skip-login=1');await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await expect(page.locator('#map-transition')).toBeHidden();
 const shortcut=page.locator('#manual-hotbar [data-manual-slot="0"]');await expect(shortcut).toBeVisible();
 const read=()=>page.evaluate(({id,ids,remote})=>{
  const r=window.__ragnaDebug?.renderer,s=r?.previousFrame?.state;if(!s)return null;
  const c=s.characters[0],t=s.maps.meadow.monsters.find(m=>m.id===ids[0]), e=[...s.effects].reverse().find(e=>e.catalogSound===id);
  return {hp:ids.map(id=>s.maps.meadow.monsters.find(m=>m.id===id).hp),pos:[c.x,c.y],fx:e?(e.renewalTarget??e.pronteraTarget??{x:e.x,y:e.y}):null,origin:remote?{x:t.x,y:t.y}:{x:c.x,y:c.y}};
 },{id,ids,remote});
 await expect.poll(read,{timeout:18000}).not.toBeNull();const before=await read();
 if(width===1440)await page.keyboard.press('1');else await shortcut.tap();
 if(mode==='enemy'){
  await expect(page.locator('#manual-hint')).toContainText('Click a monster to aim');
  await page.evaluate(id=>{const r=window.__ragnaDebug.renderer;r.centerOn(r.previousFrame.state.maps.meadow.monsters.find(x=>x.id===id));},ids[0]);
  const point=await page.waitForFunction(async ({id,width})=>{
   // Wait for the renderer to commit hit boxes after the camera moved.
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const r=window.__ragnaDebug.renderer,hit=r.hits.find(h=>h.id===id);
   if(!hit)return false;
   const c=document.querySelector('#battlefield'),b=c.getBoundingClientRect();
   const x=b.left+hit.x,y=b.top+hit.y;
   return document.elementFromPoint(x,y)===c&&r.pickActors(hit.x,hit.y,width===390?'touch':'mouse').enemy?.id===id?{x,y,id}:false;
  },{id:ids[0],width},{timeout:18000}).then(h=>h.jsonValue());
  if(width===390)await page.touchscreen.tap(point.x,point.y);
  else {
    await page.mouse.move(point.x,point.y);
    await expect.poll(()=>page.evaluate(({x,y,id})=>{
      const canvas=document.querySelector('#battlefield'),b=canvas.getBoundingClientRect();
      return document.elementFromPoint(x,y)===canvas&&window.__ragnaDebug.renderer.pickActors(x-b.left,y-b.top,'mouse').enemy?.id===id;
    },point)).toBe(true);
    await page.mouse.down();await page.mouse.up();
  }
 }
 if(mode==='ground'){
  await expect(page.locator('#manual-hint')).toContainText('Choose a point on the ground');
  await page.evaluate(id=>{const r=window.__ragnaDebug.renderer;r.centerOn(r.previousFrame.state.maps.meadow.monsters.find(x=>x.id===id));},ids[0]);
  const click=async()=>{
    const point=await page.evaluate(id=>{
      const r=window.__ragnaDebug.renderer,t=r.previousFrame.state.maps.meadow.monsters.find(x=>x.id===id);
      const p=r.screen({x:t.x+.25,y:t.y}), b=document.querySelector('#battlefield').getBoundingClientRect();
      return {x:b.left+p.x,y:b.top+p.y};
    },ids[0]);
    if(width===390)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
  };
  await click();
  if(width===390){
    await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.manualFieldOverlay?.aoe?.radius||0)).toBeGreaterThan(0);
    expect((await read()).hp).toEqual(before.hp);
    await click();
  }
 }
 await expect(shortcut.locator('.manual-slot-cooldown')).toBeVisible({timeout:10000});
 const last=await read(); expect(last.hp[0]).toBeLessThan(before.hp[0]);expect(last.hp[1]<before.hp[1]).toBe(remote);expect(last.hp[2]<before.hp[2]).toBe(!remote);expect(last.pos).toEqual([-81,-36]);if(mode==='ground'){expect(last.fx.x).toBeCloseTo(last.origin.x,0);expect(last.fx.y).toBeCloseTo(last.origin.y,0);}else expect(last.fx).toEqual(last.origin);expect(errors).toEqual([]);
});
});
