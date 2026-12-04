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

test('the phone gallery plays the verified Gospel intro alongside verified source artwork', async ({ page }) => {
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
  await expect(menu.locator('option[value="gospel"]')).toHaveText(/Gospel/);
  await menu.selectOption('gospel');
  await page.getByRole('button',{name:'Play effect'}).tap();
  await expect.poll(() => page.evaluate(() => window.__gospelStarts.some(d=>Math.abs(d-3.2)<.02))).toBe(true);
});

test('the FX preview plays verified Thief clips and Double Strafe bow impacts at distinct times', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.__correctedStarts = [];
    AudioBufferSourceNode.prototype.start = function (when, ...args) {
      window.__correctedStarts.push([this.buffer?.duration, when]);
      return start.call(this, when, ...args);
    };
  });
  await page.goto('/?skip-login=1&fx-preview=1');
  const menu = page.getByRole('combobox', {name:'Original skill effect'});
  async function play(id, duration) {
    await menu.selectOption(id);
    await page.getByRole('button',{name:'Play effect'}).tap();
    await expect.poll(() => page.evaluate(sec => window.__correctedStarts.some(([d])=>Math.abs(d-sec)<.004),duration)).toBe(true);
  }
  await play('envenom',.917);
  await play('hiding',.777);
  await expect.poll(() => page.evaluate(async () => (await import('/src/ro-combat-audio.js')).combatAudio.active)).toBe(0);
  await play('double_strafe',.319);
  const arrows = await page.evaluate(() => window.__correctedStarts.filter(([d])=>Math.abs(d-.299)<.004).map(([,when])=>when));
  expect(arrows).toHaveLength(2);
  expect(arrows[1]-arrows[0]).toBeCloseTo(.20,2);
});

test('the touch preview starts original Acolyte buff samples once at their faster playback rates', async ({ page }) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.__acolyteStarts = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.__acolyteStarts.push([this.buffer?.duration,this.playbackRate.value]);
      return start.apply(this,args);
    };
  });
  await page.goto('/?skip-login=1&fx-preview=1');
  const menu = page.getByRole('combobox', {name:'Original skill effect'});
  for (const id of ['blessing','angelus']) {
    await menu.selectOption(id);
    await page.getByRole('button',{name:'Play effect'}).tap();
  }
  await expect.poll(() => page.evaluate(() => window.__acolyteStarts)).toHaveLength(2);
  const buffers = await page.evaluate(() => window.__acolyteStarts.sort((a,b)=>a[0]-b[0]));
  expect(buffers[0][0]).toBeCloseTo(1.498,2);
  expect(buffers[0][1]).toBeCloseTo(1.25,2);
  expect(buffers[1][0]).toBeCloseTo(3.872,2);
  expect(buffers[1][1]).toBeCloseTo(1.45,2);
});
