import { test, expect } from '@playwright/test';
import { createGame } from '../../src/sim.js';
import { encodeSave } from '../../src/persistence.js';
import { MONSTERS, PLACED_MONSTERS, PLACED_CARDS } from '../../src/data.js';

for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
  test(`staged mobs stay unloaded and hidden; carry-over UI works at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize(viewport);
    const errors = [], textures = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => {
      if (/\/assets\/mobs\/.*\.(webp|png)$/.test(new URL(request.url()).pathname)) textures.push(new URL(request.url()).pathname);
    });
    await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden({ timeout: 20000 });
    expect([...new Set(textures)].sort()).toEqual(['zombie','skeleton','phreeoni','scorpion','peco','poring','fabre','willow','baphomet'].map(id => `/assets/mobs/${MONSTERS[id].sprite}.webp`).sort());
    await expect(page.locator('.camp-card [data-action="merchant"]')).toHaveCount(0);
    await expect(page.locator('#adventurer-workspace')).toHaveCount(0);
    await expect(page.locator('[data-action="recover"]')).toContainText('Recover at camp');
    await page.locator('#book-button').click();
    await expect(page.locator('#modal')).toContainText(`Monsters · 0 / ${PLACED_MONSTERS.length}`);
    await expect(page.locator('#modal')).toContainText(`Cards · 0 / ${PLACED_CARDS.length}`);
    await expect(page.locator('#modal')).not.toContainText('Hornet');
    await page.locator('#modal-close').click();
    await page.locator('[data-command-tab="party"]').click();
    await expect(page.locator('#pane-party #party-overview')).toHaveCount(1);
    await expect(page.locator('#detail-stack #party-overview')).toHaveCount(0);
    await page.getByRole('button', { name: 'New party', exact: true }).click();
    await page.locator('#party-name').fill('Roster scouts');
    await page.locator('input[name="member"][value="c1"]').check();
    await page.locator('input[name="member"][value="c2"]').check();
    await page.getByRole('button', { name: 'Form party' }).click();
    await expect(page.locator('#party-overview')).toContainText('Roster scouts');
    await page.screenshot({ path: `artifacts/roster-${viewport.width}.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
    expect(new Set(textures).size).toBe(9);
  });
}

test('auto potions replace healing tactics for every class and roster context-menu opens the sheet', async ({ page }) => {
  const state = createGame();
  Object.assign(state.characters[0], { job: 'assassin', level: 30, jobLevel: 20 });
  Object.assign(state.characters[1], { job: 'acolyte', level: 30, jobLevel: 20 });
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(state));
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({ timeout: 20000 });
  await page.locator('#roster [data-character="c1"]').click();
  await page.locator('[data-command-tab="party"]').click();
  await expect(page.locator('#inspector [data-tactics-key="healAt"]')).toHaveCount(0);
  await page.locator('#roster [data-character="c2"]').click();
  await expect(page.locator('#inspector [data-tactics-key="healAt"]')).toHaveCount(0);
  await expect(page.locator('#inspector [data-tactics-key="spPotionAt"]')).toHaveCount(1);
  await page.locator('#roster [data-character="c2"]').click({ button: 'right' });
  await expect(page.locator('#adventurer-panel')).toBeVisible();
  await expect(page.locator('#workspace-tabs')).toContainText('Overview');
  expect(errors).toEqual([]);
});
