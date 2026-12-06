import {test,expect} from '@playwright/test';
const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');

for(const width of [1440,390])test(`Atlas route notes and Smokie shortcut at ${width}`,async({page})=>{
 await page.setViewportSize({width,height:width===390?844:950});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route(/\.(?:png|webp|jpg|avif)(?:\?|$)/i,route=>/\/assets\/(?:world-art|imported-maps)\/[^/]+\/preview\.webp$/.test(new URL(route.request().url()).pathname)
   ?route.continue():route.fulfill({contentType:'image/png',body:pixel}));
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 const assignments=()=>page.evaluate(()=>{
   const raw=localStorage.getItem('ragna-tactics:save:v1');
   return JSON.parse(raw).state.characters.map(c=>[c.id,c.mapId]);
 });
 const start=await assignments();
 await page.evaluate(()=>{window.__ragnaDebug.renderer.draw=()=>{};});
 const atlas=page.locator('#world-atlas');
 if(await atlas.isVisible())await atlas.click();
 else {
   await page.locator('#world-button').click();
   await page.locator('[data-hub-tab=atlas]').click();
 }
 await expect(page.locator('#atlas-search')).toBeVisible();
 const search=page.locator('#atlas-search');
 for(const [q,mapId,hint] of [
   ['raccoon leaf','forest-bamboo',/Elder Hollow.*Smokie/],
   ['skeleton card','pyramid-1f',/Skeleton.*Familiar/],
   ['mid xp','sphinx-hall',/Whisper.*Fabric/],
   ['early xp','forest',/Willows.*Resin/],
   ['rachel sanctuary','rachel-sanctuary',/steadier.*Fabric/i],
 ]){
   await search.fill(q);
   const tile=page.locator(`[data-atlas-destination="${mapId}"]`);
   await expect(tile.locator('.atlas-route-specialty')).toHaveText(hint);
   expect(await tile.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
   await expect(tile).toBeVisible();
 }
 await search.fill('raccoon leaf');
 if(process.env.ROUTE_GUIDE_SCREENSHOTS){
   const tile=page.locator('[data-atlas-destination="forest-bamboo"]');
   await tile.scrollIntoViewIfNeeded();
   await expect.poll(()=>tile.locator('img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(32);
   await page.screenshot({path:'artifacts/atlas-route-notes-'+width+'.png'});
 }
 await page.locator('[data-hub-tab=guide]').click();
 await page.locator('#guide-search').fill('raccoon leaf');
 const note=page.locator('[data-guide-route=forest-bamboo]');
 await expect(note).toBeVisible();
 await expect(note).toContainText(/Elder Hollow.*Smokie/);
 expect(await note.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
 if(process.env.ROUTE_GUIDE_SCREENSHOTS)await page.screenshot({path:'artifacts/field-guide-smokie-'+width+'.png'});
 await expect(page.locator('button[data-guide-map="labyrinth-outer"]')).toBeVisible();
 await note.getByRole('button',{name:/View Bamboo Grove/}).click();
 await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.mapId)).toBe('forest-bamboo');
 expect(await assignments()).toEqual(start);
});
