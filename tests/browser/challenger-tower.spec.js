import {test,expect} from '@playwright/test';

test('arena gallery stages the native roster, second waves, ascent and Endless without an account',async({page})=>{
  test.setTimeout(90000);
  const failures=[];
  page.on('pageerror',e=>failures.push(e.message));
  page.on('request',r=>{if(r.method()!=='GET'||r.url().includes('/api/'))failures.push(r.url());});
  await page.goto('/src/challenger-tower/preview.html');
  const canvas=page.locator('canvas');
  const inspect=async(f,n)=>{
    await expect(canvas).toHaveAttribute('data-floor',String(f),{timeout:15000});
    await expect(canvas).toHaveAttribute('data-units',String(n));
    expect(await canvas.evaluate(c=>{
      const g=c.getContext('2d');
      const colors=new Set();
      for(let x=220;x<1400;x+=32)for(let y=180;y<800;y+=32){
        const rgba=g.getImageData(x,y,1,1).data;
        if(rgba[3])colors.add(String(rgba));
      }
      return colors.size;
    })).toBeGreaterThan(180);
  };
  await inspect(10,8);
  for(const [i,f] of [10,20,60,80,100].entries()){
    await page.locator('nav button').nth(i).click();
    await inspect(f,8);
  }
  await expect(page.locator('#next')).toBeDisabled();
  await page.selectOption('#view','clear');
  await inspect(100,5);
  await page.selectOption('#view','empty');
  await inspect(100,0);
  await page.selectOption('#view','0');
  await page.locator('#back').click();
  await inspect(99,11);
  await page.selectOption('#view','1');
  await inspect(99,11);
  await page.locator('#walk').check();
  await page.setViewportSize({width:360,height:780});
  await page.selectOption('#mode','endless');
  await page.fill('#floor','101');
  await page.locator('#floor').press('Tab');
  await inspect(101,10);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  expect(failures).toEqual([]);
});

test('fallback still renders the room without WebGL2',async({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...options){
      return type==='webgl2'?null:original.call(this,type,...options);
    };
  });
  await page.goto('/src/challenger-tower/preview.html?floor=27');
  await expect(page.locator('canvas')).toHaveAttribute('data-terrain','canvas',{timeout:20000});
  await expect(page.locator('canvas')).toHaveAttribute('data-units','13');
  expect(await page.locator('canvas').evaluate(c=>c.getContext('2d').getImageData(800,550,1,1).data[3])).toBe(255);
});
