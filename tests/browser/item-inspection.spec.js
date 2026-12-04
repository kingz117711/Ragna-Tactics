import {test,expect} from '@playwright/test';

test('phone shops and forge expose original art without executing transactions',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
  await page.getByRole('button',{name:'Open camp merchant'}).click();
  const modal=page.locator('#modal');
  const preview=modal.locator('.item-preview-shop details').first();
  const buy=modal.locator('.item-preview-shop button[data-shop-buy]').first();
  await expect(preview.locator('img')).toHaveAttribute('src',/equipment-icons/);
  const initial=await buy.isDisabled();
  await preview.locator('summary').click();
  await expect(preview).toHaveAttribute('open','');
  expect(await buy.isDisabled()).toBe(initial);
  await modal.locator('[data-hub-tab="bag"]').click();
  await modal.locator('[data-bag-slot-filter="armor"]').click();
  await expect(modal.locator('[data-bag-slot-filter="armor"]')).toHaveClass(/is-on/);
  await modal.locator('[data-hub-tab="storage"]').click();
  const recipe=modal.locator('.forge-recipe-head details').first();
  await recipe.locator('summary').click();
  await expect(recipe).toHaveAttribute('open','');
  await expect(modal.locator('.forge-recipe-card').first()).toContainText(/Need|Ready|short/i);
  expect(await modal.locator('#modal-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
});
