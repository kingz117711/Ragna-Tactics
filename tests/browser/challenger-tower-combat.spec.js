import {test, expect} from '@playwright/test';

test('detached combat lab runs a floor without touching player storage or issuing writes', async ({page}) => {
  test.setTimeout(120000);
  const failures=[];
  page.on('pageerror',error=>failures.push(error.message));
  page.on('request',request=>{if(request.method()!=='GET')failures.push(request.method()+' '+request.url());});
  // Exercise the fallback deterministically, including its ground projection.
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args);};
  });
  await page.goto('/src/challenger-tower/combat.html');
  const frame=page.locator('#frame');
  await expect(frame).toHaveAttribute('data-ready','true',{timeout:60000});
  await expect(frame).toHaveAttribute('data-terrain','canvas');
  await expect(frame).toHaveAttribute('data-floor','1');
  await expect(page.locator('#party span')).toHaveCount(5);
  await expect(page.getByText('Isolated prototype · no rewards or saves')).toBeVisible();
  await page.getByRole('button',{name:'Ready',exact:true}).click();
  await expect(frame).toHaveAttribute('data-phase','combat',{timeout:45000});
  await page.getByRole('button',{name:'End run'}).click();
  await expect(frame).toHaveAttribute('data-phase','leave');
  await expect(page.locator('#status')).toContainText('Test ended');
  expect(await page.evaluate(()=>localStorage.length)).toBe(0);
  await page.setViewportSize({width:360,height:780});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  expect(failures).toEqual([]);
});

test('combat lab starts with the perspective room when WebGL2 is available', async ({page}) => {
  test.setTimeout(120000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/src/challenger-tower/combat.html');
  await expect(page.locator('#frame')).toHaveAttribute('data-ready','true',{timeout:60000});
  await expect(page.locator('#frame')).toHaveAttribute('data-terrain','mesh');
  await expect(page.locator('#frame')).toHaveAttribute('data-phase','ready');
  expect(errors).toEqual([]);
});

test('test party clears floor one and advances to floor two', async ({page}) => {
  test.setTimeout(150000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args);};
  });
  await page.goto('/src/challenger-tower/combat.html');
  const frame=page.locator('#frame');
  await expect(frame).toHaveAttribute('data-ready','true',{timeout:60000});
  await page.getByRole('button',{name:'Ready',exact:true}).click();
  await expect(frame).toHaveAttribute('data-phase','combat',{timeout:30000});
  await expect(frame).toHaveAttribute('data-phase','cleared',{timeout:120000});
  await expect(page.locator('#status')).toContainText('no rewards');
  await page.getByRole('button',{name:'Next floor'}).click();
  await expect(frame).toHaveAttribute('data-floor','2',{timeout:60000});
  await expect(frame).toHaveAttribute('data-ready','true');
  await expect(frame).toHaveAttribute('data-phase','ready');
  expect(await page.evaluate(()=>localStorage.length)).toBe(0);
  expect(errors).toEqual([]);
});

test('boss review floor shows a timed warning without writing a save', async ({page}) => {
  test.setTimeout(120000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args);};
  });
  await page.goto('/src/challenger-tower/combat.html');
  const frame=page.locator('#frame');
  await expect(frame).toHaveAttribute('data-ready','true',{timeout:60000});
  await page.locator('#week').fill('0');
  await page.locator('#week').press('Tab');
  await expect(frame).toHaveAttribute('data-week','0');
  await expect(frame).toHaveAttribute('data-ready','true');
  await page.locator('#start-floor').fill('10');
  await page.locator('#start-floor').press('Tab');
  await expect(frame).toHaveAttribute('data-floor','10',{timeout:60000});
  await expect(frame).toHaveAttribute('data-ready','true');
  await page.locator('#test-level').fill('43');
  await page.locator('#test-level').press('Tab');
  await expect(frame).toHaveAttribute('data-test-level','43');
  await expect(frame).toHaveAttribute('data-ready','true');
  await page.selectOption('#boss-hp','10');
  await expect(frame).toHaveAttribute('data-mvp-hp','0.1');
  await expect(frame).toHaveAttribute('data-ready','true');
  await page.selectOption('#boss-atk','25');
  await expect(frame).toHaveAttribute('data-mvp-attack','0.25');
  await expect(frame).toHaveAttribute('data-ready','true');
  await page.getByRole('button',{name:'Ready',exact:true}).click();
  await expect(frame).toHaveAttribute('data-warning','burst',{timeout:45000});
  await expect(page.locator('#status')).toContainText('Burst');
  expect(await page.evaluate(()=>localStorage.length)).toBe(0);
  expect(errors).toEqual([]);
});
