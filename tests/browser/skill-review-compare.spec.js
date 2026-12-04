import {expect,test} from '@playwright/test';

test('compares the real Prontera FX with Ragna and exports explicit picks',async({page})=>{
  await page.goto('/src/skill-review.html?job=assassin&inherited=0&skill=grimtooth');
  await expect(page.locator('#review-match')).toContainText('Assassin / Grimtooth');
  await page.getByRole('button',{name:'Play both',exact:true}).click();
  await expect(page.locator('.prontera-canvas')).toHaveAttribute('data-rendered','true',{timeout:18000});
  await expect(page.locator('.prontera-canvas')).toHaveAttribute('data-prontera-skill','grim');
  await expect(page.locator('#review-stage')).toHaveAttribute('data-replay-mode','combat');
  await page.getByRole('button',{name:'Pick Prontera',exact:true}).click();
  await page.getByRole('button',{name:'Copy my choices',exact:true}).click();
  await expect(page.locator('#review-picks')).toHaveValue('Grimtooth: Prontera Grind (Grimtooth)');
  await page.reload();
  await expect(page.getByRole('button',{name:'Pick Prontera',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.locator('#review-matches-only').check();
  await expect(page.locator('[data-review-skill="grimtooth"]')).toBeVisible();
  await expect(page.locator('[data-review-skill="meteor_assault"]')).toHaveCount(0);
});
