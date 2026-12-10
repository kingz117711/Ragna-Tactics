import { test, expect } from '@playwright/test';
import { createGame } from '../../src/sim.js';
import { FORGE } from '../../src/data.js';
import { encodeSave } from '../../src/persistence.js';

test('long-term insignia recipe shows real sources and can be forged in the vault', async ({page}) => {
  const s=createGame(); Object.assign(s.inventory.materials,FORGE.frontier_emblem.materials);
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#storage-button').click();
  const card=page.locator('.forge-recipe-card').filter({hasText:'Frontier insignia'});
  await expect(card).toContainText('28,800/28,800');
  await expect(card.locator('[title*="Found in:"]').first()).toHaveAttribute('title',/South Prontera/);
  await card.locator('[data-forge="frontier_emblem"]').click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  expect(saved.inventory.equipment.frontier_emblem).toBe(1);
  expect(saved.inventory.materials.Jellopy).toBe(0);
  expect(errors).toEqual([]);
});

test('roster milestone UI shows hunt progress instead of MVP requirements', async ({page}) => {
  const s=createGame(); s.milestones.forestKills=35;
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#guild-button').click();
  const milestones=page.locator('.guild-milestone-grid');
  await expect(milestones).toContainText('35 / 35');
  await expect(milestones).toContainText('Defeat 5 field minibosses');
  await expect(milestones).toContainText('Hunt 15 minibosses across 3 fields');
  await expect(milestones).not.toContainText('Baphomet');
});

test('early field miniboss tokens remain visible, with no retired exchange', async ({page}) => {
  const s=createGame(); s.inventory.minibossTokens.meadow=20;
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#storage-button').click();
  await expect(page.locator('[data-token-field="meadow"]')).toContainText('Your tokens are kept.');
  await expect(page.locator('[data-miniboss-exchange="meadow"]')).toHaveCount(0);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  expect(saved.inventory.minibossTokens.meadow).toBe(20);
  expect(saved.inventory.equipment.guard).toBe(0);
});

test('regional insignia shows its real source maps and can be forged', async ({page}) => {
  const s=createGame(); Object.assign(s.inventory.materials,FORGE.glacial_emblem.materials);
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#storage-button').click();
  const card=page.locator('.forge-recipe-card').filter({hasText:'Glacial insignia'});
  await expect(card.locator('[title*="Found in:"]').first()).toHaveAttribute('title',/Ice/);
  await card.locator('[data-forge="glacial_emblem"]').click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  expect(saved.inventory.equipment.glacial_emblem).toBe(1);
  expect(saved.inventory.materials['Ice Heart']).toBe(0);
});

test('previously earned retired miniboss cards and collection records remain usable', async ({page}) => {
  const s=createGame(); delete s.fieldMinibossVersion;
  s.inventory.cards.darkLord=2; s.collection.cards.darkLord=1; s.collection.monsters.darkLord=3;
  s.characters[0].equipment='reliquary';
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#book-button').click();
  await expect(page.locator('#modal')).toContainText('Dark Lord Card');
  await expect(page.locator('#modal')).toContainText('3 defeated');
  await page.locator('#modal-close').click();
  await page.locator('#roster [data-character="c1"]').first().click({button:'right'});
  await page.locator('[data-workspace-page="gear"]').click();
  await page.locator('[data-workspace-detail="equipment"]').click();
  await expect(page.locator('[data-socket="darkLord"]')).toBeEnabled();
  await page.locator('[data-socket="darkLord"]').click();
  await expect.poll(async()=>JSON.parse(await page.evaluate(()=>localStorage.getItem('ragna-tactics:save:v1'))).state.characters[0].card).toBe('darkLord');
  expect(errors).toEqual([]);
});

test('retired cards remain available in the individual gear socket strip', async ({page}) => {
  const s=createGame();s.inventory.cards.darkLord=1;
  s.inventory.gear={knife:1};s.inventory.gearItems=[{uid:'test_knife',itemId:'knife',refine:0,affixes:[]}];
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/');await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c1"]').first().click({button:'right'});
  await page.locator('[data-workspace-page="gear"]').click();
  await page.locator('[data-workspace-equip="test_knife"]').click();
  await page.locator('[data-socket-picker-toggle]').click();
  await page.locator('[data-socket-picker-card="darkLord:0"]').click();
  await expect(page.locator('[data-workspace-socket="darkLord"]')).toBeVisible();
  await page.locator('[data-workspace-socket="darkLord"]').click();
  await expect.poll(async()=>JSON.parse(await page.evaluate(()=>localStorage.getItem('ragna-tactics:save:v1'))).state.characters[0].gear.weapon.cards).toEqual(['darkLord']);
  expect(errors).toEqual([]);
});

test('the vault lists every field MVP encounter with its clear state', async ({page}) => {
  const s=createGame();
  // One encounter has paid a first clear; the rest have never been met.
  s.mvpRewards={version:1,bosses:{eddga:{firstClearDone:true,rewardedAt:Math.floor(s.time),rewardedKills:1,attempts:2,kills:2}}};
  s.milestones.mvpKills=1; s.milestones.mvpMaps={eddga:1};
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#storage-button').click();
  const rows=page.locator('[data-mvp-row]');
  await expect(rows).toHaveCount(10);
  // A cleared encounter shows its recorded clears and attempts.
  const eddga=page.locator('[data-mvp-row="eddga"]');
  await expect(eddga).toContainText('Eddga');
  await expect(eddga).toContainText('1 rewarded clear');
  await expect(eddga).toContainText('2 attempts');
  // Both outcomes stay readable: inside the window it must not read as claimable.
  await expect(eddga.locator('[data-mvp-status]')).toContainText(/Reward (in|available)/);
  // An encounter with no authentic art is inactive, never claimable.
  const blocked=page.locator('[data-mvp-row="osiris"] [data-mvp-status]');
  await expect(blocked).toHaveText('Awaiting authentic art');
  expect(errors).toEqual([]);
});
