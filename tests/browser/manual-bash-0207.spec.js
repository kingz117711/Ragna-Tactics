import {test,expect} from '@playwright/test';
const overlays=(page)=>page.evaluate(()=>{
 const r=window.__ragnaDebug?.renderer;
 return r?.manualFieldOverlay ? {aoe:r.manualFieldOverlay.aoe,cursor:r.manualFieldOverlay.cursor,locked:r.lockedEnemyId}:null;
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

 test('Bash arms the small target cursor without the ground circle and casts on a mob',async({page})=>{
  test.setTimeout(50000);
  const log=await load(page,'melee');const mark=await prepare(page,0);
  await page.evaluate(id=>{
    const r=window.__ragnaDebug.renderer,s=r.previousFrame.state,map=s.maps[r.mapId],a=s.characters[0],m=map.monsters.find(u=>u.id===id);
    m.x=a.x+1.25;m.y=a.y;r.centerOn({x:a.x+1,y:a.y});
  },mark.id);
  if(touch)await slot(page).tap();else await page.keyboard.press('1');
  await expect(page.locator('#manual-hint')).toContainText('Click a monster');
  await expect.poll(async()=>(await overlays(page)).cursor).toBe('target');
  expect((await overlays(page)).aoe).toBeNull();
  await tapMob(page,mark.id,touch);
  await expect.poll(async()=>(await snapshot(page)).actor.skillTimers?.bash||0).toBeGreaterThan(0);
  expect((await snapshot(page)).peer.targetId).toBeFalsy();
  expect(log).toEqual({bad:[],errors:[]});
 });
});
