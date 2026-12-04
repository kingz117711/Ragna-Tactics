import { test, expect } from '@playwright/test';

for (const [width,height] of [[1440,950],[390,844],[320,720]]) {
  test(`five character pages share a stable readable layout at ${width}px`, async ({ page }) => {
    await page.setViewportSize({width,height});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    const root=page.locator('html'), dialog=page.locator('#modal');
    const measure=()=>dialog.evaluate(el=>{
      const box=el.getBoundingClientRect();
      const rail=el.querySelector('.character-sheet-tabs');
      const body=el.querySelector('.sheet-page');
      const buttons=[...rail.querySelectorAll('button')].map(x=>x.getBoundingClientRect());
      return {width:box.width,height:box.height,navY:rail.getBoundingClientRect().y,
        oneRow:new Set(buttons.map(x=>x.y)).size===1,
        buttonsFit:buttons.every(x=>x.left>=box.left && x.right<=box.right),
        noOverflow:body.scrollWidth<=body.clientWidth+1,
        left:box.left,right:box.right};
    });
    for (const theme of (width===320 ? ['dark'] : ['dark','light'])) {
      if(await root.getAttribute('data-theme')!==theme) await page.locator('#theme-toggle').click();
      await expect(root).toHaveAttribute('data-theme',theme);
      await page.locator('[data-open-sheet="c1"]').click();
      await page.locator('[data-workspace-page="skills"]').click();
      await page.locator('[data-workspace-detail="skills"]').click();
      await expect(dialog).toHaveClass(/character-dialog/);
      await expect(dialog.getByRole('heading',{name:'Skills & Auto-Combo'})).toBeVisible();
      const initial=await measure();
      expect(initial).toMatchObject({oneRow:true,buttonsFit:true,noOverflow:true});
      expect(initial.left).toBeGreaterThanOrEqual(0);
      expect(initial.right).toBeLessThanOrEqual(width);
      const art=dialog.locator('.sheet-skill-identity .skill-icon-art img');
      await expect.poll(()=>art.evaluate(img=>img.complete && img.naturalWidth>0)).toBe(true);
      expect(await art.evaluate(img=>{
        const image=img.getBoundingClientRect(), tile=img.parentElement.getBoundingClientRect();
        return image.left>=tile.left && image.top>=tile.top && image.right<=tile.right && image.bottom<=tile.bottom;
      })).toBe(true);
      await expect(dialog.locator('.is-six .combo-slot-card')).toHaveCount(6);
      await expect(dialog.locator('.is-buff-grid .combo-slot-card')).toHaveCount(4);
      const slot=dialog.getByRole('button',{name:'Choose skill for Combo Slot 2'});
      await slot.click();
      await expect(dialog.locator('.slot-picker-tray')).toContainText('Assign to Combo Slot #2');
      await expect(dialog.locator('.slot-picker-option')).not.toHaveCount(0);
      await dialog.locator('.slot-picker-tray').getByRole('button',{name:'Close'}).click();
      await expect(dialog.locator('.slot-picker-tray')).toHaveCount(0);
      const nav=dialog.getByRole('navigation',{name:'Character pages'});
      for (const [name,selector] of [['Overview','.sheet-vitals'],['Equipment','.gear-sheet'],['Stats','.attribute-rows'],['Job Path','#job-form'],['Skills','.sheet-skill-lead']]) {
        const tab=nav.getByRole('button',{name,exact:true});
        await tab.click();
        await expect(tab).toHaveAttribute('aria-current','page');
        await expect(tab).toBeFocused();
        await expect(dialog.locator(selector)).toBeVisible();
        expect(await measure()).toEqual(initial);
      }
      const panel=dialog.locator('.sheet-page');
      await panel.evaluate(el=>el.scrollTop=el.scrollHeight);
      expect(await panel.evaluate(el=>el.scrollTop)).toBeGreaterThan(0);
      expect((await measure()).navY).toBe(initial.navY);
      await panel.evaluate(el=>el.scrollTop=0);
      await page.screenshot({path:`artifacts/character-skills-${theme}-${width}.png`,animations:'disabled'});
      await dialog.getByRole('button',{name:'Close dialog'}).click();
      await expect(dialog).toBeHidden();
    }
  });
}
