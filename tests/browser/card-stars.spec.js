import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for (const width of [1440,390]) test(`card star costs, confirmation and save reload at ${width}px`, async ({page}) => {
  await page.setViewportSize({width,height:900});
  const fixture=createGame(41);
  fixture.inventory.cards.pupa=7;
  await page.addInitScript(raw=>{
    const key='ragna-tactics:save:v1';
    if (!localStorage.getItem(key)) localStorage.setItem(key,raw);
  },encodeSave(fixture));
  const inventory=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.inventory);
  const openCards=async()=>{
    await page.locator('#bag-button').click();
    await page.locator('[data-bag-station="cards"]').click();
  };
  const pupa=page.locator('.card-star-grid .ro-card-tile').filter({hasText:'Pupa Card'});
  await page.goto('/?skip-login=1');
  await openCards();
  for (const [rank,cost] of [[0,1],[1,2],[2,3]]) {
    const button=pupa.locator(`[data-card-upgrade="pupa"][data-card-stars="${rank}"]`);
    const summary=button.locator('xpath=..').locator('summary');
    await summary.click();
    await expect(summary).toContainText(`${cost} extra 0★`);
    if (rank===0) expect((await inventory()).cards.pupa).toBe(7);
    await button.click();
    await expect(pupa.getByText(`${rank+1}★ · ×1`,{exact:true})).toBeVisible();
  }
  expect((await inventory()).rankedCards.pupa).toEqual({'3':1});
  expect((await inventory()).cards.pupa).toBe(0);
  expect(await page.locator('#modal-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.reload();
  await openCards();
  await expect(pupa.getByText('3★ · ×1',{exact:true})).toBeVisible();
  await expect(pupa.getByText('Maximum rank')).toBeVisible();
});
