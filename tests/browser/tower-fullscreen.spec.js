import {test,expect} from '@playwright/test';

test('Tower desktop full screen increases field height and keeps the fight and controls',async({page})=>{
  test.setTimeout(90000);
  await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('https://**',r=>r.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:35000});
  await page.locator('[data-tower-practice]:visible').click();
  await page.getByRole('button',{name:'Enter Tower',exact:true}).click();
  const field=page.locator('.battlefield'), controls=page.getByRole('region',{name:'Tower controls'});
  await expect(controls).toBeVisible();
  const current=await field.boundingBox();
  if(process.env.TOWER_CAPTURE==='1')await page.screenshot({path:'../Tower-Front-Desktop.png'});
  await controls.getByRole('button',{name:'Full screen',exact:true}).click();
  await expect(page.locator('body')).toHaveClass(/tower-fullscreen/);
  await expect.poll(async()=>(await field.boundingBox()).height).toBeGreaterThan(current.height+35);
  await expect(controls.getByRole('button',{name:'Ready',exact:true})).toBeVisible();
  if(process.env.TOWER_CAPTURE==='1'){
    await page.screenshot({path:'../Tower-Full-Screen.png'});
    console.log('Tower scene field heights (desktop mode to full screen):',Math.round(current.height),Math.round((await field.boundingBox()).height));
  }
  await expect(controls.getByRole('button',{name:'Exit full screen',exact:true})).toBeVisible();
  await controls.getByRole('button',{name:'Exit full screen',exact:true}).click();
  await expect(page.locator('body')).not.toHaveClass(/tower-fullscreen/);
  await expect(controls).toContainText('Floor 1');
  await expect.poll(async()=>Math.abs((await field.boundingBox()).height-current.height)).toBeLessThan(1);
  await controls.getByRole('button',{name:'Leave Tower',exact:true}).click();
  await expect(controls).toHaveCount(0);
  expect(errors).toEqual([]);
});
