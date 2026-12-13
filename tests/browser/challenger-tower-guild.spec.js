import {test,expect} from '@playwright/test';

test('guild practice launches a detached roster and can end safely',async({page})=>{
  test.setTimeout(150000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args);};
  });
  await page.goto('/?hud-demo=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:60000});
  await page.locator('#field-hud-nav').getByRole('button',{name:'Quests',exact:true}).click();
  await page.locator('#modal').getByRole('button',{name:'Expeditions',exact:true}).click();
  await page.getByRole('button',{name:'Choose practice party'}).click();
  const selected=page.locator('[data-tower-character]:checked');
  expect(await selected.count()).toBeGreaterThan(0);
  const names=await selected.evaluateAll(els=>els.map(e=>e.parentElement.textContent.trim().split(' · ')[0]));
  await page.getByRole('button',{name:'Enter practice'}).click();
  const practice=page.frameLocator('#tower-practice-frame');
  await expect(practice.locator('.notice')).toContainText('Guild practice');
  await expect(practice.locator('#frame')).toHaveAttribute('data-ready','true',{timeout:90000});
  await expect(practice.locator('#party span')).toHaveCount(names.length);
  for(const name of names)await expect(practice.locator('#party')).toContainText(name);
  await expect(practice.locator('#test-level')).toBeHidden();
  await practice.getByRole('button',{name:'Ready',exact:true}).click();
  await expect(practice.locator('#frame')).toHaveAttribute('data-phase','combat',{timeout:30000});
  await practice.getByRole('button',{name:'End run'}).click();
  await expect(practice.locator('#frame')).toHaveAttribute('data-phase','leave');
  await page.locator('#modal-close').click();
  expect(errors).toEqual([]);
});
