import {test,expect} from '@playwright/test';

for(const width of [1440,920,390,320])test('Tower is a main-screen destination next to Tavern at '+width,async({page})=>{
  test.setTimeout(70000);
  await page.setViewportSize({width,height:width<680?844:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('https://**',r=>r.abort());
  await page.goto('/?hud-demo=1&tavern-preview=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:35000});
  const entry=page.locator('[data-tower-practice]:visible');
  const tavern=page.locator('[data-action="open-tavern"]:visible');
  await expect(entry).toHaveCount(1);
  await expect(tavern).toHaveCount(1);
  expect(await entry.evaluate((e,mobile)=>mobile
    ? !!e.closest('#field-hud-nav') && e.previousElementSibling?.matches('[data-action="open-tavern"]') &&
      e.previousElementSibling?.previousElementSibling?.matches('[data-hub-tab="merchant"]')
    : e.matches('#tower-entry.map-region.tavern-entry') && e.nextElementSibling?.matches('[data-action="open-tavern"]') &&
      e.previousElementSibling?.matches('#map-list'),width<=680)).toBe(true);
  if(width>920){
    const a=await entry.boundingBox(),b=await tavern.boundingBox();
    expect(a.y+a.height).toBeLessThanOrEqual(b.y);
    expect(a.width).toBe(b.width);
  }
  if(process.env.TOWER_CAPTURE==='1'&&width===1440)await page.screenshot({path:'../Tower-Entry-Desktop.png'});
  await entry.click();
  await expect(page.getByRole('heading',{name:'Challenger Tower',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Enter Tower',exact:true})).toBeEnabled();
  await expect(page.locator('#modal')).toContainText('Preview only: No loot is awarded.');
  await expect(page.locator('#modal')).not.toContainText('Owner live test:');
  await expect(page.locator('#modal')).toContainText('Enchanting Dust only');
  await page.locator('#modal-close').click();
  if(width>=1440){
    await page.locator('#field-hud-nav').getByRole('button',{name:'Quests',exact:true}).click();
    await page.locator('#modal').getByRole('button',{name:'Expeditions',exact:true}).click();
    await expect(page.locator('#modal [data-tower-practice]')).toHaveCount(0);
  }
});
