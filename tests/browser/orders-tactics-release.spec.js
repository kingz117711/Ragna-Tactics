import {test,expect} from '@playwright/test';
import {command,createGame,stats,character} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';
const tested=process.env.HUD_WIDTHS?.split(',').map(Number)??[1440,390];
for(const width of tested)test('native HUD revision '+width,async({page,browserName})=>{
 test.setTimeout(125000);
 page.setDefaultTimeout(9000);
 await page.setViewportSize({width,height:width<500?844:900});
 const s=createGame(91),ids=['c1','c2'];s.milestones.legacyRosterLimit=5;s.milestones.expeditionStep=6;
 const camp=character('c3','Seren');s.characters.push(camp);
 expect(command(s,{type:'party',ids,name:'Morning hunt'})).toBeNull();
 const arena='magma-2f';
 for(const [i,c] of s.characters.entries()){
  const skills=i===0?{cross_impact:5,rolling_cutter:5,sonic_blow:5}:{double_strafe:5};
  Object.assign(c,{job:i===0?'guillotineCross':'ranger',level:114,jobLevel:42,skills,manualHotbar:[...Object.keys(skills),...Array(8).fill(null)].slice(0,8),autoBuffEnabled:false});
  if(i<2)expect(command(s,{type:'deploy',ids:[c.id],mapId:arena})).toBeNull();
  Object.assign(c,{hp:stats(c).hp,sp:stats(c).sp,order:c.mapId?'hold':c.order,attackTimer:90,
    autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false,potionAt:0,spPotionAt:0}});
 }
 const key='ragna-tactics:save:v1', raw=encodeSave(s); expect(decodeSave(raw).state.characters).toHaveLength(3);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(({raw,key})=>{if(top===window)localStorage.setItem(key,raw);},{raw,key});
 await page.goto('/?skip-login=1&tavern-preview=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('#map-transition')).toBeHidden({timeout:25000});
 await page.waitForFunction(()=>window.__ragnaDebug?.renderer?.previousFrame?.state,null,{timeout:20000});
 await page.evaluate(id=>{const r=window.__ragnaDebug.renderer;const c=r.previousFrame.state.characters[0];r.mapId=id;r.fit();r.centerOn(c);},arena);
 const roster=(id)=>page.locator('#roster [data-character="'+id+'"]');
 await roster('c1').click();
 const orders=page.locator('#pane-orders'),toggle=page.locator('#tab-party'),tray=page.locator('#pane-party');
 const deploy=orders.getByRole('button',{name:'Deploy',exact:true});
 const mobile=width<=680;
 const topTavern=page.locator('#field-hud-nav [data-action="open-tavern"]');
 const railTavern=page.locator('#expedition-sidebar #tavern-button');
 const tavern=mobile?topTavern:railTavern;
 const merchant=page.locator('#field-hud-nav [data-hub-tab="merchant"]');
 const atlas=page.locator('#world-atlas');
 await expect(page.locator('#expedition-goals')).toBeHidden();
 await expect(page.locator('#detail-toggle')).toBeHidden();
 await expect(tavern).toBeVisible();await expect(deploy).toBeVisible();
 await expect(mobile?railTavern:topTavern).toBeHidden();
 expect(await atlas.evaluate(e=>e.nextElementSibling?.id)).toBe('map-list');
 expect(await railTavern.evaluate(e=>[e.previousElementSibling?.id,e.previousElementSibling?.previousElementSibling?.id])).toEqual(['tower-entry','map-list']);
 if(mobile){
  const m=await merchant.boundingBox(), t=await tavern.boundingBox();
  expect(Math.abs(t.y-m.y)).toBeLessThan(1);
  expect(t.x).toBeGreaterThanOrEqual(m.x+m.width-1);
  expect(t.x+t.width).toBeLessThanOrEqual(width);
 }else{
  await expect(atlas.locator('#atlas-count')).toBeVisible();
  await expect(atlas.locator('#atlas-count')).toContainText('destinations');
  await expect(tavern).toContainText('Private');
  const atlasRect=await atlas.boundingBox(), rail=await page.locator('#expedition-sidebar').boundingBox(), tv=await tavern.boundingBox();
  expect(Math.abs(tv.x-atlasRect.x)).toBeLessThan(1);
  expect(Math.abs(tv.width-atlasRect.width)).toBeLessThan(1);
  expect(tv.y).toBeGreaterThan(rail.y+rail.height*.7);
  expect(rail.y+rail.height-(tv.y+tv.height)).toBeLessThan(18);
 }
 const hit=locator=>locator.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5));});
 await expect.poll(()=>hit(tavern)).toBe(true);
 const widths=await page.evaluate(()=>['#auto-battle','[data-action="auto-skills"]','#orders-supplies'].map(q=>{
  const r=document.querySelector('#pane-orders '+q).getBoundingClientRect();return [r.width,r.height,r.top,r.right];
 }));
 console.log("three controls",width,JSON.stringify(widths));
 expect(Math.max(...widths.map(x=>x[0]))-Math.min(...widths.map(x=>x[0]))).toBeLessThan(1);
 expect(new Set(widths.map(x=>x[1])).size).toBe(1);
 expect(new Set(widths.map(x=>x[2])).size).toBe(1);
 expect(widths.every(x=>x[3]<=width)).toBe(true);
 for(const target of ['#auto-battle','[data-action="auto-skills"]','#orders-supplies']){
  const action=orders.locator(target);await expect(action).toBeEnabled();expect(await hit(action)).toBe(true);
 }
 const retreat=orders.getByRole('button',{name:'Retreat',exact:true});
 const onBar=await orders.locator('button:visible').allTextContents();
 expect(onBar.map(x=>x.trim().replace(/\s+/g,' ')).sort()).toEqual(['Auto Battle','Auto Skills','Deploy','Retreat','Supplies'].sort());
 const d=await deploy.boundingBox(), r=await retreat.boundingBox();
 expect(Math.abs(d.y-r.y)).toBeLessThan(1);
 expect(Math.abs(d.width-r.width)).toBeLessThan(1);
 expect(Math.min(d.height,r.height)).toBeGreaterThan(widths[0][1]);
 expect(d.y).toBeGreaterThan(widths[0][2]);
 expect(r.x).toBeLessThan(d.x);
 expect(widths[0][1]).toBe(mobile?24:26);
 expect(d.height).toBe(32);
 const groupLook=e=>{const s=getComputedStyle(e);return [s.backgroundColor,s.borderColor,s.borderRadius,s.paddingInlineStart,s.columnGap,s.backgroundImage,s.boxShadow];};
 const buttonLook=e=>{const s=getComputedStyle(e);return [s.backgroundColor,s.color,s.borderRadius,s.fontSize,s.fontWeight];};
 const headerGroup=page.locator('#field-hud-nav .hud-main-cluster');
 const headerWorld=headerGroup.locator('[data-hub-tab="world"]');
 const autoGroup=orders.locator('.auto-row'),actionGroup=orders.locator('.battle-row');
 expect(await autoGroup.evaluate(groupLook)).toEqual(await headerGroup.evaluate(groupLook));
 expect(await actionGroup.evaluate(groupLook)).toEqual(await headerGroup.evaluate(groupLook));
 expect(await orders.locator('#auto-battle').evaluate(buttonLook)).toEqual(await headerWorld.evaluate(buttonLook));
 const group=(await autoGroup.boundingBox()), bottom=(await actionGroup.boundingBox());
 expect(Math.abs(group.x-bottom.x)).toBeLessThan(1);
 expect(Math.abs(group.width-bottom.width)).toBeLessThan(1);
 const xleft=bottom.x,xright=bottom.x+bottom.width;
 expect(d.x-(r.x+r.width)).toBeGreaterThan(0);
 for(let i=1;i<3;i++)expect(widths[i][3]-widths[i][0]-widths[i-1][3]).toBeGreaterThan(0);
 if(browserName==='chromium'&&width>680){
   const before=await deploy.evaluate(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).filter,getComputedStyle(e).boxShadow,getComputedStyle(e).borderColor,getComputedStyle(e).transform]);
   await page.mouse.move(d.x+d.width/2,d.y+d.height/2);
   await expect.poll(()=>deploy.evaluate(e=>[getComputedStyle(e).backgroundColor,getComputedStyle(e).filter,getComputedStyle(e).boxShadow,getComputedStyle(e).borderColor,getComputedStyle(e).transform]),{timeout:2000}).not.toEqual(before);
 }
 const before=await toggle.boundingBox(),dock=await page.locator('.command-deck').boundingBox();
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-expanded','true');await expect(tray).toHaveAttribute('aria-hidden','false');
 const after=await toggle.boundingBox(),drawer=await tray.boundingBox();
 expect(Math.abs(after.y-before.y)).toBeLessThan(1);
 expect(Math.abs(drawer.y+drawer.height-dock.y)).toBeLessThan(3);
 const close=tray.locator('[data-close-party-tray]');
 await expect(close).toHaveText('Close');
 await expect(tray.locator('[data-expand-party-tray]')).toHaveCount(0);
 expect(Math.abs(drawer.x-xleft)).toBeLessThan(3);
 expect(Math.abs(drawer.x+drawer.width-xright)).toBeLessThan(3);
 await expect.poll(()=>hit(close)).toBe(true);
 await expect(tray.locator('[data-party-plan-status]')).toHaveCount(0);
 await expect(tray.locator('#party-monitor').getByText('Morning hunt', {exact:true})).toBeVisible();
 await page.keyboard.press('Escape');await expect(toggle).toHaveAttribute('aria-expanded','false');
 await expect(toggle).toBeFocused();
 const btn=orders.locator('#auto-battle');await btn.click();await expect(page.locator('#auto-popover')).toBeVisible();await page.keyboard.press('Escape');
 console.log(width,'tested party close and Auto Battle');
 await orders.locator('#orders-supplies').click();await expect(page.locator('#modal-title')).toContainText('Field Supplies');
 await page.locator('#modal-close').click();
 await orders.locator('[data-action="auto-skills"]').click();await expect(page.locator('#modal-title')).toContainText('Skills');await page.locator('#modal-close').click();
 console.log(width,'tested auto skill and supplies');
 await expect.poll(()=>hit(retreat)).toBe(true);
 await expect.poll(()=>hit(deploy)).toBe(true);
 if(mobile){
  const chat=page.locator('#chat'), chatToggle=page.locator('#chat-mobile-toggle');
  expect(await hit(atlas)).toBe(true);
  await expect(page.locator('#chat-restore')).toBeHidden();
  await expect(chat).toBeHidden();
  await chatToggle.click();
  await expect(chatToggle).toHaveAttribute('aria-expanded','true');
  await expect(chat).toBeVisible();
  const deckBox=await page.locator('.field-command-deck').boundingBox();
  const chatBox=await chat.boundingBox(), rosterBox=await page.locator('.roster-panel').boundingBox();
  expect(chatBox.y).toBeGreaterThanOrEqual(deckBox.y+deckBox.height-1);
  expect(chatBox.y+chatBox.height).toBeLessThanOrEqual(rosterBox.y+1);
  for(const action of [orders.locator('#auto-battle'),deploy,tavern,atlas,page.locator('#chat-send')])expect(await hit(action)).toBe(true);
  await page.locator('#chat-min').click();
  await expect(chat).toBeHidden();
  await expect(chatToggle).toBeFocused();
  await expect(chatToggle).toHaveAttribute('aria-expanded','false');
  expect(await hit(atlas)).toBe(true);
  await page.locator('#field-hud-nav [data-hub-tab="merchant"]').click();
  await expect(page.locator('#modal-title')).toContainText('Camp merchant');
  await page.locator('#modal-close').click();
 }
 await retreat.click();
 await expect.poll(()=>page.evaluate(()=>{const c=window.__ragnaDebug.renderer.previousFrame.state.characters[0];return c.order==='retreat'||!c.mapId;})).toBe(true);
 // Camp availability keeps the same slots, but only Deploy is actionable.
 await roster('c3').click();
 await expect(orders.locator('#auto-battle')).toBeDisabled();
 await expect(orders.locator('#orders-supplies')).toBeDisabled();
 await expect(deploy).toBeEnabled();await deploy.click();await expect(page.locator('#modal-title')).toContainText('Choose your destination');
 await page.locator('#modal-close').click();
 // Unfinished cards are still visible and actionable; save progress isn't modified by hiding the complete card.
 await page.evaluate(()=>{window.__ragnaDebug.renderer.previousFrame.state.milestones.expeditionStep=4;});
 if(width<=680)await expect(page.locator('#detail-toggle')).toBeVisible();
 await expect(page.locator('#expedition-goals')).toContainText('4/6');
 await page.evaluate(()=>{window.__ragnaDebug.renderer.previousFrame.state.milestones.expeditionStep=6;});
 await expect(page.locator('#expedition-goals')).toBeHidden();
 await expect(page.locator('#detail-toggle')).toBeHidden();
 if(width>=1200){
  await page.locator('#sidebar-toggle').click();
  await expect(topTavern).toBeHidden();
  await page.locator('#sidebar-toggle').click();
  await expect.poll(()=>hit(tavern)).toBe(true);
 }
 await atlas.click();
 await expect(page.locator('#modal-title')).toContainText(/atlas/i);
 await page.locator('#modal-close').click();
 if(width<=500){
  await page.locator('#map-list').evaluate(e=>e.scrollLeft=e.scrollWidth);
  await expect.poll(()=>hit(tavern)).toBe(true);
 }
 console.log(width,'opening Tavern');
 await tavern.click();const room=page.frameLocator('#tavern-map iframe');
 const canvas=room.locator('#canvas');
 await expect(canvas).toHaveAttribute('data-seats','25',{timeout:24000});
 await expect(page.locator('[data-tavern-wardrobe]')).toBeVisible();
 await page.locator('[data-tavern-exit]').click();await expect(page.locator('#tavern-map iframe')).toHaveCount(0);
 await expect.poll(()=>hit(tavern)).toBe(true);
 expect(errors).toEqual([]);
});
