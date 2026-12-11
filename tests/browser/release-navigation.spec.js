import {test, expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave, SAVE_KEY} from '../../src/persistence.js';

for (const width of [1440, 390]) {
  test(`player menu opens the current Bag, Atlas and Wardrobe and keeps a look after reload at ${width}px`, async ({page}) => {
    test.setTimeout(110_000);
    page.setDefaultTimeout(12_000);
    await page.setViewportSize({width, height: width === 390 ? 844 : 950});
    await page.emulateMedia({reducedMotion: 'reduce'});
    const state = createGame(251);
    Object.assign(state.characters[0], {job: 'priest', sex: 'f', level: 50});
    await page.addInitScript(({key, raw}) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, raw);
    }, {key: SAVE_KEY, raw: encodeSave(state)});

    const boot = async () => await expect(page.locator('#loading')).toBeHidden({timeout: 30_000});
    await page.goto('/?skip-login=1&tavern-preview=1', {waitUntil: 'domcontentloaded'});
    await boot();
    const nav = page.locator('#field-hud-nav');
    const modal = page.locator('#modal');
    const close = async () => {
      await page.keyboard.press('Escape');
      await expect(modal).toBeHidden();
    };

    await expect(page.locator('.topbar .legacy-hud')).toBeHidden();
    await nav.getByRole('button', {name: 'Bag', exact: true}).click();
    await expect(modal.getByRole('heading', {name: 'Personal Bag', exact: true})).toBeVisible();
    await expect(modal.getByRole('navigation', {name: 'Bag sections'}).getByRole('button', {name: 'Supplies', exact: true})).toBeVisible();
    await expect(modal.locator('[data-bag-inspect]').first()).toBeVisible();
    await close();
    await nav.getByRole('button', {name: 'World', exact: true}).click();
    const world = modal.getByRole('navigation', {name: 'World sections'});
    await world.getByRole('button', {name: 'Atlas', exact: true}).click();
    await expect(modal.getByRole('heading', {name: 'World atlas', exact: true})).toBeVisible();
    await expect(modal.locator('#atlas-search')).toBeVisible();
    await close();

    const wardrobe = async () => {
      await nav.getByRole('button', {name: 'Tavern', exact: true}).click();
      await page.getByRole('button', {name: 'Wardrobe', exact: true}).click();
      await expect(modal.getByRole('heading', {name: 'Wardrobe', exact: true})).toBeVisible();
      await expect(modal.locator('[data-look-name]')).toContainText('Priest');
    };
    await wardrobe();
    const tabs = modal.getByRole('group', {name: 'Accessory slot'});
    for (const [slot, minimum] of [['Head', 28], ['Face', 22], ['Mouth', 22], ['Back', 26]]) {
      await tabs.getByRole('button', {name: slot, exact: true}).click();
      const buttons = modal.locator('[data-piece-grid]').getByRole('button');
      await expect.poll(() => buttons.count()).toBeGreaterThanOrEqual(minimum + 1); // Includes None.
    }
    const charcoal = modal.getByRole('button', {name: 'Solid Charcoal', exact: true});
    await charcoal.click();
    await modal.getByRole('button', {name: 'Apply look', exact: true}).click();
    await expect(modal.locator('[data-look-status]')).toContainText('Look saved');
    await page.reload({waitUntil: 'domcontentloaded'});
    await boot();
    await wardrobe();
    await expect(charcoal).toHaveAttribute('aria-pressed', 'true');
  });
}
