import { test, expect } from '@playwright/test';
import { JOBS, skillCatalog } from '../../src/data.js';

test('every class shows its actual skill IDs and inheritance in the playable studio',async({page})=>{
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto('/src/skill-review.html');
  for(const job of Object.keys(JOBS)){
    await page.locator('#review-job').selectOption(job);
    const ids=await page.locator('[data-review-skill]').evaluateAll(nodes=>nodes.map(n=>n.dataset.reviewSkill).sort());
    expect(ids,job).toEqual(skillCatalog(job).map(([id])=>id).sort());
  }
  expect(errors).toEqual([]);
});

for(const [job,skill] of [['guillotineCross','cross_ripper_slasher'],['ranger','aimed_bolt']]){
  test(`replays a real ${skill} cast from the audited tree`,async({page})=>{
    await page.goto(`/src/skill-review.html?job=${job}&skill=${skill}`);
    await expect(page.locator('#review-stage')).toHaveAttribute('data-wardrobe',job);
    await page.locator('#review-play').click();
    await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
    await expect(page.locator('#review-feedback')).toContainText(/Replay finished · [1-9]\d* actual target HP removed/);
  });
}
