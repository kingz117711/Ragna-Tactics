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
    if (viewport.width > 640) {
      expect(coordinates[0].x).toBe(coordinates[1].x);
      expect(coordinates[1].y).toBeGreaterThan(coordinates[0].y);
    } else {
      expect(coordinates[0].y).toBe(coordinates[1].y);
      expect(coordinates[1].x).toBeGreaterThan(coordinates[0].x);
    }
    const scrollOwners = await modal.evaluate(el => [el, ...el.querySelectorAll('*')]
      .filter(node => /^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY)
        && node.scrollHeight > node.clientHeight + 1)
      .map(node => node.id));
    expect(scrollOwners).toEqual(['modal-body']);
    const shellHeight=await modal.evaluate(el=>el.offsetHeight);
    await regions.last().click();
    await expect(regions.last()).toHaveAttribute('aria-pressed','true');
    if (viewport.width <= 640) {
      await expect(modal.locator('.journal-region-heading h3')).toBeFocused();
      await expect(modal.getByRole('button',{name:'Change region'})).toBeInViewport();
      await modal.getByRole('button',{name:'Change region'}).click();
      await expect(regions.last()).toBeFocused();
    }
    await modal.locator('#modal-body').evaluate(el=>{el.scrollTop=el.scrollHeight;});
    await expect(close).toBeInViewport();
    for(const tab of ['world','guide','book','guild','atlas']){
      await modal.locator(`[data-hub-tab="${tab}"]`).click();
      await expect(modal.locator(`[data-hub-tab="${tab}"]`)).toHaveAttribute('aria-current','page');
      if (tab === 'guide') {
        const search=modal.getByRole('searchbox',{name:'Search'});
        const element=modal.getByRole('combobox',{name:'Element',exact:true});
        const a=await search.boundingBox(), b=await element.boundingBox();
        expect(a.y).toBeCloseTo(b.y, 0);
        expect(a.height).toEqual(b.height);
        expect(a.x+a.width).toBeLessThan(b.x);
        await search.fill('Poring');
        await expect(modal.locator('.guide-card h3').filter({hasText:/^Poring$/})).toHaveCount(1);
        const options=await element.locator('option').evaluateAll(nodes=>nodes.map(e=>e.value));
        const other=options.find(value=>value!=='all'&&value!=='water');
        await element.selectOption(other);
        await expect(element).toHaveValue(other);
        await expect(search).toHaveValue('Poring');
        await search.fill('no such monster xyz');
        await expect(modal.getByRole('status').filter({hasText:'0 monsters'})).toBeVisible();
      }
      expect(await modal.evaluate(el=>el.offsetHeight)).toBe(shellHeight);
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
