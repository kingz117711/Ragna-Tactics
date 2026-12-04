import {test,expect} from '@playwright/test';

for (const width of [1440,390]) test(`Journal and Camp use both approved glass materials at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  const root=page.locator('html'),modal=page.locator('#modal'),themeToggle=page.locator('#theme-toggle');
  const glass=()=>modal.evaluate(el=>{
    const sheet=getComputedStyle(el);
    const rail=getComputedStyle(el.querySelector('.hub-tabs'));
    return {fill:sheet.backgroundColor,blur:sheet.backdropFilter,railFill:rail.backgroundColor,
      railBlur:rail.backdropFilter,outline:sheet.borderTopColor,
      bodyOverflow:el.querySelector('#modal-body').scrollWidth>el.querySelector('#modal-body').clientWidth+1};
  });
  for(const [theme,blur] of [['dark','blur(7px) saturate(0.58)'],['light','blur(2.2px) saturate(1.07)']]){
    if(await root.getAttribute('data-theme')!==theme) await themeToggle.click();
    await expect(root).toHaveAttribute('data-theme',theme);
    await page.locator('#world-button').click();
    await modal.locator('[data-hub-tab="atlas"]').click();
    await expect(modal.locator('#modal-title')).toHaveText(/^World atlas$/i);
    const journal=await glass();
    expect(journal.blur).toBe(blur);
    expect(journal.railBlur).toBe('none');
    expect(journal.fill).toBe(theme==='dark'?'rgba(22, 25, 29, 0.627)':'rgba(0, 0, 0, 0)');
    expect(journal.outline).toBe(theme==='dark'?'rgba(195, 212, 218, 0.38)':'rgba(225, 244, 255, 0.686)');
    expect(journal.bodyOverflow).toBe(false);
    await page.screenshot({path:`artifacts/journal-${theme}-${width}.png`,animations:'disabled'});
    await modal.locator('[data-hub-tab="guide"]').click();
    await expect(modal.locator('#modal-title')).toHaveText(/field guide/i);
    await modal.locator('#modal-close').click();
    await expect(modal).toBeHidden();
    await page.getByRole('button',{name:'Open camp merchant'}).click();
    await expect(modal.locator('#modal-title')).toHaveText('Camp merchant');
    expect(await glass()).toEqual(journal);
    await page.screenshot({path:`artifacts/camp-${theme}-${width}.png`,animations:'disabled'});
    await modal.locator('[data-hub-tab="bag"]').click();
    await expect(modal.locator('#modal-title')).toHaveText('Personal Bag');
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
  }
  await page.reload();
  await expect(root).toHaveAttribute('data-theme','light');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.emulateMedia({contrast:'more'});
  await page.locator('#world-button').click();
  await expect(modal).toBeVisible();
  const contrast=await glass();
  expect(contrast.fill).toBe('rgb(19, 36, 46)');
  expect(contrast.blur).toBe('none');
  expect(errors).toEqual([]);
});
