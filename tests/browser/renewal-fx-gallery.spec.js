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
