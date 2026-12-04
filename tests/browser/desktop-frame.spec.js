import {expect,test} from '@playwright/test';

const panels=['.topbar','.sidebar','.navigator-panel','.roster-panel','.bottom-dock'];
const field=['.battlefield','#battlefield','#terrain-surface'];
async function styles(page){
  return page.evaluate(({panels,field})=>Object.fromEntries([...panels,...field].map(selector=>{
    const element=document.querySelector(selector),css=getComputedStyle(element),rect=element.getBoundingClientRect();
    return [selector,{background:css.background,filter:css.filter,backdrop:css.backdropFilter,
      rim:css.getPropertyValue('--frame-rim').trim(),position:[rect.x,rect.y,rect.width,rect.height]}];
  })),{panels,field});
}
async function boot(page) {
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.waitForFunction(()=>Boolean(window.__ragnaDebug?.renderer?.fieldArt.active));
}
for(const width of [1440,390]) test(`Dark exterior stays outside the map canvas at ${width}px`,async({page,browser,baseURL})=>{
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});
  const original=await browser.newPage({baseURL,viewport:{width,height:900},reducedMotion:'reduce'});
  await original.route('**/desktop-frame.css',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await boot(original);await boot(page);
  expect(await page.locator('html').getAttribute('data-theme')).toBe('dark');
  const before=await styles(original),after=await styles(page);
  if(width===1440){
    for(const selector of panels){
      expect(after[selector].position).toEqual(before[selector].position);
      expect(after[selector].rim).toBe('#b4c0c94c');
      expect(after[selector].background).not.toBe(before[selector].background);
      expect(after[selector].backdrop).toBe(before[selector].backdrop);
    }
  } else expect(after).toEqual(before);
  for(const selector of field)expect(after[selector]).toEqual(before[selector]);
  expect(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth)).toBe(true);
  await original.screenshot({path:`artifacts/frame-before-${width}.png`,animations:'disabled'});
  await page.screenshot({path:`artifacts/frame-after-${width}.png`,animations:'disabled'});
  await page.locator('#theme-toggle').click();await original.locator('#theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  await expect(original.locator('html')).toHaveAttribute('data-theme','light');
  expect(await styles(page)).toEqual(await styles(original));
  await page.locator('#world-button').click();
  await expect(page.locator('#modal.hub-dialog')).toBeVisible();
  expect(await page.locator('#modal').evaluate(el=>getComputedStyle(el).backdropFilter)).toBe('blur(2.2px) saturate(1.07)');
  await page.locator('#modal-close').click();
  await expect(page.locator('#modal')).toBeHidden();
  expect(errors).toEqual([]);
  await original.close();
});
