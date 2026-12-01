import { test, expect } from '@playwright/test';
import { createGame, command } from '../../src/sim.js';
import { encodeSave } from '../../src/persistence.js';

for (const viewport of [{width:1440,height:1000}, {width:390,height:844}]) {
  test(`auto-battle configuration and skill shortcut work at ${viewport.width}px`, async ({page}) => {
    const state=createGame();
    command(state,{type:'deploy',ids:['c1'],mapId:'meadow'});
    await page.setViewportSize(viewport);
    await page.addInitScript(raw => { if (!sessionStorage.getItem('auto-seeded')) { localStorage.setItem('ragna-tactics:save:v1',raw); sessionStorage.setItem('auto-seeded','1'); } }, encodeSave(state));
    const errors=[]; page.on('pageerror', e=>errors.push(e.message));
    await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    await page.locator('#roster [data-character="c1"]').click();
    await expect(page.locator('[data-tactic]')).toHaveCount(0);
    await expect(page.locator('[data-hotbar]')).toHaveCount(0);
    await page.locator('#auto-battle').click();
    await expect(page.locator('#modal')).toContainText('All monsters');
    await page.locator('input[name="auto-target"][value="fabre"]').check();
    await page.locator('#auto-range').fill('18');
    await expect(page.locator('#auto-range-output')).toHaveText('18 units');
    await page.locator('#auto-whole-map').check(); await expect(page.locator('#auto-range')).toBeDisabled();
    await page.screenshot({path:`artifacts/auto-battle-${viewport.width}.png`, animations:'disabled'});
    await page.locator('[data-auto-apply]').click();
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0]);
    await expect.poll(async()=> (await read()).autoBattle).toEqual({enabled:true,target:'fabre',radius:18,wholeMap:true});
    await page.locator('#auto-battle').click(); await page.locator('#auto-enabled').uncheck(); await page.locator('[data-auto-apply]').click();
    await expect(page.locator('#auto-battle-status')).toHaveText('OFF');
    await page.locator('[data-action="auto-skills"]').click();
    await expect(page.locator('#modal')).toContainText('Auto-Cast Combo Priority');
    await page.locator('#modal-close').click();
    await page.locator('[data-command-tab="party"]').click();
    await expect(page.locator('#tactic-select, #assignment-select, [data-tactics-key="retreatAt"]')).toHaveCount(0);
    await page.locator('summary', {hasText:'Auto potions'}).click();
    await expect(page.locator('[data-tactics-key="potionAt"]')).toBeVisible();
    await expect(page.locator('[data-tactics-key="spPotionAt"]')).toBeVisible();
    await page.locator('[data-tactics-key="spPotionAt"]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-tactics-key="spPotionAt"]')).toBeInViewport();
    await page.screenshot({path:`artifacts/auto-potions-${viewport.width}.png`, animations:'disabled'});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.reload(); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    await expect.poll(async()=> (await read()).autoBattle).toEqual({enabled:false,target:'fabre',radius:18,wholeMap:true});
    expect(errors).toEqual([]);
  });
}
