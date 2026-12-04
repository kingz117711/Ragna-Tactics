import {expect,test} from '@playwright/test';
const path='/src/skill-review.html?preset=renewal';
test('new Renewal FX compares verified choices without exposing old votes',async ({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().includes('/src/'))errors.push(r.url());});
  await page.goto(path+'&skill=wl_tetra_vortex');
  await expect(page.locator('#review-renewal-summary')).toContainText('New integrated skills only');
  await expect(page.locator('#review-name')).toHaveText('Tetra Vortex');
  await expect(page.locator('#review-selected-link')).toHaveAttribute('href',/codex-early-fx.*preset=selected/);
  await expect(page.locator('#review-play')).toHaveText('Play both effects');
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
  await expect(page.locator('#review-prontera-status')).toHaveAttribute('data-state','playing',{timeout:15000});
  assertNoErrors(errors);
});
test('a newly added unmatched route remains playable on Tactics only',async ({page})=>{
  await page.goto(path+'&skill=wl_frost_misty');
  await expect(page.locator('#review-name')).toHaveText('Frost Misty');
  await expect(page.locator('#review-prontera')).toBeHidden();
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
});
function assertNoErrors(errors){
  expect(errors).toEqual([]);
}
test('Solar Explosion replays the real setup chain without a Grind substitute',async ({page})=>{
  await page.goto(path+'&skill=se_solar_explosion');
  await expect(page.locator('#review-name')).toHaveText('Solar Explosion');
  await expect(page.locator('#review-prontera')).toBeHidden();
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
});
test('saved Renewal choices keep donor aliases, Ragna picks, and unlisted comparisons separate',async ({page})=>{
  await page.goto('/src/skill-review.html?preset=renewal-selected&skill=rg_banishing_point');
  await expect(page.locator('#review-count')).toHaveText('42 of 42 selected skills');
  await expect(page.locator('#review-preset-summary')).toContainText('37 Prontera visuals · 5 Ragna visuals');
  await expect(page.locator('#review-coverage')).toContainText('Chosen · Prontera Grind / Vanishing Point');
  await expect(page.locator('#review-ragna')).toBeHidden();
  await page.locator('#review-play').click();
  await expect(page.locator('#review-prontera-status')).toHaveAttribute('data-state','playing',{timeout:15000});
  await page.locator('[data-review-skill="rk_sonic_wave"]').click();
  await expect(page.locator('#review-coverage')).toContainText('Chosen · Ragna Tactics');
  await expect(page.locator('#review-prontera')).toBeHidden();
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
  await expect(page.locator('[data-review-skill="wl_frost_misty"]')).toHaveCount(0);
  await page.locator('#review-renewal-link').click();
  await expect(page.locator('[data-review-skill="wl_frost_misty"]')).toBeVisible();
});
