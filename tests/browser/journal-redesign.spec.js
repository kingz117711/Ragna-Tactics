import {test,expect} from '@playwright/test';
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  test(`expedition journal opens through the live menus at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden();
    await page.locator('#world-button').click();
    await page.locator('#modal [data-hub-tab="atlas"]').click();
    const modal=page.locator('#modal');
    await expect(modal.locator('.journal-atlas-hero')).toContainText('South Prontera');
    await expect(modal.locator('.journal-route-no').first()).toBeVisible();
    await expect(modal.locator('.atlas-map .journal-field-copy').first()).toBeVisible();
    await expect(modal.locator('#modal-close')).toBeInViewport();
    await expect.poll(()=>modal.locator('#modal-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await modal.locator('#atlas-search').fill('Prontera');
    await expect(modal.locator('#atlas-route-rail')).toBeHidden();
    await modal.locator('#atlas-search').fill('');
    await expect(modal.locator('#atlas-route-rail')).toBeVisible();
    await modal.locator('[data-hub-tab="world"]').click();
    await expect(modal.locator('.journal-monitor-intro')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();

    await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden();
    await page.getByRole('button',{name:'Open camp merchant'}).click();
    await expect(modal.locator('.camp-station--merchant .camp-banner')).toBeVisible();
    const sections=[['bag','bag'],['storage','forge'],['bounties','bounties']];
    for(const [id,station] of sections){
      await modal.locator(`[data-hub-tab="${id}"]`).click();
      await expect(modal.locator(`.camp-station--${station} .camp-banner`)).toBeVisible();
      await expect(modal.locator('#modal-close')).toBeInViewport();
      await expect.poll(()=>modal.locator('#modal-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    }
  });
}
