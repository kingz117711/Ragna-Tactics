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
 test('explicit bow aim uses the existing damage receipts and does not change the other character',async({page})=>{
  test.setTimeout(48000);
  await page.addInitScript(()=>{
   window.damagePaint=[];
   const draw=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
     if(this.canvas.id==='battlefield'&&image.src?.endsWith('/ro-digits-v1.png')&&args.length===8&&[22,44,66].includes(args[1])){
       window.damagePaint.push({row:args[1],time:performance.now(),lane:this.getTransform().e});
     }
     return draw.call(this,image,...args);
   };
  });
  const log=await load(page,'bow');const mark=await prepare(page,0);
  await page.evaluate(async()=>{
    const r=window.__ragnaDebug.renderer;
    const c=r.previousFrame.state.characters[0];c.attackTimer=60;
    const {combatAudio,combatAudioCue}=await import('/src/ro-combat-audio.js');
    const observe=combatAudio.observe.bind(combatAudio),play=combatAudio.play.bind(combatAudio);
    window.manualReviewAudio=[];
    combatAudio.observe=(state,map)=>{
      const e=state.effects.find(e=>e.catalogSound==='double_strafe'&&e.damageVolley);
      if(e&&!window.manualReviewAudio.some(x=>x.id===e.id))window.manualReviewAudio.push({id:e.id,eventCue:combatAudioCue(e,map),life:e.life});
      return observe(state,map);
    };
    combatAudio.play=async(key,opts)=>{
      if(key!=='double_strafe')return play(key,opts);
      const record={call:key,hits:opts?.hits};window.manualReviewAudio.push(record);
      const played=await play(key,opts);record.played=played;return played;
    };
  });
  if(touch)await slot(page).tap();else await page.keyboard.press('1');
  await expect(page.locator('#manual-hint')).toContainText('Click a monster');
  await tapMob(page,mark.id,touch);
  await expect.poll(async()=>(await snapshot(page)).mobs.find(m=>m.id===mark.id).hp).toBeLessThan(25000);
  const receipts=await page.evaluate(async()=>{
    const r=window.__ragnaDebug.renderer,s=r.previousFrame.state;
    const event=s.effects.find(e=>e.catalogSound==='double_strafe'&&e.damageVolley);
    const {volleyDamageFloats}=await import('/src/multi-hit-presentation.js');
    return event?volleyDamageFloats({...event,life:event.life0}):null;
  });
  const n=await snapshot(page);
  expect(receipts?.map(f=>f.kind)).toEqual(['skill-slice','skill-slice','skill-total']);
  expect(Number(receipts.at(-1).text)).toBe(25000-n.mobs.find(m=>m.id===mark.id).hp);expect(n.peer.order).toBe('hold');
  console.log('AUDIO STATE',width,JSON.stringify(await page.evaluate(()=>window.manualReviewAudio)));
  await expect.poll(async()=>page.evaluate(()=>window.manualReviewAudio.some(e=>e.call==='double_strafe'&&e.hits===2&&e.played===true)),{timeout:8000}).toBe(true);
  console.log('DOUBLE STRAFE',width,JSON.stringify(await page.evaluate(()=>window.manualReviewAudio)));
  await expect.poll(()=>page.evaluate(()=>window.damagePaint.some(e=>e.row===44))).toBe(true);
  const rows=await page.evaluate(()=>window.damagePaint);
  const total=rows.find(e=>e.row===44),hits=rows.filter(e=>e.time<total.time&&e.row!==44);
  const lanes=hits.map(e=>e.lane);
  console.log('ACTUAL CANVAS',width,JSON.stringify({firstToTotalMs:total.time-hits[0]?.time,laneSpread:Math.max(...lanes)-Math.min(...lanes),hits:hits.length}));
  expect(total.time-hits[0].time).toBeGreaterThan(160);
  expect(Math.max(...lanes)-Math.min(...lanes)).toBeGreaterThan(30);
  expect(log).toEqual({bad:[],errors:[]});
 });
});
