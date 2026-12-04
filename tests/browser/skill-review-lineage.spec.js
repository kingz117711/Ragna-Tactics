import {test,expect} from '@playwright/test';

for(const width of [1440,390])test(`Guillotine Cross shows its own skills and inheritance at ${width}px`,async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width,height:900});
  await page.goto('/src/skill-review.html?job=guillotineCross');
  const stage=page.locator('#review-stage'),list=page.locator('#review-list');
  await expect(stage).toHaveAttribute('data-wardrobe','guillotineCross');
  await expect(page.locator('#review-lineage')).toHaveText('2 class-specific · 16 inherited');
  await expect(list.locator('button')).toHaveCount(18);
  await expect(list.locator('button').first()).toContainText('Cross Impact');
  await expect(list.locator('[data-review-skill="sonic_blow"]')).toContainText('Inherited');
  await list.locator('[data-review-skill="sonic_blow"]').click();
  await expect(page.locator('#review-origin')).toContainText('INHERITED · ASSASSIN');
  await page.getByLabel('Include inherited skills').uncheck();
  await expect(list.locator('button')).toHaveCount(2);
  await expect(page.locator('#review-lineage')).toHaveText('2 class-specific · 16 inherited');
  const quick=page.getByRole('navigation',{name:'Latest effects to review'});
  await quick.getByRole('button',{name:'Guillotine Cross'}).click();
  await expect(page.locator('#review-name')).toHaveText('Rolling Cutter');
  await page.locator('#review-play').click();
  await expect(stage).toHaveAttribute('data-replay-mode','combat');
  await expect(page.locator('#review-feedback')).toContainText(/actual target HP removed/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('one-click FX review jumps to a shareable real-cast preview',async({page})=>{
  await page.goto('/src/skill-review.html');
  const quick=page.getByRole('navigation',{name:'Latest effects to review'});
  await quick.getByRole('button',{name:'Judex',exact:true}).click();
  await expect(page.locator('#review-name')).toHaveText('Judex');
  await expect(page).toHaveURL(/job=archBishop&skill=judex/);
  await page.locator('#review-play').click();
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
  await expect(page.locator('#review-feedback')).toContainText(/actual target HP removed/);
});
