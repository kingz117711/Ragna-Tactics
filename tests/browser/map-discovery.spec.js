import { test, expect } from '@playwright/test';
import { createGame, command } from '../../src/sim.js';
import { encodeSave } from '../../src/persistence.js';
import { ATLAS_REGIONS } from '../../src/atlas.js';

for (const viewport of [{width:1440,height:900}, {width:390,height:844}, {width:1024,height:600}]) {
  test(`deployment puts the viewed field first and keeps confirmation accessible at ${viewport.width}x${viewport.height}`, async ({page}) => {
    await page.setViewportSize(viewport);
    const errors=[]; page.on('pageerror',error=>errors.push(error.message));
    await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
    await page.locator('[data-map-region="morroc"]').click();
    await page.locator('[data-map="morroc-mesa"]').click();
    await page.locator('[data-action="deploy"]').click();
    await expect(page.locator('input[name="destination"]:checked')).toHaveValue('morroc-mesa');
    await expect(page.locator('.deploy-map:visible').first()).toHaveAttribute('data-deploy-map','morroc-mesa');
    const button=page.locator('#deployment-form button.primary');
    await expect(button).toBeInViewport();
    const bounds=await page.evaluate(()=>{ const modal=document.querySelector('#modal').getBoundingClientRect(), btn=document.querySelector('#deployment-form button.primary').getBoundingClientRect(); return {top:btn.top,bottom:btn.bottom,modalBottom:modal.bottom}; });
    expect(bounds.bottom).toBeLessThanOrEqual(bounds.modalBottom);
    await page.screenshot({path:`artifacts/deployment-${viewport.width}x${viewport.height}.png`,animations:'disabled'});
    await page.locator('#deploy-search').fill('biolabs 3f');
    await expect(page.locator('[data-deploy-map="biolabs-3f"]')).toBeVisible();
    await page.locator('input[name="destination"][value="biolabs-3f"]').check();
    await expect(page.locator('#deploy-selected')).toHaveText('Biolabs 3F');
    await page.locator('#deploy-search').fill('');
    await page.locator('#deploy-region').selectOption('payon-alberta');
    await page.locator('input[name="destination"][value="forest"]').check();
    await expect(page.locator('#deploy-selected')).toHaveText('Payon Forest');
    await expect(button).toBeInViewport();
    expect(errors).toEqual([]);
  });
}

test('all maps are reachable directly through ten illustrated region panels', async ({page}) => {
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await expect(page.locator('#map-list [data-map-region]')).toHaveCount(10);
  for (const region of ATLAS_REGIONS) {
    const button=page.locator(`[data-map-region="${region.id}"]`);
    await button.click();
    const maps=page.locator('#map-destinations [data-map]');
    await expect(maps).toHaveCount(region.destinations.length);
    expect(await maps.evaluateAll(nodes=>nodes.map(node=>node.dataset.map))).toEqual(region.destinations.map(map=>map.id));
  }
  await page.screenshot({path:'artifacts/regions-navigation.png',animations:'disabled'});
});

test('atlas search finds matches in multiple regions without extra filtering', async ({page}) => {
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.getByRole('button',{name:/World atlas/}).click();
  await page.locator('#atlas-search').fill('poring');
  await expect(page.locator('[data-atlas-map="meadow"]')).toBeVisible();
  const sections = page.locator('#atlas-results .atlas-region');
  expect(await sections.count()).toBeGreaterThan(1);
  await page.locator('#atlas-search').fill('no such place xyz');
  await expect(page.locator('.atlas-empty')).toBeVisible();
});


test('atlas roundtrip preserves the chosen deployment group', async ({page}) => {
  const state=createGame(); state.milestones.forestKills=35;
  command(state,{type:'recruit',name:'Nia'});
  command(state,{type:'party',ids:['c1','c2'],name:'First party'});
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
  await page.goto('/'); await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('#roster [data-character="c3"]').click();
  await page.locator('[data-action="deploy"]').click();
  await page.locator('input[name="group"][value="selection"]').check();
  await page.getByRole('button',{name:/Browse the world atlas/}).click();
  await page.locator('[data-atlas-region="payon-alberta"]').click();
  await page.locator('[data-atlas-map="forest"]').click();
  await expect(page.locator('input[name="group"][value="selection"]')).toBeChecked();
  await expect(page.locator('input[name="destination"]:checked')).toHaveValue('forest');
  await page.locator('#deployment-form button.primary').click();
  const characters=await page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters);
  expect(characters.find(c=>c.id==='c3').mapId).toBe('forest');
  expect(characters.find(c=>c.id==='c1').mapId).toBeNull();
});
