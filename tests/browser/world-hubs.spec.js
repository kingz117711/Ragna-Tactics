import {test,expect} from '@playwright/test';

for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  test(`World hubs stay steady and easy to leave at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.goto('/?skip-login=1');
    await expect(page.locator('#loading')).toBeHidden({timeout:30000});
    const atlas=page.locator('#world-atlas'), modal=page.locator('#modal'), close=page.locator('#modal-close');
    if(viewport.width<700 && !await atlas.isVisible())await page.locator('#sidebar-toggle').click();
    await atlas.click();
    await expect(modal).toBeVisible();
    await expect(modal.locator('#modal-title')).toHaveText('World atlas');
    const regions=modal.locator('[data-atlas-region]');
    const coordinates=await regions.evaluateAll(nodes=>nodes.slice(0,2).map(n=>({x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y})));
    expect(coordinates[0].x).toBe(coordinates[1].x);
    expect(coordinates[1].y).toBeGreaterThan(coordinates[0].y);
    const shell=await modal.boundingBox();
    await regions.last().click();
    await expect(regions.last()).toHaveAttribute('aria-pressed','true');
    await modal.locator('#modal-body').evaluate(el=>{el.scrollTop=el.scrollHeight;});
    await expect(close).toBeInViewport();
    for(const tab of ['world','guide','book','guild','atlas']){
      await modal.locator(`[data-hub-tab="${tab}"]`).click();
      await expect(modal.locator(`[data-hub-tab="${tab}"]`)).toHaveAttribute('aria-current','page');
      expect((await modal.boundingBox()).height).toBeCloseTo(shell.height,0);
      await expect(close).toBeInViewport();
    }
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(atlas).toBeFocused();
    await atlas.click();
    const box=await modal.boundingBox();
    expect(box.y).toBeGreaterThan(1);
    await page.mouse.click(viewport.width/2,Math.floor(box.y/2));
    await expect(modal).toBeHidden();
    await expect(atlas).toBeFocused();
  });
}

test('camera and minimap gestures cannot put the focus off the playable diamond',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  const result=await page.evaluate(async()=>{
    const {mapBounds}=await import('/src/data.js');
    const r=window.__ragnaDebug.renderer;
    const bounds=mapBounds(r.mapId);
    r.camera.zoom=1.4;
    r.pan(-100000,-100000);
    const a=r.camera.x/44+r.camera.y/22,b=r.camera.y/22-r.camera.x/44;
    const p=r.minimapToWorld(document.querySelector('#minimap'),10000,-10000);
    const styles=getComputedStyle(document.querySelector('.battlefield'));
    return {a,b,p,bounds,backdrop:styles.backgroundImage,alpha:r.terrainSurface.gl?.getContextAttributes().alpha??null};
  });
  expect(Math.abs(result.a)).toBeLessThanOrEqual(result.bounds.x+1e-6);
  expect(Math.abs(result.b)).toBeLessThanOrEqual(result.bounds.y+1e-6);
  expect(Math.abs(result.p.x)).toBeLessThanOrEqual(result.bounds.x);
  expect(Math.abs(result.p.y)).toBeLessThanOrEqual(result.bounds.y);
  expect(result.backdrop).toContain('radial-gradient');
  if(result.alpha!==null)expect(result.alpha).toBe(true);
});
