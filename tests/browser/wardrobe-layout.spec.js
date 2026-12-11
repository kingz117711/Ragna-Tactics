import {test,expect} from '@playwright/test';

for(const [width,height] of [[1440,1000],[390,844],[390,550]])test(`Wardrobe pins the preview and actions while swatches scroll at ${width}×${height}`,async({page})=>{
  test.setTimeout(50_000);
  await page.setViewportSize({width,height});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/?skip-login=1&tavern-preview=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:30_000});
  await page.locator('#field-hud-nav').getByRole('button',{name:'Tavern',exact:true}).click();
  const opener=page.getByRole('button',{name:'Wardrobe',exact:true});
  await opener.click();
  const modal=page.getByRole('dialog',{name:'Wardrobe'});
  const swatches=modal.getByRole('region',{name:'Wardrobe swatches'});
  const preview=modal.getByRole('img',{name:'Live character appearance preview'});
  const apply=modal.getByRole('button',{name:'Apply look'});
  const cancel=modal.getByRole('button',{name:'Cancel',exact:true});
  const name=modal.locator('[data-look-name]');
  const status=modal.locator('[data-look-status]');
  const charcoal=swatches.getByRole('button',{name:'Solid Charcoal',exact:true});
  await expect(status).toContainText('save this free look');
  await expect(preview).toBeInViewport({ratio:.95});
  await expect(name).toBeInViewport({ratio:.95});
  await expect(apply).toBeInViewport({ratio:.95});
  await expect(cancel).toBeInViewport({ratio:.95});
  const fit=await modal.evaluate(el=>{
    const browser=el.querySelector('.wardrobe-options'),body=el.querySelector('#modal-body');
    return {modal:el.getBoundingClientRect().width,window:innerWidth,
      onlyVertical:browser.scrollWidth<=browser.clientWidth+1&&browser.scrollHeight>browser.clientHeight,
      noBodyOverflow:body.scrollHeight<=body.clientHeight+1,docNoHorizontal:document.documentElement.scrollWidth<=innerWidth};
  });
  expect(fit.onlyVertical).toBe(true);
  expect(fit.noBodyOverflow).toBe(true);
  expect(fit.docNoHorizontal).toBe(true);
  expect(fit.modal).toBeLessThanOrEqual(fit.window);
  if(width===1440)expect(fit.modal).toBeGreaterThan(950);
  const start=await preview.boundingBox(),actionsStart=await apply.boundingBox();
  await swatches.focus();
  await swatches.press('PageDown');
  await expect.poll(()=>swatches.evaluate(el=>el.scrollTop)).toBeGreaterThan(10);
  await expect(preview).toBeInViewport({ratio:.95});
  expect(await preview.boundingBox()).toEqual(start);
  expect(await apply.boundingBox()).toEqual(actionsStart);
  await charcoal.click();
  await expect(charcoal).toHaveAttribute('aria-pressed','true');
  await expect(apply).toBeEnabled();
  await expect(preview).toBeInViewport({ratio:.95});
  await apply.click();
  await expect(status).toContainText('Look saved');
  await cancel.click();
  await expect(modal).toBeHidden();
  await expect(opener).toBeFocused();
  await opener.click();
  await expect(charcoal).toHaveAttribute('aria-pressed','true');
});
