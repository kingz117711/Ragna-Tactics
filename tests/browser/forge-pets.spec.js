import { test, expect } from '@playwright/test';
import { createGame } from '../../src/sim.js';
import { FORGE } from '../../src/data.js';
import { encodeSave } from '../../src/persistence.js';
import { PET_GRADES } from '../../src/pets.js';

for (const [width,height] of [[1440,900],[390,844]]) {
  test(`Forge and Incubator keep recognizable, usable controls at ${width}px`, async ({page},testInfo) => {
    await page.setViewportSize({width,height});
    const state = createGame();
    state.inventory.zeny = 100000000;
    Object.assign(state.inventory.materials,FORGE.frontier_emblem.materials);
    state.inventory.eggs.common = 2;
    await page.addInitScript(save => localStorage.setItem('ragna-tactics:save:v1',save),encodeSave(state));
    await page.goto('/?skip-login=1');
    await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    const modal=page.locator('#modal');
    await page.locator('#storage-button').click();
    const forge=modal.getByRole('region',{name:'Forge recipes'});
    const vault=modal.getByRole('complementary',{name:'Vault storage'});
    await expect(forge.getByRole('heading',{name:'Forge recipes'})).toBeVisible();
    await expect(vault.getByRole('heading',{name:'Vault storage'})).toBeVisible();
    await expect(forge.locator('.forge-station-mark img')).toHaveAttribute('src',/forge.svg$/);
    await expect(vault.locator('.forge-station-mark img')).toHaveAttribute('src',/vault.svg$/);
    await expect(forge.locator('.forge-bench-note')).toContainText(/\d+ of \d+ ready/);
    const card=forge.locator('.forge-recipe-card').filter({hasText:'Frontier insignia'}).first();
    await expect(card).toContainText('Ready to forge');
    const body=modal.locator('#modal-body');
    expect(await body.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    await modal.screenshot({path:testInfo.outputPath('forge.png'),animations:'disabled'});
    const jump=modal.getByRole('navigation',{name:'Forge and Vault sections'});
    await jump.getByRole('button',{name:'Vault storage'}).click();
    await expect(vault).toBeFocused();
    await expect(vault.getByRole('heading',{name:'Vault storage'})).toBeInViewport();
    await jump.getByRole('button',{name:'Forge recipes'}).click();
    await expect(forge).toBeFocused();
    await card.getByRole('button',{name:'Forge',exact:true}).click();
    await expect.poll(async()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.inventory.equipment.frontier_emblem)).toBe(1);
    await expect(card).toContainText('Missing requirements');

    await modal.locator('[data-hub-tab="pets"]').click();
    await modal.getByRole('button',{name:'Incubator',exact:true}).click();
    const incubator=modal.getByRole('region',{name:'Egg incubator'});
    await expect(incubator.locator('.pet-egg-card')).toHaveCount(4);
    const urls=await incubator.locator('.pet-egg-card img').evaluateAll(xs=>xs.map(x=>x.getAttribute('src')));
    expect(urls).toEqual(PET_GRADES.map(g=>`/assets/camp-icons/egg-${g}.svg`));
    await expect.poll(()=>incubator.locator('.pet-egg-card img').evaluateAll(xs=>xs.every(x=>x.complete&&x.naturalWidth>0))).toBe(true);
    expect(await body.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    await expect(incubator.getByRole('heading',{name:'Legendary egg'})).toBeVisible();
    await expect(incubator.getByRole('button',{name:'Hatch 1 Legendary egg'})).toBeDisabled();
    await modal.screenshot({path:testInfo.outputPath('eggs.png'),animations:'disabled'});
    await incubator.getByRole('button',{name:'Hatch 1 Common egg'}).click();
    await expect(incubator.locator('[data-egg-grade="common"]')).toContainText('1 carried');
  });
}
