import {test,expect} from '@playwright/test';
import {ATLAS_REGIONS} from '../../src/atlas.js';
import {MAPS} from '../../src/data.js';

async function chooseMap(page,id){
  const region=ATLAS_REGIONS.find(r=>r.destinations.some(m=>m.id===id));
  const trigger=page.locator(`[data-map-region="${region.id}"]`);
  if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();
  const destination=page.locator(`#map-destinations [data-map="${id}"]`);
  const group=destination.locator('xpath=ancestor::details');
  if(await group.count()&&await group.getAttribute('open')===null)await group.locator('summary').click();
  await destination.click();
}

test('slow switches mask stale art and adopt only the latest destination',async({page})=>{
  test.setTimeout(90000);
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  let releaseForest,releaseCulvert;
  const forest=new Promise(resolve=>{releaseForest=resolve;});
  const culvert=new Promise(resolve=>{releaseCulvert=resolve;});
  await page.route('**/imported-maps/forest/scene.json',async route=>{await forest;await route.continue();});
  await page.route('**/imported-maps/prontera-culvert/scene.json',async route=>{await culvert;await route.continue();});
  try {
    await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden({timeout:30000});
    await page.waitForFunction(()=>window.__ragnaDebug.renderer.previousFrame?.state);
    await chooseMap(page,'forest');
    const cover=page.locator('#map-transition');
    await expect(cover).toBeVisible();
    await expect(cover).toContainText(MAPS.forest.name);
    const progress=cover.getByRole('progressbar',{name:'Map loading progress'});
    await expect(progress).toHaveJSProperty('value',50);
    await expect(cover.locator('[data-loading-percent]')).toHaveText('50%');
    await expect(cover.locator('.login-route-track')).toHaveCSS('--route-progress','50%');
    const travel=cover.locator('.login-poring-travel');
    await expect(travel).toBeVisible();
    await expect(travel).toHaveCSS('animation-name','journal-route');
    await expect(travel.locator('.login-poring')).toHaveCSS('background-image',/poring-hop[.]png/);
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(travel).toHaveCSS('animation-name','none');
    await expect(cover.locator('.login-route-track')).toHaveCSS('--route-progress','50%');
    await cover.screenshot({ path:'artifacts/map-loading-route-mobile.png' });
    await page.emulateMedia({reducedMotion:'no-preference'});
    for(const id of ['battlefield','terrain-surface','minimap'])await expect(page.locator('#'+id)).toBeHidden();
    await page.waitForFunction(()=>window.__ragnaDebug.renderer.previousFrame?.state);
    const time=await page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame.state.time);
    await page.waitForFunction(time=>window.__ragnaDebug.renderer.previousFrame.state.time>time,time);
    await chooseMap(page,'prontera-culvert');
    await expect(cover).toContainText(MAPS['prontera-culvert'].name);
    releaseForest();
    await page.waitForFunction(()=>window.__ragnaDebug.renderer.fieldArt.scenes.get('forest')?.status==='ready');
    await expect(cover).toBeVisible();
    await expect(page.locator('#battlefield')).toBeHidden();
    releaseCulvert();
    await expect(cover).toBeHidden({timeout:30000});
    await expect(progress).toBeHidden();
    await expect(page.locator('#battlefield')).toBeVisible();
    await expect(page.locator('#minimap')).toBeVisible();
    const id=await page.evaluate(()=>window.__ragnaDebug.renderer.fieldArt.active.id);
    expect(id).toBe('prontera-culvert');
    expect(errors).toEqual([]);
  } finally { releaseForest();releaseCulvert(); }
});

test('missing scenery releases the transition into the requested fallback',async({page})=>{
  await page.route('**/imported-maps/forest/scene.json',route=>route.fulfill({status:404,body:'Missing test asset'}));
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await chooseMap(page,'forest');
  await page.waitForFunction(()=>window.__ragnaDebug.renderer.fieldArt.current?.status==='fallback');
  await expect(page.locator('#map-transition')).toBeHidden();
  await expect(page.locator('#battlefield')).toBeVisible();
  await expect(page.locator('#map-name')).toHaveText(MAPS.forest.name);
});
