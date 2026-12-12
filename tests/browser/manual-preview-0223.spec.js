import {test,expect} from '@playwright/test';
const overlays=(page)=>page.evaluate(()=>{
 const r=window.__ragnaDebug?.renderer;
 return r?.manualFieldOverlay ? {aoe:r.manualFieldOverlay.aoe,floor:r.manualFieldOverlay.floor,cursor:r.manualFieldOverlay.cursor,locked:r.lockedEnemyId}:null;
});
const snapshot=page=>page.evaluate(()=>{
 const r=window.__ragnaDebug?.renderer,s=r?.previousFrame?.state;
 if(!s)return null;
 return {actor:s.characters[0],peer:s.characters[1],mobs:s.maps[r.mapId].monsters.map(({id,hp,x,y})=>({id,hp,x,y}))};
});
async function load(page,name){
 const bad=[],requests=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/\/api\//.test(r.url()))bad.push(r.url());});
 page.on('response',r=>{if(r.ok()&&r.url().includes('/assets/manual-field-ui/'))requests.push(r.url().split('/').at(-1));});
 await page.route('**/api/**',r=>r.abort());await page.route('https://**',r=>r.abort());
 await page.goto('/?combat-sample=manual-field-'+name);
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect(page.locator('#map-transition')).toBeHidden({timeout:30000});
 await page.waitForFunction(()=>Boolean(window.__ragnaDebug?.renderer?.manualFieldOverlay&&window.__ragnaDebug?.renderer?.previousFrame?.state));
 await expect.poll(()=>new Set(requests).size).toBe(3);
 return {bad,errors};
}
async function prepare(page,index=1){
 return page.evaluate(index=>{
  const r=window.__ragnaDebug.renderer,s=r.previousFrame.state,map=s.maps[r.mapId],a=s.characters[0],m=map.monsters[index];
  r.followId=null;r.centerOn({x:(a.x+m.x)/2,y:(a.y+m.y)/2});
  for(const u of map.monsters)u.hp=25000; // Disposable training targets after save hydration; no engine edits.
  return {id:m.id,home:{x:a.x,y:a.y}};
 },index);
}
const mobPos=(page,id)=>page.evaluate(id=>{
 const r=window.__ragnaDebug.renderer;
 const hit=r.hits.find(h=>h.id===id);
 if(!hit)return null;
 const pick=(x,y)=>r.pickActors(x,y).primary?.id===id;
 for(const offset of [0,2,4,6,8,10]){
   for(const dx of [-offset,offset])for(const dy of [0,-offset,offset]){
    const x=Math.round(hit.x+dx),y=Math.round(hit.y+dy);
    if(pick(x,y)&&[[-2,0],[2,0],[0,-2],[0,2]].every(([px,py])=>pick(x+px,y+py)))return {x,y};
   }
 }
 if(pick(Math.round(hit.x),Math.round(hit.y)))return {x:Math.round(hit.x),y:Math.round(hit.y)};
 return null;
},id);
async function tapMob(page,id,touch){
 await expect.poll(async()=>Boolean(await mobPos(page,id))).toBe(true);
 const r=await page.locator('#battlefield').boundingBox(),p=await mobPos(page,id);
 if(touch)await page.touchscreen.tap(r.x+p.x,r.y+p.y);else await page.mouse.click(r.x+p.x,r.y+p.y);
}
async function clickGround(page,q,touch){
 const r=await page.locator('#battlefield').boundingBox(),p=await page.evaluate(q=>window.__ragnaDebug.renderer.screen(q),q);
 if(touch)await page.touchscreen.tap(r.x+p.x,r.y+p.y);else await page.mouse.click(r.x+p.x,r.y+p.y);
}
const slot=page=>page.locator('#manual-hotbar [data-manual-slot="0"]');
for(const width of [1440,390]) test.describe('width '+width,()=>{
 test.use({viewport:{width,height:900},hasTouch:width===390});
 const touch=width===390;

 const arm=async page=>{if(touch)await slot(page).tap();else await page.keyboard.press('1');};
 const pointAt=(page,dx,dy=0)=>page.evaluate(([dx,dy])=>{
  const r=window.__ragnaDebug.renderer,c=r.previousFrame.state.characters[0];return {x:c.x+dx,y:c.y+dy};
 },[dx,dy]);
 const inspectPoint=async(page,q)=>{
  if(touch)return clickGround(page,q,true);
  const box=await page.locator('#battlefield').boundingBox();
  const p=await page.evaluate(q=>window.__ragnaDebug.renderer.screen(q),q);
  await page.mouse.move(box.x+p.x,box.y+p.y);
 };
 test('movement ground click shows only the native tile, rejects near self, then moves',async({page})=>{
  test.setTimeout(50000);
  const log=await load(page,'mobility');await prepare(page,0);
  const start=(await snapshot(page)).actor,q=await pointAt(page,2),near=await pointAt(page,.10);
  await arm(page);
  await clickGround(page,near,touch);
  expect((await snapshot(page)).actor.skillTimers?.sc_dimensional_door||0).toBe(0);
  expect((await snapshot(page)).actor.sp).toBe(start.sp);
  await inspectPoint(page,q);
  await expect.poll(async()=>Boolean((await overlays(page)).floor)).toBe(true);
  expect((await overlays(page)).aoe).toBeNull();
  await clickGround(page,q,touch);
  await expect.poll(async()=>(await snapshot(page)).actor.skillTimers?.sc_dimensional_door||0).toBeGreaterThan(0);
  const end=(await snapshot(page)).actor;
  expect(Math.hypot(end.x-q.x,end.y-q.y)).toBeLessThan(.3);
  expect(end.sp).toBeLessThan(start.sp);
  expect(log).toEqual({bad:[],errors:[]});
 });
 test('Warmer paints support coverage and heals, never highlights or damages mobs',async({page})=>{
  test.setTimeout(50000);
  const log=await load(page,'support');await prepare(page,0);
  const start=await snapshot(page),q=await pointAt(page,1);
  await arm(page);await inspectPoint(page,q);
  await expect.poll(async()=>(await overlays(page)).aoe?.kind).toBe('support');
  const preview=(await overlays(page)).aoe;
  expect(preview.ids).toEqual([]);expect(preview.allyIds).toContain(start.actor.id);
  await clickGround(page,q,touch);
  await expect.poll(async()=>(await snapshot(page)).actor.skillTimers?.so_warmer||0,{timeout:15000}).toBeGreaterThan(0);
  const hp=(await snapshot(page)).actor.hp;
  await expect.poll(async()=>(await snapshot(page)).actor.hp,{timeout:8000}).toBeGreaterThan(hp);
  expect((await snapshot(page)).mobs.every(m=>m.hp===25000)).toBe(true);
  expect(log).toEqual({bad:[],errors:[]});
 });
 test('Frost Nova commits around the player directly, with no aim click or party order change',async({page})=>{
  test.setTimeout(50000);
  const log=await load(page,'self');await prepare(page,0);
  const target=await page.evaluate(()=>{
   const r=window.__ragnaDebug.renderer, s=r.previousFrame.state,c=s.characters[0],m=s.maps[r.mapId].monsters[0];
   m.x=c.x+1.2;m.y=c.y;s.seed=71;return m.id;
  });
  const start=await snapshot(page);
  await arm(page);
  await expect.poll(async()=>(await snapshot(page)).actor.skillTimers?.frost_nova||0,{timeout:15000}).toBeGreaterThan(0);
  expect((await overlays(page)).aoe).toBeNull();
  const end=await snapshot(page);
  expect(end.actor.sp).toBeLessThan(start.actor.sp);
  expect(end.mobs.find(m=>m.id===target).hp).toBeLessThan(25000);
  expect(end.peer.order).toBe('hold');
  expect(log).toEqual({bad:[],errors:[]});
 });
});
