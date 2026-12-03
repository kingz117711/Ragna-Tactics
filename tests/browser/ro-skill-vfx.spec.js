import {test,expect} from '@playwright/test';

test('guest FX panel plays multiple frames from the original Grand Cross texture',async({page},info)=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1&fx-preview=1');
  await expect(page.locator('#fx-playtest')).toBeVisible();
  await page.waitForFunction(()=>window.__ragnaDebug?.renderer.roSkillVfx.images.get('grandcross')?.naturalWidth>0);
  await page.evaluate(()=>{
    const ctx=window.__ragnaDebug.renderer.ctx,draw=ctx.drawImage.bind(ctx);
    window.grandCrossBlits=new Set();
    ctx.drawImage=function(source,...args){
      if(source.src?.endsWith('/ro-skill-fx/grandcross.webp'))window.grandCrossBlits.add(args.slice(0,2).join(','));
      return draw(source,...args);
    };
  });
  await page.getByRole('combobox',{name:'Original skill effect'}).selectOption('grand_cross');
  await page.getByRole('button',{name:'Play effect'}).click();
  await expect(page.locator('#fx-playtest-caption')).toContainText('Grand Cross');
  await page.waitForFunction(()=>window.grandCrossBlits.size>=4);
  await page.screenshot({path:info.outputPath('native-grand-cross.png')});
  await page.getByRole('button',{name:'Compare crits'}).click();
  await expect(page.locator('#fx-playtest-caption')).toContainText('skill crit sample');
  await page.waitForTimeout(180);
  await page.screenshot({path:info.outputPath('guest-crit-comparison.png')});
  expect(errors).toEqual([]);
});

test('the FX playtest panel stays out of regular gameplay',async({page})=>{
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#fx-playtest')).toBeHidden();
});

test('Fire Bolt shows both its client projectile and native impact on the guest battlefield',async({page},info)=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?skip-login=1&fx-preview=1');
  await expect(page.locator('#fx-playtest')).toBeVisible();
  await page.waitForFunction(()=>['fire-bolt-trail','firehit-one','firehit-two','firehit-three']
    .every(key=>window.__ragnaDebug?.renderer.roSkillVfx.images.get(key)?.naturalWidth>0));
  await page.evaluate(()=>{
    const ctx=window.__ragnaDebug.renderer.ctx,draw=ctx.drawImage.bind(ctx);
    window.fireBoltParts=new Set();
    ctx.drawImage=function(source,...args){
      if(/\/ro-skill-fx\/(fire-bolt-trail|firehit-(?:one|two|three))\.webp$/.test(source.src??''))window.fireBoltParts.add(source.src);
      return draw(source,...args);
    };
  });
  await page.getByRole('combobox',{name:'Original skill effect'}).selectOption('fire_bolt');
  await page.getByRole('button',{name:'Play effect'}).click();
  await page.waitForFunction(()=>window.fireBoltParts.size>=2);
  await page.screenshot({path:info.outputPath('native-fire-bolt.png')});
  expect(errors).toEqual([]);
});
