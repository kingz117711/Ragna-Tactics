import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, viewport: {width:390,height:844} });

test('a touch preview decodes original combat audio and Settings persists mute', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.__audioStarts = [];
    AudioBufferSourceNode.prototype.start = function (...params) {
      window.__audioStarts.push(this.buffer?.duration);
      return start.apply(this, params);
    };
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?skip-login=1&fx-preview=1');
  await expect(page.locator('#fx-playtest')).toBeVisible();
  await page.getByRole('combobox', {name:'Original skill effect'}).selectOption('heal');
  await page.getByRole('button', {name:'Play effect'}).tap();
  // Match the decoded original durations, not just that a new sound fired.
  await expect.poll(() => page.evaluate(() => window.__audioStarts.some(d => d > 1.34 && d < 1.36))).toBe(true);
  await page.getByRole('button', {name:'Play normal attack'}).tap();
  await expect.poll(() => page.evaluate(() => window.__audioStarts.some(d => d > .235 && d < .245)
    && window.__audioStarts.some(d => d > .55 && d < .57))).toBe(true);

  await page.locator('#settings-button').tap();
  await expect(page.getByLabel('Sound effects volume')).toHaveValue('35');
  await page.getByLabel('Mute combat sound effects').check();
  expect(await page.evaluate(async () => {
    const { combatAudio } = await import('/src/ro-combat-audio.js');
    return await combatAudio.play('heal');
  })).toBe(false);
  await page.reload();
  await page.locator('#settings-button').tap();
  await expect(page.getByLabel('Mute combat sound effects')).toBeChecked();
  expect(errors).toEqual([]);
});

test('the phone gallery plays the verified Gospel intro without inventing artwork', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.__gospelStarts = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.__gospelStarts.push(this.buffer?.duration);
      return start.apply(this,args);
    };
  });
  await page.goto('/?skip-login=1&fx-preview=1');
  const menu = page.getByRole('combobox', {name:'Original skill effect'});
  await expect(menu.locator('option[value="gospel"]')).toHaveText(/Gospel.*sound only/);
  await menu.selectOption('gospel');
  await page.getByRole('button',{name:'Play effect'}).tap();
  await expect(page.locator('#fx-playtest-caption')).toContainText('no verified artwork yet');
  await expect.poll(() => page.evaluate(() => window.__gospelStarts.some(d=>Math.abs(d-3.2)<.02))).toBe(true);
});
