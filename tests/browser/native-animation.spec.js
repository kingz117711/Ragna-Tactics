import { test, expect } from '@playwright/test';

test('native class bodies, attached heads and weapon overlays render in every direction', async ({ page }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({ timeout: 30000 });
  const result = await page.evaluate(async () => {
    const { Sprites } = await import('/src/sprites.js');
    const { JOBS } = await import('/src/data.js');
    const sprites = new Sprites(); await sprites.init();
    const canvas = document.createElement('canvas'); canvas.width = 200; canvas.height = 200;
    const ctx = canvas.getContext('2d'); ctx.translate(100, 130);
    let rendered = 0, overlays = 0;
    for (const [job, data] of Object.entries(JOBS)) for (const sex of ['m', 'f']) {
      const c = { job, sex, gear:{}, direction:0 };
      const family = sprites.weaponChoice(c, data.native);
      if (family) { await sprites.weapon(data.native, sex, family); overlays++; }
      for (let direction = 0; direction < 8; direction++) {
        c.direction = direction;
        for (const stance of ['idle', 'walk', 'attack']) {
          if (!sprites.hero(ctx, c, 250, stance, direction)) throw new Error(`${job}/${sex}/${stance}/${direction} missing`);
          rendered++;
        }
      }
    }
    return { rendered, overlays };
  });
  expect(result.rendered).toBeGreaterThan(2000);
  expect(result.overlays).toBeGreaterThan(60);
  expect(errors).toEqual([]);
});
