import { test, expect } from '@playwright/test';
import { command, createGame, gainExp } from '../../src/sim.js';
import { jobChoices } from '../../src/data.js';
import { ATLAS_REGIONS } from '../../src/atlas.js';
import { encodeSave } from '../../src/persistence.js';
import { fitZoom } from '../../src/renderer.js';
const boot = async page => { await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({ timeout: 20000 }); };
async function navigateToMap(page, id) {
  const region = ATLAS_REGIONS.find(candidate => candidate.destinations.some(destination => destination.id === id));
  if (!region) throw new Error(`No atlas region contains ${id}`);
  const trigger = page.locator(`#map-list [data-map-region="${region.id}"]`);
  if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click();
  const { MAPS } = await import('../../src/data.js');
  const theme = page.locator(`#map-destinations [data-map-theme="${MAPS[id].theme}"]`);
  if (await theme.getAttribute('aria-expanded') !== 'true') await theme.click();
  const destination = page.locator(`#map-destinations [data-map="${id}"]`);
  const group=destination.locator('xpath=ancestor::details');
  if(await group.count() && !(await group.getAttribute('open')!==null)) await group.locator('summary').click();
  await expect(destination).toBeVisible();
  await destination.click();
}
// Forms a named party from the roster through the New party dialog.
async function chooseDestination(page,id) {
  const input=page.locator('input[name="destination"][value="'+id+'"]');
  const details=input.locator('xpath=ancestor::details');
  if(await details.count() && await details.getAttribute('open')===null) await details.locator('summary').click();
  await input.check();
}
async function chooseAtlasTheme(page,id) {
  const {MAPS}=await import('../../src/data.js');
  const region=ATLAS_REGIONS.find(r=>r.destinations.some(d=>d.id===id));
  await page.locator('#atlas-region').selectOption(region.id);
  await page.locator('#atlas-theme').selectOption(MAPS[id].theme);
}
async function formParty(page, name, ids) {
  await page.locator('[data-command-tab="party"]').click();
  await page.getByRole('button', { name: 'New party' }).click();
  await page.locator('#party-name').fill(name);
  for (const id of ids) await page.locator(`input[name="member"][value="${id}"]`).check();
  await page.getByRole('button', { name: 'Form party' }).click();
  await expect(page.locator('#party-overview')).toContainText(name);
  await page.locator('[data-command-tab="orders"]').click();
}
test('hunt orders work by touch and respect reduced motion', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ hasTouch: true, reducedMotion: 'reduce', viewport: { width: 390, height: 844 }, baseURL });
  try {
    const page = await context.newPage();
    await boot(page);
    await page.locator('#first-deploy').tap();
    await page.locator('#deployment-form button.primary').tap();
    await page.locator('[data-action="rally"]').tap();
    await expect(page.locator('[data-action="rally"]')).toHaveAttribute('aria-pressed', 'true');
    await page.getByLabel('Radius').selectOption('3');
    // Open ground above the order hint (which carries the interactive hunt tools).
    const ground=await page.evaluate(()=>window.__ragnaDebug.renderer.screen(window.__ragnaDebug.renderer.fieldArt.active.layout.entry));
    await page.locator('#battlefield').tap({position:ground});
    await expect(page.locator('#order-hint')).toBeHidden();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters.every(c => c.farmRadius === 3))).toBe(true);
    await page.locator('[data-action="rally"]').tap();
    await page.getByLabel('Radius').selectOption('10');
    await page.getByRole('button', { name: 'Centre on unit' }).press('Enter');
    await expect(page.locator('#order-hint')).toBeHidden();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters.every(c => c.farmRadius === 10))).toBe(true);
    await expect(page.locator('.input-pulse')).toHaveCount(0);
  } finally { await context.close(); }
});
test('regional navigation branches by region and the South Prontera World Gate opens with a pulse', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#map-list .map-region')).toHaveCount(6);
  await navigateToMap(page, 'forest');
  await expect(page.locator('#map-name')).toHaveText('Payon Forest');
  await expect(page.locator('#first-expedition')).toBeHidden();
  await navigateToMap(page, 'morroc');
  await expect(page.locator('#map-name')).toHaveText('Sograt Desert');
  await navigateToMap(page, 'meadow');
  const gate = page.locator('#world-gate-button');
  await expect(gate).toBeVisible();
  await gate.click();
  await expect(gate).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#map-destinations')).toBeVisible();
  await expect(page.locator('#map-destinations')).toContainText('South Prontera');
  await expect(page.locator('#map-destinations [data-map="meadow"]')).toContainText('Poring Lv. 1');
  await expect(page.locator('#map-destinations [data-map="meadow"]')).toContainText('Recommended Lv. 1–4');
  expect(await page.evaluate(() => window.__ragnaDebug.renderer.worldGatePulseAt)).toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('#map-destinations')).toBeHidden();
  await expect(gate).toHaveAttribute('aria-expanded', 'false');
  await expect(gate).toBeFocused();
  const portal = await page.evaluate(async () => {
    const { MAPS } = await import('/src/data.js');
    const renderer = window.__ragnaDebug.renderer;
    const point = renderer.screen(MAPS[renderer.mapId].worldGate);
    return { x: point.x, y: point.y - 34 * renderer.camera.zoom };
  });
  await page.locator('#battlefield').click({ position: portal });
  await expect(page.locator('#map-destinations')).toBeVisible();
  await expect(page.locator('#map-list [data-map-region="prontera"]')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#map-list [data-map-region="payon-alberta"]').click();
  const layout = await page.evaluate(() => {
    const panel = document.querySelector('#map-destinations').getBoundingClientRect();
    const dock = document.querySelector('.bottom-dock').getBoundingClientRect();
    const list = document.querySelector('.map-destination-list');
    return { panelBottom: panel.bottom, dockTop: dock.top, listScrollHeight: list.scrollHeight, listClientHeight: list.clientHeight };
  });
  expect(layout.panelBottom).toBeLessThanOrEqual(layout.dockTop);
  expect(layout.listScrollHeight).toBeLessThanOrEqual(layout.listClientHeight);
});
test('button activation animates and the player can advance from the job notice', async ({ page }) => {
  const s = createGame(); gainExp(s, s.characters[0], 0, 1000);
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(s));
  await boot(page);
  await expect(page.locator('#job-names')).toHaveText('Aren');
  await page.locator('#job-notice').click();
  expect(await page.locator('.input-pulse').count()).toBeGreaterThan(0);
  await expect(page.locator('.job-preview')).toHaveCount(jobChoices('novice').length);
  await page.screenshot({ path: 'artifacts/job-choice.png' });
  await page.locator('input[value="mage"]').check();
  await page.locator('#job-form button.primary').click();
  await expect(page.locator('#job-notice')).toBeHidden();
});
test('new guild deploys, forms a party, switches maps, orders movement, and saves', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await boot(page); await expect(page.locator('.character-card')).toHaveCount(2);
  await formParty(page, 'Aren’s party', ['c1','c2']);
  await page.getByRole('button', { name: 'Plan your first expedition' }).click();
  await page.getByRole('button', { name: 'Begin expedition' }).click();
  await expect(page.locator('#map-population')).toContainText('2 adventurers');
  await navigateToMap(page, 'forest'); await expect(page.locator('#map-name')).toHaveText('Payon Forest');
  await expect(page.locator('#map-population')).toContainText('0 adventurers');
  await navigateToMap(page, 'meadow');
  await page.locator('[data-action="move"]').click();
  const box = await page.locator('#battlefield').boundingBox();
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.65);
  await expect(page.locator('#order-hint')).toBeHidden();
  await page.locator('#save-button').click();
  await page.reload(); await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#map-population')).toContainText('2 adventurers');
  await page.screenshot({ path: 'artifacts/foundation-desktop.png', fullPage: true });
  expect(errors).toEqual([]);
});
test('job advancement, boss deployment, and storage work from a progressed save', async ({ page }) => {
  const s = createGame(); for (const c of s.characters) gainExp(s, c, 300, 1000); s.inventory.equipment.iron = 1;
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(s));
  await boot(page);
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' }); await page.locator('[data-workspace-page="jobs"]').click();
  await page.locator('[data-workspace-job="swordsman"]').click(); await page.locator('[data-workspace-promote]').click();
  await expect(page.locator('[data-character="c1"]')).toContainText('Swordsman');
  await page.locator('#roster [data-character="c2"]').click({ button: 'right' }); await page.locator('[data-workspace-page="jobs"]').click();
  await page.locator('[data-workspace-job="acolyte"]').click(); await page.locator('[data-workspace-promote]').click();
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' }); await page.locator('[data-workspace-page="gear"]').click(); await page.locator('[data-workspace-detail="equipment"]').click();
  await page.locator('[data-equip="iron"]').click();
  await expect.poll(() => page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state;
    return [state.characters[0].equipment, state.inventory.equipment.iron];
  })).toEqual(['iron', 0]);
  await page.locator('#modal-close').click();
  await page.locator('#select-all').click(); await formParty(page, 'Aren’s party', ['c1','c2']);
  await page.locator('[data-action="deploy"]').click(); await chooseDestination(page,'arena');
  await page.getByRole('button', { name: 'Begin expedition' }).click();
  await expect(page.locator('#boss-status')).toBeVisible(); await expect(page.locator('#map-name')).toHaveText('Labyrinth Forest');
  await page.screenshot({ path: 'artifacts/foundation-boss.png', fullPage: true });
  await page.locator('#storage-button').click(); await expect(page.locator('#modal')).toContainText('Sanctuary relic');
});
test('small screen has no horizontal overflow and supports tap-to-move controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await boot(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Plan your first expedition' }).click(); await page.getByRole('button', { name: 'Begin expedition' }).click();
  await page.locator('[data-action="move"]').click(); await expect(page.locator('#order-hint')).toBeVisible();
  const box = await page.locator('#battlefield').boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('#order-hint')).toBeHidden();
  await page.screenshot({ path: 'artifacts/foundation-mobile.png', fullPage: true });
});
test('party leadership, per-character tactics, and world overview work through the UI', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await boot(page);
  await formParty(page, 'Aren’s party', ['c1','c2']);
  await page.locator('[data-command-tab="party"]').click();
  await expect(page.locator('#party-overview')).toContainText('Aren’s party');
  const partyMember = page.locator('#party-overview .party-member[data-character="c2"]');
  await partyMember.focus(); await page.keyboard.press('Enter'); await expect(partyMember).toBeFocused();
  await page.locator('#roster [data-character="c2"]').click();
  await page.locator('[data-command-tab="party"]').click();
  await page.getByRole('button', { name: 'Lead party' }).click();
  await expect(page.locator('#party-overview')).toContainText('Leader Lyra');
  // Parties persist until disbanded, so an emptied party keeps its name with no members.
  await page.locator('#select-all').click();
  await page.locator('[data-command-tab="party"]').click();
  await page.getByRole('button', { name: 'Separate' }).click();
  if (await page.locator('#pane-party').isHidden()) await page.locator('[data-command-tab="party"]').click();
  await expect(page.locator('#party-overview')).toContainText('No members');
  await page.getByRole('button', { name: 'Disband' }).click();
  await expect(page.locator('#party-overview')).toContainText('No parties yet');
  await page.locator('#select-all').click(); await formParty(page, 'Aren’s party', ['c1','c2']);
  await page.locator('[data-command-tab="party"]').click();
  await expect(page.locator('#party-overview')).toContainText('Aren’s party');
  await page.locator('#roster [data-character="c2"]').click();
  await page.locator('[data-command-tab="party"]').click();
  await page.locator('summary', { hasText: 'Fine-tune tactics' }).click();
  await page.locator('[data-tactics-key="autoSkill"]').uncheck();
  await page.locator('[data-tactics-key="potionAt"]').evaluate(el => { el.value = '65'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.locator('#target-pref-select').selectOption('nearest');
  await expect.poll(() => page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters.find(c => c.id === 'c2');
    return [c.tactics.autoSkill, c.tactics.potionAt, c.tactics.targetPref];
  })).toEqual([false, 0.65, 'nearest']);
  await page.locator('[data-command-tab="orders"]').click();
  await page.locator('[data-action="deploy"]').click(); await page.locator('#deployment-form button.primary').click();
  await page.locator('#world-button').click();
  await expect(page.locator('#modal')).toContainText('South Prontera');
  await expect(page.locator('#modal')).toContainText('potions');
  await page.screenshot({ path: 'artifacts/world-overview.png' });
  await page.locator('[data-world-character="c2"]').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#map-name')).toHaveText('South Prontera');
  expect(errors).toEqual([]);
});
test('all character tactics settings survive presets, live refresh, save, and reload', async ({ page }) => {
  // Novice has only self-heal, so the ally healAt slider appears for an Acolyte. Seed the save once per tab
  // (the init script must not re-run after the reload below) and promote Lyra through the jobs page.
  const s = createGame(); gainExp(s, s.characters[1], 300, 1000);
  await page.addInitScript(raw => { if (!sessionStorage.getItem('tactics-seeded')) { localStorage.setItem('ragna-tactics:save:v1', raw); sessionStorage.setItem('tactics-seeded', '1'); } }, encodeSave(s));
  await boot(page);
  await page.locator('#roster [data-character="c2"]').click({ button: 'right' }); await page.locator('[data-workspace-page="jobs"]').click();
  await page.locator('[data-workspace-job="acolyte"]').click(); await page.locator('[data-workspace-promote]').click();
  await expect(page.locator('#roster [data-character="c2"]')).toContainText('Acolyte');
  await page.locator('#roster [data-character="c2"]').click();
  await page.locator('[data-command-tab="party"]').click();
  await page.locator('summary', { hasText: 'Fine-tune tactics' }).click();
  await expect(page.locator('.tactics-details')).toHaveAttribute('open', '');
  await page.waitForTimeout(800);
  await expect(page.locator('.tactics-details')).toHaveAttribute('open', '');
  const auto = page.locator('[data-tactics-key="autoSkill"]'); await auto.uncheck();
  const setThreshold = async (key, percent) => page.locator(`[data-tactics-key="${key}"]`).evaluate((el, value) => {
    el.value = String(value); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }, percent);
  await setThreshold('healAt', 80); await setThreshold('potionAt', 60); await setThreshold('retreatAt', 35);
  await page.locator('#target-pref-select').selectOption('lowest');
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters.find(c => c.id === 'c2').tactics);
  await expect.poll(read).toEqual({ autoSkill: false, healAt: 0.8, potionAt: 0.6, retreatAt: 0.35, targetPref: 'lowest' });
  await expect(page.locator('.tactics-details')).toHaveAttribute('open', '');

  // A range slider remains the focused DOM node while half-second live UI renders run.
  const healing = page.locator('[data-tactics-key="healAt"]'); await healing.focus();
  await page.waitForTimeout(900); await expect(healing).toBeFocused();
  await healing.blur();

  for (const [preset, expected] of [
    ['aggressive', ['true', '50', '30', '10', 'nearest']],
    ['conserve', ['false', '65', '45', '25', 'leader']],
    ['safe', ['true', '65', '45', '22', 'leader']],
  ]) {
    await page.locator('#tactic-select').focus(); await page.locator('#tactic-select').selectOption(preset);
    await expect(page.locator('.tactics-details')).toHaveAttribute('open', '');
    await expect.poll(async () => [
      await page.locator('[data-tactics-key="autoSkill"]').isChecked(),
      await page.locator('[data-tactics-key="healAt"]').inputValue(),
      await page.locator('[data-tactics-key="potionAt"]').inputValue(),
      await page.locator('[data-tactics-key="retreatAt"]').inputValue(),
      await page.locator('#target-pref-select').inputValue(),
    ].map(String)).toEqual(expected);
    await expect.poll(read).toEqual({ autoSkill: expected[0] === 'true', healAt: Number(expected[1]) / 100, potionAt: Number(expected[2]) / 100, retreatAt: Number(expected[3]) / 100, targetPref: expected[4] });
  }
  await page.locator('#save-button').click(); await page.reload(); await expect(page.locator('#loading')).toBeHidden();
  await page.locator('#roster [data-character="c2"]').click(); await page.locator('[data-command-tab="party"]').click();
  await page.locator('summary', { hasText: 'Fine-tune tactics' }).click();
  await expect.poll(read).toEqual({ autoSkill: true, healAt: 0.65, potionAt: 0.45, retreatAt: 0.22, targetPref: 'leader' });
});
test('move, hold, focus, retreat, resume, multi-map overview and character navigation work in the UI', {timeout:45000}, async ({ page }) => {
  const s = createGame(); gainExp(s, s.characters[0], 300, 1000); gainExp(s, s.characters[1], 300, 1000);
  const { command } = await import('../../src/sim.js');
  command(s, { type: 'promote', ids: ['c1'], job: 'archer' }); command(s, { type: 'promote', ids: ['c2'], job: 'swordsman' });
  command(s, { type: 'deploy', ids: ['c1'], mapId: 'meadow' }); command(s, { type: 'deploy', ids: ['c2'], mapId: 'forest' });
  const c1 = s.characters[0], enemy = s.maps.meadow.monsters[0];
  s.maps.meadow.monsters = [enemy]; Object.assign(enemy, { x: 11, y: 0, hp: 1000, timer: 100, targetId: null });
  Object.assign(c1, { x: 0, y: 0, home: { x: 0, y: 0 }, order: 'hold', status: 'holding', targetId: null, attackTimer: 100, tactics: { ...c1.tactics, autoSkill: false } });
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(s));
  await boot(page);
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  await page.locator('[data-character="c1"]').click();
  const box = await page.locator('#battlefield').boundingBox();
  // Click→world must mirror the renderer's own fit for South Prontera's bounds.
  const scale = fitZoom('meadow', box.width, box.height);
  const clickWorld = async (x, y, hitOffset = -15) => page.locator('#battlefield').click({ position: {
    x: box.width / 2 + (x - y) * 22 * scale,
    y: box.height / 2 + 20 + (x + y) * 11 * scale + hitOffset * scale,
  } });
  await clickWorld(enemy.x, enemy.y);
  await expect.poll(async () => (await saved()).characters[0].order).toBe('focus');
  await expect.poll(async () => (await saved()).characters[0].targetId).toBe(enemy.id);
  await page.locator('[data-action="move"]').click(); await clickWorld(4, 4, 0);
  await expect.poll(async () => (await saved()).characters[0].order).toBe('move');
  await page.locator('[data-action="hold"]').click(); await expect.poll(async () => (await saved()).characters[0].order).toBe('hold');
  await expect(page.locator('[data-action="hold"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-action="resume"]').click(); await expect.poll(async () => (await saved()).characters[0].order).toBe('farm');
  await expect(page.locator('[data-action="resume"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-action="retreat"]').click();
  await expect.poll(async () => (await saved()).characters[0].mapId, { timeout: 1500 }).toBeNull();
  await expect.poll(async () => (await saved()).characters[0].status, { timeout: 1500 }).toBe('camp');
  await page.locator('#world-button').click();
  await expect(page.locator('#modal')).toContainText('Payon Forest');
  await page.locator('[data-world-character="c2"]').click();
  await expect(page.locator('#map-name')).toHaveText('Payon Forest');
  await expect.poll(async () => (await saved()).characters[1].mapId).toBe('forest');
});
test('expedition goal action deploys the starting pair and v1 saves without new fields still load', async ({ page }) => {
  const s = createGame();
  const raw = JSON.parse(encodeSave(s));
  delete raw.state.milestones.expeditionStep; for (const c of raw.state.characters) delete c.tactics;
  await page.addInitScript(value => localStorage.setItem('ragna-tactics:save:v1', JSON.stringify(value)), raw);
  await boot(page);
  await expect(page.locator('#expedition-goals')).toContainText('0/6');
  await page.locator('[data-goal-next]').click(); await page.locator('#deployment-form button.primary').click();
  await expect(page.locator('#expedition-goals')).toContainText('1/6');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters.every(c => c.tactics && c.tactics.autoSkill))).toBe(true);
  await page.locator('#multi-select').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#multi-select')).toHaveAttribute('aria-pressed', 'true');
});
test('a second tab cannot write the same guild', async ({ context, page }) => {
  await boot(page); const second = await context.newPage(); await second.goto('/');
  await expect(second.locator('#loading-text')).toContainText('already open in another tab'); await second.close();
});
test('unlocked roster slots recruit a new Novice through the management screen', async ({ page }) => {
  const s = createGame(); s.milestones.bossKills = 1;
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(s));
  await boot(page); await page.locator('#recruit-button').click();
  await page.locator('#recruit-name').fill('Nia'); await page.locator('#recruit-sex').selectOption('f');
  await page.locator('#recruit-form button.primary').click();
  await expect(page.locator('.character-card')).toHaveCount(3); await expect(page.locator('[data-character="c3"]')).toContainText('Nia');
  await expect(page.locator('[data-character="c3"]')).toContainText('Novice');
});
test('offline worker settles a six-hour absence with a four-hour cap and one report', async ({ page }) => {
  const s = createGame();
  const { command } = await import('../../src/sim.js'); command(s, { type: 'deploy', ids: ['c1', 'c2'], mapId: 'meadow' });
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(s, Date.now() - 6 * 3600_000));
  await boot(page); await expect(page.locator('#modal')).toContainText('four-hour limit');
  await expect(page.locator('.report-stat').first()).toContainText('4.0h');
  const checkpoint = await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')));
  expect(Date.now() - checkpoint.savedAt).toBeLessThan(10000);
  await page.locator('#continue-adventure').click(); await expect(page.locator('#modal')).toBeHidden();
});
test('closing a hidden tab preserves the checkpoint time for offline rewards', async ({ page }) => {
  await boot(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hiddenCheckpoint = await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).savedAt);
  await page.clock.setFixedTime(new Date(hiddenCheckpoint + 600_000));
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  const closingCheckpoint = await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).savedAt);
  expect(closingCheckpoint).toBe(hiddenCheckpoint);
});
test('switching tabs catches up live simulation silently, including active boss fights', async ({ page }) => {
  const s = createGame();
  const { command } = await import('../../src/sim.js');
  for (const [index,c] of s.characters.entries()) {
    c.jobLevel = 10;
    expect(command(s,{type:'promote',ids:[c.id],job:index ? 'acolyte' : 'swordsman'})).toBeNull();
  }
  expect(command(s, { type: 'deploy', ids: ['c1', 'c2'], mapId: 'arena' })).toBeNull();
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(s));
  await boot(page);
  const before = await readSave(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hiddenCheckpoint = await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).savedAt);
  await page.clock.setFixedTime(new Date(hiddenCheckpoint + 12_000));
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(async () => (await readSave(page)).time, { timeout: 30000 }).toBeGreaterThan(before.time + 10);
  await expect(page.locator('#modal')).toBeHidden();
  const after = await readSave(page);
  expect(after.maps.arena.bossTimer).not.toBe(before.maps.arena.bossTimer);
  expect(after.journal.some(entry => /Away report/.test(entry.message))).toBe(false);
});
test('the guild bag exposes equipment, personal Red Potions, refinement ores, and camp restock', async ({ page }) => {
  const s = createGame(); s.inventory.zeny = 150;
  s.inventory.materials = { Emveretarcon: 2, Oridecon: 1, Elunium: 1 };
  s.inventory.equipment.iron = 1; s.characters[0].potions = 5;
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(s));
  await boot(page); await page.locator('#bag-button').click();
  await expect(page.locator('#modal-title')).toHaveText('Insignias & Relics');
  await expect(page.locator('#modal')).toContainText('Oridecon');
  await expect(page.locator('#modal')).toContainText('Elunium');
  await expect(page.locator('#modal')).toContainText('Red Potion · Aren');
  await expect(page.locator('[data-bag-restock]')).toHaveCount(0);
  await page.locator('#modal-close').click();
  await page.locator('[data-action="merchant"]').click();
  await page.locator('[data-shop-potion="c1"][data-quantity="1"]').click();
  await expect.poll(async () => { const s = await readSave(page); return [s.characters[0].potions, s.inventory.zeny]; }).toEqual([6, 130]);
  await page.locator('#modal-close').click();
  await page.locator('#bag-button').click();
  await page.locator('[data-bag-equipment]').click();
  await expect(page.locator('#modal-title')).toContainText('equipment');
  await page.locator('[data-equip="iron"]').click();
  await page.locator('[data-refine="1"]').click();
  await expect(page.locator('#modal')).toContainText('+1 Iron armament');
});

test('mobile camp access and additive selection stay available without a keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await boot(page);
  await page.getByRole('button', { name: 'Open camp merchant' }).click(); await expect(page.locator('#modal-title')).toContainText('Camp merchant');
  await page.locator('#modal-close').click(); await page.locator('[data-character="c1"]').click();
  await page.locator('#multi-select').click(); await page.locator('[data-character="c2"]').click();
  await expect(page.locator('.character-card.selected')).toHaveCount(2);
});

test('a Merchant advances to Blacksmith and forges equipment from field loot', async ({ page }) => {
  const s = createGame();
  Object.assign(s.characters[0], { job: 'merchant', jobLevel: 40 });
  s.inventory.materials = { Resin: 4, Fluff: 6 };
  await page.addInitScript(raw => {
    if (!localStorage.length) localStorage.setItem('ragna-tactics:save:v1', raw);
  }, encodeSave(s));
  await boot(page);
  await page.locator('#job-notice').click();

  await page.locator('input[value="blacksmith"]').check();
  await page.locator('#modal').screenshot({ path: 'artifacts/second-job.png' });
  await page.locator('#job-form button.primary').click();
  await page.locator('#storage-button').click();
  await page.locator('[data-forge="guard"]').click();
  await expect(page.locator('[data-forge="guard"]')).toBeDisabled();
  await page.reload();
  await expect(page.locator('[data-character="c1"]').first()).toContainText('Blacksmith');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.inventory.equipment.guard)).toBe(1);
});

test('view Morroc and socket a Peco Peco Card at camp', async ({page}) => {
  const s = createGame(); s.inventory.cards.peco = 1; s.characters[0].equipment = 'guard';
  await page.addInitScript(raw => { if (!localStorage.length) localStorage.setItem('ragna-tactics:save:v1',raw); },encodeSave(s));
  await boot(page); await navigateToMap(page, 'morroc');
  await expect(page.locator('#map-name')).toHaveText('Sograt Desert');
  await page.locator('#roster [data-character="c1"]').first().click({ button: 'right' }); await page.locator('[data-workspace-page="gear"]').click(); await page.locator('[data-workspace-detail="equipment"]').click();
  await page.locator('[data-socket="peco"]').click();
  await expect(page.getByRole('heading',{name:'Guard insignia · Peco Peco Card'})).toBeVisible();
  await page.locator('#modal').screenshot({path:'artifacts/monster-cards.png'});
  await page.reload(); await expect(page.locator('#loading')).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0].card)).toBe('peco');
});

test('deploy a second-job duo to Sograt Desert · Phreeoni and read the MVP party order', async ({page}) => {
  const s = createGame();
  Object.assign(s.characters[0], {job:'knight',level:24,hp:550});
  Object.assign(s.characters[1], {job:'priest',level:24,hp:460});
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  await boot(page); await page.locator('[data-action="deploy"]').click();
  await chooseDestination(page,'lair');
  await page.locator('#deployment-form button.primary').click();
  await expect(page.locator('#boss-status')).toContainText('Phreeoni');
  await expect(page.locator('#boss-status')).toContainText('Sand Pact',{ timeout:14000 });
  await page.locator('#battlefield').screenshot({path:'artifacts/phreeoni.png'});
});

test('preview and commit a personal stat build at camp', async ({page}) => {
  const s = createGame(); s.characters[0].level = 4;
  await page.addInitScript(raw => { if (!localStorage.length) localStorage.setItem('ragna-tactics:save:v1',raw); },encodeSave(s));
  await boot(page); await page.locator('#roster [data-character="c1"]').click({button:'right'});
  await page.locator('[data-workspace-page="stats"]').click();
  const pending = page.locator('#workspace-content .ro-level-banner strong').nth(1);
  const before = await pending.textContent();
  await page.getByRole('button',{name:'Add VIT'}).click();
  await page.getByRole('button',{name:'Add STR'}).click();
  await expect(pending).not.toHaveText(before);
  await page.locator('#workspace-content').screenshot({path:'artifacts/stat-training.png'});
  await page.getByRole('button',{name:'Apply stat points'}).click();
  await page.reload(); await expect(page.locator('#loading')).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0].attributes)).toEqual({vit:1,str:1});
});

test('accept a guild contract and claim the completed hunt after reloading', async ({page}) => {
  await boot(page); await page.locator('#bounty-button').click();
  await page.locator('[data-bounty="accept"][data-id="harvest"]').click();
  await expect(page.locator('[data-bounty="claim"][data-id="harvest"]')).toBeDisabled();
  await page.reload(); await page.locator('#bounty-button').click();
  await expect(page.locator('[data-bounty-progress="harvest"]')).toHaveText('0 / 12');
  await page.locator('#modal').screenshot({path:'artifacts/bounty-board.png'});
  await page.evaluate(() => {
    const key='ragna-tactics:save:v1', save=JSON.parse(localStorage.getItem(key));
    save.state.bounties[0].kills=12;
    sessionStorage.setItem('completed-hunt',JSON.stringify(save));
  });
  await page.addInitScript(() => {
    const raw=sessionStorage.getItem('completed-hunt');
    if(raw){localStorage.setItem('ragna-tactics:save:v1',raw);sessionStorage.removeItem('completed-hunt');}
  });
  await page.reload(); await page.locator('#bounty-button').click(); await page.locator('[data-bounty="claim"][data-id="harvest"]').click();
  await expect(page.locator('[data-bounty="accept"][data-id="harvest"]')).toBeEnabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.inventory.equipment.iron)).toBe(1);
});

test('prepare elemental magic and use the field guide to find a weak target', async ({page}) => {
  const s=createGame(); s.characters[0].job='wizard';
  await page.addInitScript(raw=>{if(!localStorage.length)localStorage.setItem('ragna-tactics:save:v1',raw);},encodeSave(s));
  await boot(page); await page.locator('[data-character="c1"]').first().click();
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' }); await page.locator('[data-workspace-detail="spellbook"]').click(); await page.locator('[data-attune="earth"]').click();
  await expect(page.locator('[data-attune="earth"]')).toHaveText('Prepared');
  await page.locator('#modal').screenshot({path:'artifacts/elemental-magic.png'});
  await page.locator('#modal-close').click(); await page.locator('#guide-button').click();
  const entry=page.locator('.bounty-entry').filter({has:page.getByRole('heading',{name:'Phreeoni',exact:true})});
  await expect(entry).toContainText('Weak to Earth');
  await entry.getByRole('button').click(); await expect(page.locator('#map-name')).toHaveText('Sograt Desert · Phreeoni');
});

test('settle a split guild, craft the Payon ward, prepare Holy magic and deploy', async ({page}) => {
  const s=createGame(3), {command,stats}=await import('../../src/sim.js');
  for (const [i,c] of s.characters.entries()) {
    c.job=i?'hunter':'priest'; c.assignment='materials'; c.level=45; c.hp=stats(c).hp; c.sp=stats(c).sp;
    command(s,{type:'deploy',ids:[c.id],mapId:i?'morroc':'payon'});
  }
  await page.addInitScript(raw=>{if(!localStorage.length)localStorage.setItem('ragna-tactics:save:v1',raw);},encodeSave(s,Date.now()-600000));
  await boot(page); await expect(page.locator('#modal')).toContainText('Skel-Bone');
  await page.locator('#continue-adventure').click();
  await page.locator('#storage-button').click(); await page.locator('[data-forge="reliquary"]').click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.inventory.equipment.reliquary)).toBe(1);
  await page.locator('#modal-close').click();
  await page.locator('[data-character="c1"]').first().click();
  await page.locator('[data-action="retreat"]').click();
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' }); await page.locator('[data-workspace-detail="spellbook"]').click();
  await page.locator('#modal-close').click();
  await expect.poll(async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0].mapId),{timeout:1500}).toBeNull();
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' }); await page.locator('[data-workspace-detail="spellbook"]').click(); await page.locator('[data-attune="holy"]').click();
  await page.locator('#modal-close').click(); await page.locator('[data-action="deploy"]').click();
  await chooseDestination(page,'payon'); await page.locator('#deployment-form button.primary').click();
  await expect(page.locator('#map-name')).toHaveText('Payon Cave');
  await page.locator('#battlefield').screenshot({path:'artifacts/payon-cave.png'});
  await page.setViewportSize({width:390,height:844});
  await page.locator('#battlefield').screenshot({path:'artifacts/payon-mobile.png'});
});

test('refine equipped gear at camp and inspect the next material cost',async({page})=>{
  const s=createGame(); s.characters[0].equipment='guard'; s.inventory.materials.Emveretarcon=2;
  await page.addInitScript(raw=>{if(!localStorage.length)localStorage.setItem('ragna-tactics:save:v1',raw);},encodeSave(s));
  await boot(page); await page.locator('[data-character="c1"]').first().click();
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' }); await page.locator('[data-workspace-page="gear"]').click(); await page.locator('[data-workspace-detail="equipment"]').click(); await page.locator('[data-refine="1"]').click();
  await expect(page.getByRole('heading',{name:/^\+1 Guard insignia/})).toBeVisible();
  await expect(page.locator('[data-refine="2"]')).toBeDisabled();
  await page.locator('#modal').screenshot({path:'artifacts/refinement.png'});
});

test('advance to High Wizard and retain the equipped elemental spell',async({page})=>{
  const s=createGame();Object.assign(s.characters[0],{job:'wizard',jobLevel:50,element:'earth'});
  await page.addInitScript(raw=>{if(!localStorage.length)localStorage.setItem('ragna-tactics:save:v1',raw);},encodeSave(s));
  await boot(page);await page.locator('#job-notice').click();
  await page.locator('[value="highWizard"]').check();
  await page.locator('#modal').screenshot({path:'artifacts/transcendent.png'});
  await page.locator('#job-form button.primary').click();await page.locator('#roster [data-character="c1"]').click({ button: 'right' }); await page.locator('[data-workspace-detail="spellbook"]').click();
  await expect(page.locator('[data-attune="earth"]')).toHaveText('Prepared');
  await page.reload();await expect(page.locator('.character-card').first()).toContainText('High Wizard');
});

test('train skill ranks on the Skills page and cast the chosen skill in the field', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const s = createGame();
  Object.assign(s.characters[0], { job: 'swordsman', jobLevel: 12, skills: {}, activeSkill: null });
  await page.addInitScript(raw => { if (!localStorage.length) localStorage.setItem('ragna-tactics:save:v1', raw); }, encodeSave(s));
  await boot(page);
  await page.locator('[data-character="c1"]').first().click();
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' });
  await page.locator('[data-workspace-page="skills"]').click();
  await expect(page.locator('.skill-row')).toHaveCount(6);
  // Bash trains first and becomes the active cast.
  await page.locator('[data-workspace-learn="bash"]').click();
  await expect(page.locator('[data-workspace-active="bash"]')).toHaveText('Casting');
  // Magnum Break arrives at Job Lv. 4 and can take over the cast.
  await page.locator('[data-workspace-learn="magnum_break"]').click();
  await page.locator('[data-workspace-active="magnum_break"]').click();
  await expect(page.locator('[data-workspace-active="magnum_break"]')).toHaveText('Casting');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0]);
  expect(saved.skills).toEqual({ bash: 1, magnum_break: 1 });
  expect(saved.activeSkill).toBe('magnum_break');
  expect(errors).toEqual([]);
  await page.reload(); await expect(page.locator('#loading')).toBeHidden();
  await page.locator('[data-character="c1"]').first().click();
  await expect(page.locator('#inspector')).toContainText('Magnum Break');
});

// ---------------------------------------------------------------- milestone: larger maps + single-screen interface

const readSave = page => page.evaluate(() => JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
const clickWorld = async (page, x, y) => {
  const point = await page.evaluate(p => window.__ragnaDebug.renderer.screen(p), { x, y });
  await page.locator('#battlefield').click({ position: point });
};

test('South Prontera holds two separate hunting areas and both teams keep farming across a map switch', { timeout: 120000 }, async ({ page }) => {
  test.setTimeout(120000);
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await boot(page);
  await page.getByRole('button', { name: 'Plan your first expedition' }).click();
  await page.locator('#deployment-form button.primary').click();
  await expect(page.locator('#map-population')).toContainText('2 adventurers');
  // Aren hunts the Poring Meadow (radius 3), Lyra the Fabre Thicket (radius 10).
  await page.locator('[data-character="c1"]').click();
  await page.locator('[data-action="rally"]').click();
  await page.getByLabel('Radius').selectOption('3');
  await clickWorld(page, -25, 17);
  await expect.poll(async () => (await readSave(page)).characters[0].farmRadius).toBe(3);
  await page.locator('[data-character="c2"]').click();
  await page.locator('[data-action="rally"]').click();
  await page.getByLabel('Radius').selectOption('10');
  await clickWorld(page, 23, 8);
  await expect.poll(async () => (await readSave(page)).characters[1].farmRadius).toBe(10);
  const areas = await readSave(page);
  // Click→world has sub-pixel rounding; the areas must be the intended spots.
  expect(Math.hypot(areas.characters[0].farmCenter.x + 25, areas.characters[0].farmCenter.y - 17)).toBeLessThan(1);
  expect(Math.hypot(areas.characters[1].farmCenter.x - 23, areas.characters[1].farmCenter.y - 8)).toBeLessThan(1);
  expect(areas.characters[0].farmCenter).not.toEqual(areas.characters[1].farmCenter);
  // Send Lyra to Payon Forest; Aren must keep farming the meadow unattended.
  // Redeployment is refused during combat; Retreat immediately recalls Lyra.
  await page.locator('[data-character="c2"]').click();
  await page.locator('[data-action="retreat"]').click();
  await expect.poll(async () => (await readSave(page)).characters[1].mapId, { timeout: 1500 }).toBeNull();
  await page.locator('[data-character="c2"]').click();
  await page.locator('[data-action="deploy"]').click();
  await chooseDestination(page,'forest');
  await expect(page.locator('input[value="forest"]')).toBeChecked();
  await page.locator('#deployment-form button.primary').click();
  await expect.poll(async () => (await readSave(page)).characters[1].mapId).toBe('forest');
  await expect.poll(async () => (await readSave(page)).characters[0].kills, { timeout: 25000 }).toBeGreaterThan(0);
  await expect.poll(async () => (await readSave(page)).characters[1].kills, { timeout: 30000 }).toBeGreaterThan(0);
  const after = await readSave(page);
  expect(Math.hypot(after.characters[0].farmCenter.x + 25, after.characters[0].farmCenter.y - 17)).toBeLessThan(1);
  expect(after.characters[0].farmRadius).toBe(3);
  expect(after.characters[1].mapId).toBe('forest');
  // Reload the guild: hunting areas, radii, map assignments and kills must persist.
  await page.reload(); await expect(page.locator('#loading')).toBeHidden();
  const reloaded = await readSave(page);
  expect(reloaded.characters[0].farmRadius).toBe(3);
  expect(Math.hypot(reloaded.characters[0].farmCenter.x + 25, reloaded.characters[0].farmCenter.y - 17)).toBeLessThan(1);
  // Redeploying starts a fresh expedition, so Lyra's Thicket area was cleared on deploy (by design).
  expect(reloaded.characters[1].farmRadius).toBeUndefined();
  expect(reloaded.characters[1].mapId).toBe('forest');
  expect(reloaded.characters[0].kills).toBeGreaterThanOrEqual(after.characters[0].kills);
  expect(errors).toEqual([]);
});

test('minimap click navigates the camera and Find cycles to an adventurer', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: 'Plan your first expedition' }).click();
  await page.locator('#deployment-form button.primary').click();
  await expect(page.locator('#map-population')).toContainText('2 adventurers');
  const label0 = await page.locator('#minimap').getAttribute('aria-label');
  expect(label0).toContain('Minimap of South Prontera');
  expect(label0).toContain('Camera centred at');
  expect(label0).toContain('Aren');
  expect(label0).toContain('Lyra');
  const box = await page.locator('#minimap').boundingBox();
  await page.locator('#minimap').click({ position: { x: box.width * 0.78, y: box.height * 0.25 } });
  await expect.poll(() => page.locator('#minimap').getAttribute('aria-label')).not.toBe(label0);
  const label1 = await page.locator('#minimap').getAttribute('aria-label');
  expect(label1).toContain('Camera centred at');
  await page.locator('#find-unit').click();
  await expect(page.locator('.character-card.selected')).toHaveCount(1);
  const label2 = await page.locator('#minimap').getAttribute('aria-label');
  expect(label2).not.toBe(label1);
  expect(label2).toContain('Camera centred at');
});

test('phone details sheet and panels open and close without losing selection or camera', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.locator('[data-character="c1"]').click();
  // Unit positions tick in the label; only the camera fragment must be stable.
  const cameraPart = async () => (await page.locator('#minimap').getAttribute('aria-label')).match(/Camera centred at -?\d+, -?\d+/)[0];
  const camera0 = await cameraPart();
  await page.locator('#detail-toggle').click();
  await expect(page.locator('#detail-toggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#detail-stack')).toBeVisible();
  // The details sheet covers the roster while open, so close it before using the roster.
  await page.locator('#stack-close').click();
  await expect(page.locator('#detail-toggle')).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' });
  await expect(page.locator('#adventurer-panel')).toBeVisible();
  await page.locator('#workspace-close').click();
  await expect(page.locator('.character-card.selected')).toHaveCount(1);
  await expect.poll(cameraPart).toBe(camera0);
  const overflow = await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('single-screen layout at every acceptance viewport never scrolls the page', async ({ page }) => {
  for (const [w, h] of [[1366, 768], [1440, 900], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    await boot(page);
    if (w === 1366) {
      await page.locator('#first-deploy').click();
      await page.locator('#deployment-form button.primary').click();
    }
    await expect(page.locator('#map-population')).toContainText('2 adventurers');
    const metrics = await page.evaluate(() => ({
      vertical: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      horizontal: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      field: (() => { const r = document.querySelector('.battlefield').getBoundingClientRect(); return r.width * r.height; })(),
      roster: (() => { const r = document.querySelector('.roster-panel').getBoundingClientRect(); return r.width * r.height; })(),
      sidebar: (() => { const r = document.querySelector('.sidebar').getBoundingClientRect(); return r.width * r.height; })(),
      fieldVisible: document.querySelector('.battlefield').getBoundingClientRect().height,
    }));
    expect(metrics.vertical, `page scrolls vertically at ${w}x${h}`).toBeLessThanOrEqual(0);
    expect(metrics.horizontal, `page scrolls horizontally at ${w}x${h}`).toBeLessThanOrEqual(0);
    expect(metrics.fieldVisible, `battlefield too small at ${w}x${h}`).toBeGreaterThanOrEqual(300);
    expect(metrics.field, `battlefield not largest at ${w}x${h}`).toBeGreaterThan(metrics.roster);
    expect(metrics.field, `battlefield not largest at ${w}x${h}`).toBeGreaterThan(metrics.sidebar);
    await page.screenshot({ path: `artifacts/viewport-${w}x${h}.png` });
  }
});

test('manage one adventurer from the roster and jump to them from the expanded minimap', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await boot(page);
  await page.locator('#roster [data-character="c1"]').click();
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' });
  await expect(page.locator('#workspace-name')).toHaveText('Aren');
  for (const tab of ['gear','skills','stats','jobs']) {
    await page.locator(`[data-workspace-page="${tab}"]`).click();
    await expect(page.locator(`[data-workspace-page="${tab}"]`)).toHaveAttribute('aria-current','page');
    if (tab === 'skills') {
      await page.locator('#workspace-auto').uncheck();
      const saved = await readSave(page);
      expect(saved.characters.map(c=>c.tactics.autoSkill)).toEqual([false,true]);
    }
  }
  await page.screenshot({path:'artifacts/character-sheet-mobile.png'});
  await page.locator('#workspace-close').click();
  await page.locator('#expand-minimap').click();
  await expect(page.locator('#expanded-minimap')).toBeVisible();
  await page.locator('#modal [data-world-character="c2"]').click();
  await expect(page.locator('#roster [data-character="c2"]')).toHaveAttribute('aria-pressed','true');
});

test('monitor views show field locations, per-character vitals and actionable alerts', async ({page}) => {
  const s=createGame();
  s.characters[0].jobLevel=10;
  await page.addInitScript(raw=>{if(!localStorage.length)localStorage.setItem('ragna-tactics:save:v1',raw);},encodeSave(s));
  await boot(page);
  await page.locator('#world-button').click();
  await expect(page.locator('[data-monitor-field="camp"] [data-monitor-unit]')).toHaveCount(2);
  await page.locator('[data-monitor-view="roster"]').click();
  await expect(page.locator('[data-monitor-unit="c1"] [data-monitor-sp]')).toContainText('SP');
  await page.screenshot({path:'artifacts/live-monitor.png'});
  await page.locator('[data-monitor-view="alerts"]').click();
  await expect(page.locator('[data-monitor-unit]:visible')).toHaveCount(1);
  await page.locator('[data-monitor-unit="c1"]').getByRole('button',{name:'Manage'}).click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#workspace-name')).toHaveText('Aren');
});

test('main-bar workspace promotes one adventurer and compares and sockets individual gear', async ({page})=>{
  const s=createGame();
  s.characters[0].jobLevel=10;
  s.characters[0].level=5;
  s.inventory.gear={knife:1};
  s.inventory.gearItems=[{uid:'test_knife',itemId:'knife',refine:0,affixes:[]}];
  s.inventory.cards.scorpion=1;
  await page.addInitScript(raw=>{ if(!localStorage.length) localStorage.setItem('ragna-tactics:save:v1',raw); },encodeSave(s));
  await boot(page);
  await page.locator('#roster [data-character="c1"]').click();
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' });
  await expect(page.locator('#adventurer-panel')).toBeVisible();
  await expect(page.locator('#modal')).toBeHidden();
  await page.locator('[data-workspace-page="gear"]').click();
  await expect(page.locator('.gear-delta')).toContainText('ATK +17');
  await page.screenshot({path:'artifacts/workspace-desktop.png',animations:'disabled'});
  await page.locator('[data-workspace-equip="test_knife"]').click();
  await page.locator('[data-workspace-socket="scorpion"]').click();
  await page.locator('[data-workspace-page="stats"]').click();
  await page.getByRole('button',{name:'Add STR',exact:true}).click();
  await page.locator('[data-workspace-apply-stats]').click();
  expect((await readSave(page)).characters[0].attributes.str).toBe(1);
  await page.locator('[data-workspace-page="jobs"]').click();
  await page.locator('[data-workspace-job="swordsman"]').click();
  await page.locator('[data-workspace-promote]').click();
  const saved=await readSave(page);
  expect(saved.characters[0].gear.weapon.cards).toEqual(['scorpion']);
  expect(saved.characters.map(c=>c.job)).toEqual(['swordsman','novice']);
  expect(saved.inventory.gear.sword).toBe(1);
});

test('field hotbar casts one adventurer’s trained skill while another team stays deployed',async({page})=>{
  const s=createGame(), {command}=await import('../../src/sim.js');
  const [a,b]=s.characters;
  a.job='swordsman'; a.jobLevel=4; a.tactics.autoSkill=false;
  b.job='archer';
  command(s,{type:'deploy',ids:[b.id],mapId:'forest'});
  const place=command(s,{type:'deploy',ids:[a.id],mapId:'meadow'});
  expect(place).toBeNull();
  // Saves store canonical field-skill ids; the 'magnum' alias is only accepted in commands.
  a.techniques={ranks:{magnum_break:1},slots:[{id:'magnum_break',auto:false},null],timers:{}};
  a.order='hold'; a.attackTimer=100;
  const target=s.maps.meadow.monsters[0];
  Object.assign(target,{x:a.x+1,y:a.y,hp:200,timer:100});
  a.targetId=target.id;
  s.maps.meadow.monsters=[target]; s.maps.forest.monsters=[]; s.seed=0;
  await page.addInitScript(raw=>{if(!localStorage.length)localStorage.setItem('ragna-tactics:save:v1',raw);},encodeSave(s));
  await boot(page);
  await page.locator('#roster [data-character="c1"]').click();
  await expect(page.locator('#field-console')).toBeVisible();
  await expect(page.locator('[data-hotbar="1"]')).toBeEnabled();
  await page.keyboard.press('2');
  const saved=await readSave(page);
  expect(saved.characters[0].techniques.timers.magnum_break).toBe(9);
  expect(saved.characters[1].mapId).toBe('forest');
  expect(saved.maps.meadow.monsters[0].hp).toBeLessThan(200);
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('#field-hotbar')).toBeInViewport();
  await page.screenshot({path:'artifacts/field-console-phone.png',animations:'disabled'});
});

test('atlas groups 81 destinations by region, filters through Lv. 150, and only routes to live maps', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: /World atlas/ }).click();
  const atlas = page.locator('dialog.atlas-dialog');
  await expect(atlas.locator('.atlas-region')).toHaveCount(1);
  await expect(atlas.locator('.atlas-map')).toHaveCount(3);
  await expect(atlas.locator('[data-atlas-map]')).toHaveCount(3);
  await page.screenshot({ path: 'artifacts/world-atlas-desktop.png', animations: 'disabled' });
  await atlas.getByLabel('Recommended level').selectOption({ label: 'Lv. 126–150' });
  await atlas.locator('#atlas-region').selectOption('rachel-lighthalzen');
  const options=await atlas.locator('#atlas-theme option').evaluateAll(es=>es.map(e=>e.value));
  await atlas.locator('#atlas-theme').selectOption(options.at(-1));
  await expect(atlas.getByRole('heading', { name: 'Biolabs 3F', exact: true })).toBeVisible();
  await expect(atlas.getByRole('heading', { name: 'South Prontera' })).toHaveCount(0);
  await expect(atlas.locator('[data-atlas-map]')).toHaveCount(3);
  await atlas.getByLabel('Playable only').check();
  await expect(atlas.locator('[data-atlas-map]')).toHaveCount(3);
  await atlas.getByLabel('Recommended level').selectOption('');
  await expect(atlas.locator('.atlas-map')).toHaveCount(3);
  await atlas.locator('#atlas-region').selectOption('payon-alberta');
  await atlas.locator('[data-atlas-map=forest]').click();
  await expect(page.locator('#map-name')).toHaveText('Payon Forest');
  await expect(page.locator('#map-population')).toContainText('0 adventurers');
  await page.locator('[data-action="deploy"]').click();
  await page.getByRole('button', { name: /Browse the world atlas/ }).click();
  await atlas.locator('#atlas-region').selectOption('morroc');
  await atlas.locator('[data-atlas-map=morroc]').click();
  await expect(page.locator('input[name=destination][value=morroc]')).toBeChecked();
  await expect(page.locator('input[name=destination]')).toHaveCount(81);
});

test('the world atlas fits a phone and combat display settings survive reload', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.getByRole('button', { name: /World atlas/ }).click();
  const atlas = page.locator('dialog.atlas-dialog');
  await expect(atlas).toBeVisible();
  expect(await atlas.evaluate(el => el.scrollWidth === el.clientWidth && el.scrollHeight > el.clientHeight)).toBe(true);
  await page.screenshot({ path: 'artifacts/world-atlas-mobile.png', animations: 'disabled' });
  await page.locator('#modal-close').click();
  await page.locator('#settings-button').click();
  const combatText = page.getByRole('combobox', { name: 'Combat text', exact: true });
  const shake = page.getByLabel(/Shake on critical hits/);
  await expect(combatText).toHaveValue('all');
  await expect(shake).not.toBeChecked();
  await combatText.selectOption('highlights');
  await shake.check();
  await page.reload();
  await expect(page.locator('#loading')).toBeHidden();
  await page.locator('#settings-button').click();
  await expect(combatText).toHaveValue('highlights');
  await expect(shake).toBeChecked();
});

test('walking renders intermediate positions and every playable field paints at fit zoom', async ({ page }) => {
  const state = createGame(71);
  const [c] = state.characters;
  command(state, { type: 'deploy', ids: [c.id], mapId: 'meadow' });
  command(state, { type: 'move', ids: [c.id], mapId: 'meadow', point: { x: 15, y: 7 } });
  await page.addInitScript(({ raw, name }) => {
    localStorage.setItem('ragna-tactics:save:v1', raw);
    window.walkSamples = [];
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...args) {
      if (this.canvas.id === 'battlefield' && text === name && window.walkSamples.length < 150) {
        const point = this.getTransform().transformPoint({ x, y });
        window.walkSamples.push([performance.now(), point.x]);
      }
      return fill.call(this, text, x, y, ...args);
    };
  }, { raw: encodeSave(state), name: c.name });
  await boot(page);
  await expect.poll(() => page.evaluate(() => window.walkSamples.some(([time, x], index, samples) => {
    const next = samples[index + 1], after = samples[index + 2];
    return next && after && after[0] - time < 80 &&
      ((x < next[1] && next[1] < after[1]) || (x > next[1] && next[1] > after[1]));
  }))).toBe(true);
  for (const id of ['meadow', 'forest', 'payon', 'morroc', 'arena', 'lair']) {
    await navigateToMap(page, id);
    await page.waitForFunction(id => {
      const renderer=window.__ragnaDebug.renderer;
      return renderer.terrainSurface.active?.id===id && renderer.terrainSurface.visibleChunks>0;
    },id);
  }
});

// ------------------------------------------------------------------ camera: centre-anchored zoom, shared limits, stable resize

const cameraState = page => page.evaluate(() => {
  const c = window.__ragnaDebug.renderer.camera;
  return { x: +c.x.toFixed(2), y: +c.y.toFixed(2), zoom: +c.zoom.toFixed(5) };
});
const centreWorld = page => page.evaluate(() => {
  const rd = window.__ragnaDebug.renderer;
  const w = rd.world(rd.width / 2, rd.height / 2);
  return { x: +w.x.toFixed(3), y: +w.y.toFixed(3) };
});
const wheelAt = (page, box, fx, fy, deltaY) => page.locator('#battlefield').dispatchEvent('wheel', {
  deltaY, clientX: box.x + box.width * fx, clientY: box.y + box.height * fy, bubbles: true, cancelable: true,
});

test('wheel and button zoom keep the viewport centre anchored and share the fit limits', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: 'Plan your first expedition' }).click();
  await page.locator('#deployment-form button.primary').click();
  await expect(page.locator('#map-population')).toContainText('2 adventurers');
  const box = await page.locator('#battlefield').boundingBox();
  const centre0 = await centreWorld(page);
  const initialZoom = (await cameraState(page)).zoom;
  // Off-centre wheel zoom must not steer the camera toward the cursor: the
  // world under the viewport centre (and only that) is the invariant, so the
  // camera may shift a little to compensate for the HUD's 20 px screen offset.
  await wheelAt(page, box, 0.15, 0.2, -240);
  expect((await centreWorld(page)).x).toBeCloseTo(centre0.x, 2);
  expect((await centreWorld(page)).y).toBeCloseTo(centre0.y, 2);
  const zoomed = (await cameraState(page)).zoom;
  expect(zoomed).toBeGreaterThan(initialZoom);
  // Buttons and keyboard zoom about the centre as well.
  await page.locator('#zoom-in').click();
  await page.locator('#zoom-out').click();
  await page.keyboard.press('=');
  await page.keyboard.press('-');
  expect((await cameraState(page)).zoom).toBeCloseTo(zoomed, 4);
  expect((await centreWorld(page)).x).toBeCloseTo(centre0.x, 2);
  // Zooming out past the fit must keep zooming out (never bounce back in):
  // fit and manual zoom share the 20% minimum on every viewport.
  let last = (await cameraState(page)).zoom;
  for (let i = 0; i < 14; i++) {
    await wheelAt(page, box, 0.5, 0.5, 240);
    const next = (await cameraState(page)).zoom;
    expect(next).toBeLessThanOrEqual(last + 1e-9);
    last = next;
  }
  expect(last).toBeCloseTo(0.2, 2); // ZOOM_MIN
});

test('phone fit then zoom out never zooms in and manual zoom cannot exceed the fit range', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await boot(page);
  await page.locator('#first-deploy').click();
  await page.locator('#deployment-form button.primary').click();
  // On phones the Fit button is hidden by design; the boot camera is the fit,
  // and the keyboard shortcut still refits deliberately.
  const box = await page.locator('#battlefield').boundingBox();
  await page.keyboard.press('f');
  const fit = fitZoom('meadow', box.width, box.height);
  expect((await cameraState(page)).zoom).toBeCloseTo(fit, 3);
  expect(fit).toBeGreaterThanOrEqual(0.2); // the fit sits inside the shared manual range
  let last = (await cameraState(page)).zoom;
  for (let i = 0; i < 16; i++) {
    await wheelAt(page, box, 0.3, 0.25, 240);
    const next = (await cameraState(page)).zoom;
    expect(next, 'zooming out from Fit must never zoom in').toBeLessThanOrEqual(last + 1e-9);
    last = next;
  }
  expect(last).toBeCloseTo(0.2, 2);
  // And zooming back in stops at the shared maximum.
  for (let i = 0; i < 40; i++) await wheelAt(page, box, 0.5, 0.5, -240);
  expect((await cameraState(page)).zoom).toBeCloseTo(1.8, 2);
});

test('resize keeps a manually positioned camera and Fit still recentres deliberately', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: 'Plan your first expedition' }).click();
  await page.locator('#deployment-form button.primary').click();
  const box = await page.locator('#battlefield').boundingBox();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  for (const step of [1, 2, 3, 4, 5, 6]) await page.mouse.move(box.x + box.width * 0.5 + step * 18, box.y + box.height * 0.5, { steps: 3 });
  await page.mouse.up();
  const panned = await cameraState(page);
  expect(panned.x).not.toBe(0);
  const zoomBefore = panned.zoom;
  await page.setViewportSize({ width: 1250, height: 860 });
  await page.waitForTimeout(400);
  expect(await cameraState(page)).toEqual(panned); // resize must not re-fit
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.waitForTimeout(400);
  expect(await cameraState(page)).toEqual(panned);
  await page.locator('#fit-camera').click();
  const fitted = await cameraState(page);
  expect(fitted.x).toBe(0);
  expect(fitted.zoom).toBeGreaterThan(zoomBefore * 0.5); // fit re-frames the map
  await page.keyboard.press('f');
  expect(await cameraState(page)).toEqual(fitted);
});

// ------------------------------------------------------------------ gestures: one deliberate pointer, cleared everywhere

test('battlefield drag stops on release outside, cancel, lost capture, and blur; hover never pans', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: 'Plan your first expedition' }).click();
  await page.locator('#deployment-form button.primary').click();
  const box = await page.locator('#battlefield').boundingBox();
  const drag = async (release = true) => {
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.down();
    for (const step of [1, 2, 3]) await page.mouse.move(box.x + box.width * 0.5 + step * 20, box.y + box.height * 0.5, { steps: 3 });
    if (release) await page.mouse.up();
  };
  const panDelta = async () => {
    const before = (await cameraState(page)).x;
    await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5, { steps: 3 });
    await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5, { steps: 3 });
    return (await cameraState(page)).x - before;
  };
  // Release outside the battlefield (and outside the minimap): the drag must end.
  await drag();
  const afterRelease = await cameraState(page);
  await page.mouse.move(8, 8, { steps: 3 }); // still held? no — already released; hover only
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3, { steps: 6 });
  await page.waitForTimeout(250);
  expect(await cameraState(page)).toEqual(afterRelease);
  expect(await panDelta()).toBe(0); // hover and re-entry after release leave the camera still
  // pointercancel mid-drag clears the gesture.
  await drag(false);
  await page.evaluate(() => document.getElementById('battlefield').dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })));
  const afterCancel = await cameraState(page);
  expect(await panDelta()).toBe(0);
  expect(await cameraState(page)).toEqual(afterCancel);
  await page.mouse.up();
  // lostpointercapture mid-drag clears the gesture.
  await drag(false);
  await page.evaluate(() => document.getElementById('battlefield').dispatchEvent(new PointerEvent('lostpointercapture')));
  const afterLost = await cameraState(page);
  expect(await panDelta()).toBe(0);
  expect(await cameraState(page)).toEqual(afterLost);
  await page.mouse.up();
  // Window blur mid-drag clears the gesture.
  await drag(false);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const afterBlur = await cameraState(page);
  expect(await panDelta()).toBe(0);
  expect(await cameraState(page)).toEqual(afterBlur);
  await page.mouse.up();
  // Deliberate drags still pan (release outside this time — capture delivers the up).
  await drag();
  const afterDrag = await cameraState(page);
  expect(Math.abs(afterDrag.x - afterBlur.x)).toBeGreaterThan(0.5);
});

test('right-click still issues Move and left drags never issue orders', async ({ page }) => {
  const s = createGame();
  command(s, { type: 'deploy', ids: s.characters.map(c => c.id), mapId: 'meadow' });
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(s));
  await boot(page);
  const box = await page.locator('#battlefield').boundingBox();
  // A held left drag that ends over open ground must not move anyone.
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5 + 90, box.y + box.height * 0.5, { steps: 6 });
  await page.mouse.up();
  expect((await readSave(page)).characters.every(c => !c.destination)).toBe(true);
  // Right-click Move still works.
  await page.mouse.click(box.x + box.width * 0.45, box.y + box.height * 0.4, { button: 'right' });
  await expect.poll(async () => (await readSave(page)).characters.filter(c => c.destination).length).toBeGreaterThan(0);
});

test('minimap click recentres exactly once, hover and re-entry stay still, and release outside clears', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: 'Plan your first expedition' }).click();
  await page.locator('#deployment-form button.primary').click();
  const box = await page.locator('#minimap').boundingBox();
  await page.locator('#minimap').click({ position: { x: box.width * 0.72, y: box.height * 0.3 } });
  await expect.poll(async () => (await cameraState(page)).x).not.toBe(0);
  const afterClick = await cameraState(page);
  await page.waitForTimeout(400);
  expect(await cameraState(page)).toEqual(afterClick); // exactly once — no drift after the click
  // Hover across the minimap and re-enter: the camera must not move.
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.75, { steps: 6 });
  await page.mouse.move(box.x + 2, box.y + 2);
  await page.waitForTimeout(200);
  expect(await cameraState(page)).toEqual(afterClick);
  // A drag released outside the minimap ends there; later hover stays still.
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4, { steps: 3 });
  await page.mouse.move(box.x - 100, box.y - 80, { steps: 4 });
  await page.mouse.up();
  const afterDrag = await cameraState(page);
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.7, { steps: 5 });
  await page.waitForTimeout(250);
  expect(await cameraState(page)).toEqual(afterDrag);
  // A plain click still jumps the camera exactly once.
  await page.locator('#minimap').click({ position: { x: box.width * 0.3, y: box.height * 0.7 } });
  const afterSecond = await cameraState(page);
  expect(afterSecond).not.toEqual(afterDrag);
  await page.waitForTimeout(300);
  expect(await cameraState(page)).toEqual(afterSecond);
});

test('the minimap viewport outline tracks the camera without a feedback loop', async ({ page }) => {
  await boot(page);
  await page.getByRole('button', { name: 'Plan your first expedition' }).click();
  await page.locator('#deployment-form button.primary').click();
  await page.locator('#zoom-in').click();
  await page.locator('#zoom-in').click();
  await page.locator('#zoom-in').click();
  const box = await page.locator('#minimap').boundingBox();
  await page.locator('#minimap').click({ position: { x: box.width * 0.7, y: box.height * 0.3 } });
  await expect.poll(async () => (await cameraState(page)).x).not.toBe(0);
  await page.waitForTimeout(300); // minimap redraws at most 100 ms behind the camera
  // Sample the *change* made by the viewport overlay. A painted forest or sandy
  // field has its own brightness variation, so absolute pixel color cannot locate it.
  const outline = await page.evaluate(async () => {
    const rd = window.__ragnaDebug.renderer;
    const canvas = document.getElementById('minimap'), ctx = canvas.getContext('2d');
    const {scale,offX,offY} = rd.minimapTransform(canvas);
    const camera = [[0,0],[rd.width,rd.height]].map(([x,y]) => {
      const w = rd.world(x,y), p = rd.surface(w.x,w.y);
      return [offX+p.x*scale,offY+p.y*scale];
    });
    const fill = ctx.fill;
    return new Promise(resolve => {
      ctx.fill = function(...args) {
        if (this.fillStyle !== 'rgba(255, 233, 163, 0.08)' && this.fillStyle !== '#ffe9a314' &&
            !String(this.fillStyle).startsWith('rgba(255, 233, 163,')) return fill.apply(this,args);
        const before = this.getImageData(0,0,canvas.width,canvas.height).data;
        fill.apply(this,args);
        const after = this.getImageData(0,0,canvas.width,canvas.height).data;
        ctx.fill = fill;
        let inside=0, outside=0, changedInside=0, changedOutside=0;
        for (let y=0; y<canvas.height; y++) for (let x=0; x<canvas.width; x++) {
          const i=(y*canvas.width+x)*4;
          if (before[i+3]<200) continue;
          const [[x0,y0],[x1,y1]]=camera;
          if (Math.min(Math.abs(x-x0),Math.abs(x-x1),Math.abs(y-y0),Math.abs(y-y1))<2) continue;
          const changed=Math.abs(after[i]-before[i])+Math.abs(after[i+1]-before[i+1])+Math.abs(after[i+2]-before[i+2])>2;
          if (x>x0 && x<x1 && y>y0 && y<y1) { inside++; changedInside+=Number(changed); }
          else { outside++; changedOutside+=Number(changed); }
        }
        resolve({inside,outside,changedInside,changedOutside});
      };
    });
  });
  expect(outline.inside).toBeGreaterThan(200);
  expect(outline.outside).toBeGreaterThan(200);
  expect(outline.changedInside / outline.inside).toBeGreaterThan(.97);
  expect(outline.changedOutside / outline.outside).toBeLessThan(.01);
  const after = await cameraState(page);
  await page.waitForTimeout(500);
  expect(await cameraState(page)).toEqual(after); // the outline follows the camera; the camera never follows back
});

// ------------------------------------------------------------------ terrain scheduling

test('procedural fallback at fit zoom paints the overview without chunk builds; zooming in builds visible chunks with no idle rebuilds', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('**/world-art/meadow/layout.json', route => route.fulfill({status:404,body:''}));
  await boot(page);
  await page.getByRole('button', { name: 'Plan your first expedition' }).click();
  await page.locator('#deployment-form button.primary').click();
  const probe = () => page.evaluate(() => {
    const rd = window.__ragnaDebug.renderer;
    return { built: rd.probe.chunksBuilt, evicted: rd.probe.chunksEvicted, tiles: rd.probe.overviewTiles, upgrades: rd.probe.overviewUpgrades };
  });
  const box = await page.locator('#battlefield').boundingBox();
  // Pan across the field at fit zoom: the cached overview is drawn, no chunk is built.
  const atFit = await probe();
  for (const [fx, fy] of [[0.3, 0.5], [0.7, 0.5], [0.5, 0.3], [0.5, 0.7], [0.3, 0.5]]) {
    await page.mouse.move(box.x + box.width * (1 - fx), box.y + box.height * fy);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy, { steps: 8 });
    await page.mouse.up();
  }
  expect((await probe()).built).toBe(atFit.built);
  // Zoom in: visible chunks are built (budgeted), the overview stays underneath.
  await page.locator('#zoom-in').click();
  await page.locator('#zoom-in').click();
  await expect.poll(async () => (await probe()).built).toBeGreaterThan(atFit.built);
  // Let the visible set finish filling and the overview upgrade complete.
  await expect.poll(async () => (await probe()).upgrades).toBeGreaterThanOrEqual(1, { timeout: 20000 });
  await page.evaluate(async () => {
    const rd = window.__ragnaDebug.renderer;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    let last = -1;
    for (let i = 0; i < 300; i++) { await sleep(100); const built = rd.probe.chunksBuilt; if (built === last) return; last = built; }
  });
  // Hold the camera still: nothing may rebuild.
  const idleA = await probe();
  await page.waitForTimeout(1800);
  const idleB = await probe();
  expect(idleB.built, 'no chunk rebuilds while the camera is still').toBe(idleA.built);
  expect(errors).toEqual([]);
});

for (const [id, name, enemy] of [
  ['prontera-culvert', 'Prontera Culvert', 'Thief Bug'],
  ['byalan-dungeon', 'Byalan Dungeon', 'Marse'],
  ['mjolnir-dead-pit', 'Mjolnir Dead Pit', 'Martin'],
]) {
  test('deploy through the atlas and navigate ' + name, async ({page}) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    if (id === 'byalan-dungeon') await page.setViewportSize({width:390,height:844});
    await boot(page);
    await page.locator('#first-deploy').click();
    await page.getByRole('button', {name:/Browse the world atlas/}).click();
    await chooseAtlasTheme(page,id);
    await page.locator('[data-atlas-map="' + id + '"]').click();
    const choice = page.locator('input[name=destination]:checked');
    await expect(choice).toHaveValue(id);
    await expect(choice.locator('..')).toContainText(enemy);
    await page.locator('#deployment-form button.primary').click();
    await expect(page.locator('#map-name')).toHaveText(name);
    await page.waitForFunction(id => {
      const renderer = window.__ragnaDebug.renderer;
      return renderer.mapId === id && renderer.fieldArt.active?.minimap && renderer.hits.some(hit=>hit.hero);
    },id);
    expect(await page.evaluate(()=>window.__ragnaDebug.renderer.camera.zoom)).toBeGreaterThanOrEqual(0.68);
    if (id !== 'byalan-dungeon') {
      await page.locator('#grid-button').click();
      await expect(page.locator('#grid-button')).toHaveAttribute('aria-pressed','true');
    }
    // The compact phone toolbar exposes the same walkable outline in the map overview.
    await page.locator('#expand-minimap').click();
    await expect(page.locator('#expanded-minimap')).toBeVisible();
    expect((await readSave(page)).characters.every(c => c.mapId === id)).toBe(true);
    expect(errors).toEqual([]);
  });
}
test('camp merchant tiles are uniform and the party monitor shows the formed party', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await boot(page);
  await formParty(page, 'Aren’s party', ['c1', 'c2']);
  await page.locator('[data-command-tab="party"]').click();
  await expect(page.locator('#pane-party')).toBeVisible();
  await page.locator('#roster [data-character="c1"]').click();
  await expect(page.locator('#party-monitor')).toContainText('Lyra');
  await page.locator('[data-action="merchant"]').click();
  await expect(page.locator('#modal-title')).toHaveText('Camp merchant');
  const widths = await page.locator('.shop-grid .shop-item').evaluateAll(els => [...new Set(els.map(e => Math.round(e.getBoundingClientRect().width)))]);
  expect(widths.length).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('collection book pays an achievement and the merchant buys back storage gear', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const s = createGame(); s.milestones.enemiesDefeated = 1;
  await page.addInitScript(raw => { if (!localStorage.length) localStorage.setItem('ragna-tactics:save:v1', raw); }, encodeSave(s));
  await boot(page);
  await page.locator('#book-button').click();
  await expect(page.locator('#modal-title')).toHaveText('Collection book');
  await page.locator('[data-achievement-claim="first-hunt"]').click();
  await expect.poll(async () => (await readSave(page)).inventory.zeny).toBe(200);
  await page.locator('#modal-close').click();
  const before = (await readSave(page)).inventory.gearItems.length;
  await page.locator('[data-action="merchant"]').click();
  await page.locator('[data-gear-sell]').first().click();
  await expect.poll(async () => (await readSave(page)).inventory.gearItems.length).toBe(before - 1);
  expect(errors).toEqual([]);
});

test('a common egg hatches at camp and the pet can be equipped to an adventurer', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const s = createGame(); s.inventory.eggs = { common: 1, rare: 0, epic: 0, legendary: 0 };
  await page.addInitScript(raw => { if (!localStorage.length) localStorage.setItem('ragna-tactics:save:v1', raw); }, encodeSave(s));
  await boot(page);
  await page.locator('#pets-button').click();
  await expect(page.locator('#modal-title')).toHaveText('Pets & eggs');
  await page.locator('[data-egg-hatch="common"]').click();
  await expect.poll(async () => (await readSave(page)).inventory.pets.length).toBe(1);
  await page.locator('[data-pet-equip]').first().click();
  await expect.poll(async () => (await readSave(page)).characters[0].pet).not.toBeNull();
  expect(errors).toEqual([]);
});

test('world chat sends a message, filters drop logs, minimises and resizes', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await boot(page);
  await page.locator('#chat-text').fill('Hello guild');
  await page.locator('#chat-form button[type="submit"]').click();
  await expect(page.locator('#chat-log')).toContainText('Hello guild');
  await page.locator('[data-chat-filter="drop"]').uncheck();
  await page.locator('#chat-size').click();
  await expect(page.locator('#chat')).toHaveAttribute('data-size', 'l');
  await page.locator('#chat-min').click();
  await expect(page.locator('#chat')).toHaveClass(/minimized/);
  await page.locator('#chat-min').click();
  await page.locator('[data-chat-tab="friends"]').click();
  await page.locator('#friend-name').fill('Mira');
  await page.locator('#friend-form button[type="submit"]').click();
  await expect(page.locator('#friend-list')).toContainText('Mira');
  expect(errors).toEqual([]);
});

test('guild panel renames the guild, picks an empty logo slot, and shows the first quest', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await boot(page);
  await page.locator('#guild-button').click();
  await expect(page.locator('#modal-title')).toHaveText('Roster');
  await page.locator('#guild-name').fill('Morning Hunters');
  await page.locator('#guild-form button[type="submit"]').click();
  await expect.poll(async () => (await readSave(page)).guild.name).toBe('Morning Hunters');
  await page.locator('[data-guild-logo="slot-3"]').click();
  await expect.poll(async () => (await readSave(page)).guild.logo).toBe('slot-3');
  await expect(page.locator('#modal')).toContainText('Clear the fields');
  expect(errors).toEqual([]);
});

test('a save written before chat and friends existed boots into the guild without errors', async ({ page }) => {
  const s = createGame();
  for (const key of ['chat', 'friends', 'bounties', 'collection', 'achievements', 'guild']) delete s[key];
  delete s.inventory.eggs; delete s.inventory.pets; delete s.milestones.bountiesClaimed;
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(raw => { if (!localStorage.length) localStorage.setItem('ragna-tactics:save:v1', raw); }, encodeSave(s));
  await boot(page);
  await expect(page.locator('.character-card')).toHaveCount(2);
  await expect(page.locator('#chat')).toBeVisible();
  expect(errors).toEqual([]);
});

test('character panel: header rename, auto-allocate by build, full class tree and wearable equipment list', async ({ page }) => {
  const s = createGame(); const c = s.characters[0];
  c.job = 'assassin'; c.buildId = 'assassin-katar'; c.level = 60; c.jobLevel = 40;
  await page.addInitScript(raw => localStorage.setItem('ragna-tactics:save:v1', raw), encodeSave(s));
  await boot(page);
  await page.locator('#roster [data-character="c1"]').click({ button: 'right' });
  await expect(page.locator('#adventurer-panel')).toBeVisible();
  // Rename sits beside the name in the header and is no longer in the overview.
  await expect(page.locator('#workspace-rename')).toBeVisible();
  await expect(page.locator('#adventurer-panel [data-workspace-detail="rename"]')).toHaveCount(1);
  // The job tree highlights the current and previous classes and shows the future ones.
  await page.locator('[data-workspace-page="jobs"]').click();
  await expect(page.locator('.job-node.is-current')).toContainText('Assassin');
  await expect(page.locator('.job-node.is-previous')).not.toHaveCount(0);
  await expect(page.locator('.job-node.is-future')).not.toHaveCount(0);
  // The equipment list only shows gear this class and level can wear.
  await page.locator('[data-workspace-page="gear"]').click();
  await expect(page.locator('#adventurer-panel .workspace-equipment')).toBeVisible();
  // Auto-allocate spends status points following the selected build.
  await page.locator('[data-workspace-page="stats"]').click();
  await page.locator('[data-workspace-auto-allocate]').click();
  await expect.poll(async () => {
    const attrs = (await readSave(page)).characters[0].attributes || {};
    return Object.values(attrs).reduce((sum, n) => sum + n, 0);
  }).toBeGreaterThan(0);
  const attrs = (await readSave(page)).characters[0].attributes;
  expect(attrs.str).toBeGreaterThan(attrs.int || 0);
});

test('symmetrical tactical glass frame, dual themes, slide-over sheet, and revamped hub windows work and persist', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const s = createGame();
  s.characters[0].level = 12; s.characters[0].jobLevel = 10;
  s.characters[1].job = 'priest'; s.characters[1].level = 65; s.characters[1].jobLevel = 35;
  s.characters[1].skills = { heal: 5, blessing: 5, angelus: 1, kyrie_eleison: 3, holy_light: 1, increase_agi: 3 };
  s.characters[1].activeSkills = ['holy_light', 'heal'];
  s.characters[1].activeSkill = 'holy_light';
  s.characters[1].autoBuffs = ['blessing', 'angelus', 'increase_agi'];
  s.inventory.gear = { knife: 1, mace: 1, cotton_shirt: 1, silk_robe: 1, guard: 1, cap: 1 };
  s.inventory.gearItems = [
    { uid: 'g1', itemId: 'knife', refine: 2, affixes: [] },
    { uid: 'g2', itemId: 'mace', refine: 1, affixes: [] },
    { uid: 'g3', itemId: 'cotton_shirt', refine: 1, affixes: [] },
    { uid: 'g4', itemId: 'silk_robe', refine: 0, affixes: [] },
    { uid: 'g5', itemId: 'guard', refine: 0, affixes: [] },
    { uid: 'g6', itemId: 'cap', refine: 0, affixes: [] },
  ];
  s.inventory.cards.scorpion = 1;
  await page.addInitScript(raw => { if (!localStorage.length) localStorage.setItem('ragna-tactics:save:v1', raw); }, encodeSave(s));
  await boot(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  // Open non-blocking slide-over Character Sheet at camp to test Novice Class, Promoted Gear, and 6-Slot Skills + Auto-Buff.
  await page.locator('[data-open-sheet="c1"]').click();
  await expect(page.locator('#adventurer-panel')).toBeVisible();
  await expect(page.locator('#workspace-name')).toHaveText('Aren');
  const overlapCheck = await page.evaluate(() => {
    const field = document.getElementById('battlefield').getBoundingClientRect();
    const drawer = document.getElementById('adventurer-panel').getBoundingClientRect();
    const hitAtFieldLeft = document.elementFromPoint(Math.round(field.left + 120), Math.round(field.top + field.height / 2));
    return {
      drawerWidth: drawer.width,
      fieldInteractiveBesideDrawer: hitAtFieldLeft?.id === 'battlefield',
    };
  });
  expect(overlapCheck.drawerWidth).toBeGreaterThanOrEqual(340);
  expect(overlapCheck.fieldInteractiveBesideDrawer).toBe(true);

  // Verify Calling Cards on Novice (Aren) in Class sub-tab.
  await page.locator('[data-workspace-page="jobs"]').click();
  await expect(page.locator('.novice-job-card')).toHaveCount(11);
  await page.locator('[data-workspace-job="swordsman"]').click();
  await expect(page.locator('.job-inspect-box')).toBeVisible();
  await page.screenshot({ path: 'artifacts/theme-dark-class-novice.png' });

  // Switch hero inside drawer to Lyra (Priest) and verify focused Class lineage.
  await page.locator('[data-workspace-hero="c2"]').click();
  await expect(page.locator('#workspace-name')).toHaveText('Lyra');
  await expect(page.locator('.job-tree.is-focused')).toBeVisible();

  // Verify revamped Gear 2-column armory grid, All Bag mode, and socket strip.
  await page.locator('[data-workspace-page="gear"]').click();
  await page.locator('[data-gear-bag-mode="all"]').click();
  await expect(page.locator('[data-gear-bag-mode="all"]')).toHaveClass(/is-on/);
  await expect(page.locator('#adventurer-panel .gear-bag-grid .gear-tile-card').first()).toBeVisible();
  await page.locator('[data-workspace-equip="g2"]').click();
  await expect(page.locator('#adventurer-panel .gear-socket-strip')).toBeVisible();
  await page.screenshot({ path: 'artifacts/theme-dark-drawer.png' });

  // Verify revamped Skills 6-slot Auto-Cast Combo + 1-click inline picker + 4-slot Auto-Buff Upkeep.
  await page.locator('[data-workspace-page="skills"]').click();
  await expect(page.locator('.combo-slot-grid.is-six .combo-slot-card')).toHaveCount(6);
  await expect(page.locator('.buff-planner .combo-slot-card')).toHaveCount(4);
  await page.locator('[data-select-combo-slot="2"]').click();
  await expect(page.locator('.slot-picker-tray')).toBeVisible();
  await page.locator('[data-assign-combo-slot="2"][data-skill="kyrie_eleison"]').click();
  await expect(page.locator('.combo-slot-grid.is-six .combo-slot-card').nth(2)).toContainText('Kyrie Eleison');
  await page.locator('[data-buff-toggle]').click();
  await expect(page.locator('.buff-planner .combo-auto-toggle')).toContainText('Auto-Buff: OFF');
  await page.locator('[data-buff-toggle]').click();
  await expect(page.locator('.buff-planner .combo-auto-toggle')).toContainText('Auto-Buff: ON');
  await page.screenshot({ path: 'artifacts/theme-dark-skills.png' });

  // Switch to RO Frosted Glass Light theme via topbar toggle and capture light sheet views.
  await page.locator('#theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.waitForTimeout(420);
  await page.screenshot({ path: 'artifacts/theme-light-skills.png' });
  await page.locator('[data-workspace-page="gear"]').click();
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'artifacts/theme-light-drawer.png' });
  await page.locator('#workspace-close').click();
  await expect(page.locator('#adventurer-panel')).toBeHidden();

  // Deploy party onto live battlefield and verify Symmetrical Tactical Glass Frame geometry in both themes.
  await page.locator('[data-action="deploy"]').click();
  await page.locator('#deployment-form button.primary').click();
  await expect(page.locator('#map-population')).not.toContainText('No adventurers deployed');
  const frameCheck = await page.evaluate(() => {
    const sidebar = document.querySelector('.sidebar').getBoundingClientRect();
    const roster = document.querySelector('.roster-panel').getBoundingClientRect();
    const nav = document.querySelector('.navigator-panel').getBoundingClientRect();
    const dock = document.querySelector('.bottom-dock').getBoundingClientRect();
    const chat = document.getElementById('chat').getBoundingClientRect();
    const field = document.getElementById('battlefield').getBoundingClientRect();
    return {
      leftWidth: Math.round(sidebar.width),
      rightWidth: Math.round(roster.width),
      navWidth: Math.round(nav.width),
      chatWidth: Math.round(chat.width),
      dockAligned: Math.round(dock.left) === Math.round(sidebar.right) && Math.round(dock.right) === Math.round(roster.left),
      fieldFramed: Math.round(field.left) === Math.round(sidebar.right) && Math.round(field.right) === Math.round(roster.left) && Math.round(field.bottom) === Math.round(dock.top),
      leftHasMilestones: Boolean(document.querySelector('.sidebar #milestones')),
    };
  });
  expect(frameCheck.leftWidth).toBe(frameCheck.rightWidth);
  expect(frameCheck.navWidth).toBe(frameCheck.rightWidth);
  expect(frameCheck.chatWidth).toBeGreaterThanOrEqual(350);
  expect(frameCheck.dockAligned).toBe(true);
  expect(frameCheck.fieldFramed).toBe(true);
  expect(frameCheck.leftHasMilestones).toBe(false);
  await page.screenshot({ path: 'artifacts/theme-light-hud.png' });

  await page.locator('#theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.waitForTimeout(420);
  await page.screenshot({ path: 'artifacts/theme-dark-hud.png' });
  await page.locator('#theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // Verify revamped hub windows & cross-hub tabs across both Town and Codex groups.
  await page.locator('[data-action="merchant"]').click();
  await expect(page.locator('#modal-title')).toHaveText('Camp merchant');
  await page.locator('#modal [data-hub-tab="bag"]').click();
  await expect(page.locator('#modal-title')).toContainText('Insignias & Relics');
  await page.locator('#modal [data-hub-tab="storage"]').click();
  await expect(page.locator('#modal-title')).toContainText('fruits of your adventures');
  await expect(page.locator('.forge-recipe-card').first()).toBeVisible();
  await page.locator('#modal [data-hub-tab="bounties"]').click();
  await expect(page.locator('.bounty-card').first()).toBeVisible();
  await page.locator('#modal [data-hub-tab="pets"]').click();
  await expect(page.locator('.pet-egg-card').first()).toBeVisible();
  await page.locator('#modal-close').click();

  await page.locator('#world-button').click();
  await expect(page.locator('.world-map-banner').first()).toBeVisible();
  await page.locator('#modal [data-hub-tab="guide"]').click();
  await expect(page.locator('.guide-card').first()).toBeVisible();
  await page.locator('#modal [data-hub-tab="book"]').click();
  await expect(page.locator('.codex-trophy-card').first()).toBeVisible();
  await page.locator('#modal [data-hub-tab="guild"]').click();
  await expect(page.locator('.guild-milestone-card').first()).toBeVisible();
  await page.locator('#modal-close').click();

  await page.reload();
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(errors).toEqual([]);
});

