import {test, expect} from '@playwright/test';

for (const width of [1440,390]) {
  test('Tavern uses an illustrated map tile and keyboard navigation at '+width, async ({page,request}) => {
    test.setTimeout(60000);
    await page.setViewportSize({width,height:width===390?844:950});
    await page.emulateMedia({reducedMotion:'reduce'});
    const roomRequests=[];
    page.on('request',r=>{if(/\/assets\/tavern-[a-f\d]+\//.test(r.url()))roomRequests.push(r.url());});
    await page.goto('/?skip-login=1&tavern-preview=1');
    await expect(page.locator('#loading')).toBeHidden({timeout:30000});
    const open=page.getByRole('button',{name:'Tavern',exact:true});
    const mapButton=page.locator('#map-list .map-region').first();
    await expect(open).toBeVisible();
    expect(roomRequests).toEqual([]);
    const tileStyle=el=>{const s=getComputedStyle(el);return [s.minHeight,s.borderRadius,s.padding,getComputedStyle(el.querySelector('.map-region-name')).font];};
    expect(await open.evaluate(tileStyle)).toEqual(await mapButton.evaluate(tileStyle));
    const preview=await open.evaluate(el=>getComputedStyle(el).getPropertyValue('--region-art').trim().slice(4,-1));
    expect(preview).toMatch(/^\/assets\/ui\/tavern-preview-[a-f0-9]+\.webp$/);
    const art=await request.get(preview);
    expect(art.ok()).toBe(true);
    expect(art.headers()['content-type']).toContain('image/webp');
    expect((await art.body()).length).toBeLessThan(24000);
    await open.focus();
    await expect(open).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(open).toHaveAttribute('aria-current','location');
    const room=page.locator('.private-tavern iframe');
    await expect(room).toBeVisible();
    await expect(room).toHaveAttribute('sandbox','allow-scripts');
    const leave=page.getByRole('button',{name:'Back to field'});
    await expect(leave).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(room).toHaveCount(0);
    await expect(open).not.toHaveAttribute('aria-current','location');
    await expect(open).toBeFocused();
    await expect(page.locator('#battlefield')).toBeVisible();
  });
}
