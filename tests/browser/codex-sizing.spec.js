import {test,expect} from '@playwright/test';

for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
  test(`Discover and Index share one Codex viewport at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    await page.locator('#book-button').click();
    const dialog=page.locator('#modal');
    const mode=dialog.getByRole('group',{name:'Codex view'});
    const view=dialog.locator('.codex-view');
    await expect(mode.getByRole('button',{name:'Discover',exact:true})).toHaveAttribute('aria-pressed','true');
    const geometry=async()=>({
      dialog:await dialog.boundingBox(), buttons:await mode.boundingBox(), panel:await view.boundingBox(),
      width:await view.evaluate(node=>node.clientWidth),
    });
    const discover=await geometry();
    expect(discover.panel.height).toBeGreaterThan(150);
    await view.evaluate(node=>{node.scrollTop=160;});
    await expect.poll(()=>view.evaluate(node=>node.scrollTop)).toBeGreaterThan(80);
    expect(await geometry()).toEqual(discover);
    await mode.getByRole('button',{name:'Index',exact:true}).click();
    const query=dialog.getByRole('searchbox');
    await expect(query).toBeVisible();
    expect(await geometry()).toEqual(discover);
    const fullCell=await dialog.locator('.codex-index-entry').first().boundingBox();
    await query.fill('Scorpion Card');
    const found=dialog.locator('.codex-index-entry').getByText('Scorpion Card',{exact:true});
    await expect(found).toBeVisible();
    expect(await geometry()).toEqual(discover);
    const soloCell=await dialog.locator('.codex-index-entry').first().boundingBox();
    expect(soloCell.width).toBe(fullCell.width);
    await query.fill('no codex item matches this look-up');
    await expect(dialog.getByRole('status')).toHaveText('No entries match your search.');
    expect(await geometry()).toEqual(discover);
    await mode.getByRole('button',{name:'Discover',exact:true}).click();
    expect(await geometry()).toEqual(discover);
  });
}
