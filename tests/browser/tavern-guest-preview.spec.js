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

test('a new hair dye persists in the room and on the controlled actor',async({page})=>{
 test.setTimeout(80000);
 await page.emulateMedia({reducedMotion:'reduce'});
 const bank=[];
 page.on('request',r=>{if(new URL(r.url()).pathname.endsWith('/seated-hair-bank-v2.js'))bank.push(r.url());});
 await page.goto('/?skip-login=1&tavern-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:45000});
 await page.getByRole('button',{name:'Tavern',exact:true}).click();
 const view=page.frameLocator('.private-tavern iframe');
 const canvas=view.locator('#canvas');
 await expect(canvas).toHaveAttribute('data-actor-ids','guest-1,guest-2');
 expect(bank).toHaveLength(0);
 await page.getByRole('button',{name:'Wardrobe',exact:true}).click();
 await page.locator('[data-hair-style]').selectOption('42');
 await page.locator('[data-hair-dye]').selectOption({label:'Deep Teal'});
 await page.getByRole('button',{name:'Apply look'}).click();
 await expect(page.locator('[data-look-status]')).toContainText('Look saved');
 await page.locator('#modal-close').click();
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:42:11/);
 expect(bank).toHaveLength(1);
 await page.locator('#tavern-control').selectOption('guest-1');
 const old=await canvas.getAttribute('data-position');
 await page.keyboard.down('d');
 await expect.poll(()=>canvas.getAttribute('data-position')).not.toBe(old);
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:42:11/);
 await page.keyboard.up('d');
 await page.reload();
 await expect(page.locator('#loading')).toBeHidden({timeout:45000});
 await page.getByRole('button',{name:'Tavern',exact:true}).click();
 await expect(canvas).toHaveAttribute('data-native-hair',/guest-1:42:11/);
});
