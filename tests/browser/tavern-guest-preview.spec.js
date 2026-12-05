import {test,expect} from '@playwright/test';

for (const width of [1440,390]) test('Tavern guest preview opens without an account at '+width, async({page})=>{
  test.setTimeout(75000);
  await page.setViewportSize({width,height:width===390?844:1000});
  const accountCalls=[];
  page.on('request',r=>{if (/\/api\/(?:auth|saves)(?:\/|$)|\.workers\.dev\//.test(r.url())) accountCalls.push(r.url());});
  await page.goto('/?skip-login=1&tavern-preview=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:45000});
  await page.getByRole('button',{name:'Tavern',exact:true}).click();
  await expect(page.getByRole('region',{name:'Tavern',exact:true})).toBeVisible();
  await expect(page.locator('[data-tavern-status]')).toBeHidden({timeout:30000});
  await page.getByRole('button',{name:'Wardrobe',exact:true}).click();
  await expect(page.locator('#modal-eyebrow')).toHaveText('TAVERN FITTING ROOM');
  expect(accountCalls).toEqual([]);
});
