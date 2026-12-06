import {test,expect} from '@playwright/test';
const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');

for(const width of [1440,390])test(`Atlas opens Sphinx Hall and renders the reachable Whisper Hunt ring at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:width===390?844:950});
 await page.emulateMedia({reducedMotion:'reduce'});
 const origin=new URL(test.info().project.use.baseURL).origin;
 await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin)return route.abort();
   if(/\.(png|webp|jpg|avif)$/i.test(url.pathname)&&!url.pathname.startsWith('/assets/imported-maps/sphinx-hall/'))
     return route.fulfill({contentType:'image/png',body:pixel});
   return route.continue();
 });
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await expect(page.locator('#modal[data-page="first-run-guide"]')).toHaveCount(0);
 const roster=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters.map(c=>[c.id,c.mapId]));
 const before=await roster();
 await page.evaluate(()=>{
   const ellipse=CanvasRenderingContext2D.prototype.ellipse;
   window.__routeDots=[];
   CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...rest){
      const r=window.__ragnaDebug?.renderer;
      if(this.canvas.id==='minimap'&&r?.mapId==='sphinx-hall'&&r.fieldArt.active?.imported&&window.__routeDots.length<140)window.__routeDots.push({x,y,rx,ry});
      return ellipse.call(this,x,y,rx,ry,...rest);
   };
 });
 const atlas=page.locator('#world-atlas');
 if(await atlas.isVisible())await atlas.click();else{
   await page.locator('#world-button').click();
   await page.locator('[data-hub-tab=atlas]').click();
 }
 await page.locator('#atlas-search').fill('whisper');
 const tile=page.locator('button[data-atlas-map="sphinx-hall"]');
 await expect(tile.locator('.atlas-route-specialty')).toContainText('Use Whisper Hunt and target Whisper for Fabric');
 await expect.poll(()=>tile.locator('img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(32);
 await tile.click();
 await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.mapId)).toBe('sphinx-hall');
 // The whole-map camera intentionally culls overlapping/offscreen labels. Verify
 // the hunt ring on the real imported minimap using the renderer projection.
 await expect.poll(()=>page.evaluate(()=>window.__routeDots.some(({rx})=>rx>0&&rx<4)),{timeout:10000}).toBe(true);
 const count=await page.evaluate(async()=>{
   const {fieldHuntMarkers}=await import('/src/hunt-zone-markers.js');
   const {MAPS}=await import('/src/data.js');
   const f=JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.maps['sphinx-hall'];
   const spot=fieldHuntMarkers(MAPS['sphinx-hall'],f).find(z=>z.kind==='whisper');
   const r=window.__ragnaDebug.renderer,c=document.querySelector('#minimap');
   const {scale,offX,offY}=r.minimapTransform(c);
   const q=r.surface(spot.x,spot.y);
   const sx=offX+q.x*scale,sy=offY+q.y*scale;
   return window.__routeDots.filter(v=>Math.hypot(v.x-sx,v.y-sy)<.25&&Math.abs(v.rx-3*Math.SQRT2*22*scale)<.1).length;
 });
 expect(count).toBeGreaterThan(0);
 await expect(page.locator('#modal')).toBeHidden();
 expect(await roster()).toEqual(before);
 await page.screenshot({path:'evidence/whisper-hunt-'+width+'.png'});
});
