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

test('field miniboss tokens can be exchanged in the vault', async ({page}) => {
  const s=createGame(); s.inventory.minibossTokens.meadow=20;
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#storage-button').click();
  await page.locator('[data-miniboss-exchange="meadow"][data-item="guard"]').click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state);
  expect(saved.inventory.minibossTokens.meadow).toBe(0);
  expect(saved.inventory.equipment.guard).toBe(1);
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
