import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';
for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
  test(`steady hub and paged pets at ${viewport.width}px`,async({page})=>{
    await page.setViewportSize(viewport);
    const state=createGame();
    state.inventory.pets=Array.from({length:13},(_,i)=>({uid:'p'+(200+i),species:i<8?'poring':'willow',grade:'common'}));
    await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
    await page.goto('/?skip-login=1');
    await expect(page.locator('#loading')).toBeHidden();
    await page.locator('#pets-button').click();
    const modal=page.locator('#modal');
    await expect(modal).toBeVisible();
    await expect.poll(()=>modal.evaluate(el=>el.getAnimations().length)).toBe(0);
    const size=await modal.evaluate(el=>[el.offsetWidth,el.offsetHeight,el.offsetTop]);
    await modal.getByRole('button',{name:'Kennel',exact:true}).click();
    await expect(modal.locator('[data-pet-preview]')).toHaveCount(8);
    await modal.getByRole('button',{name:'Next kennel page'}).click();
    await expect(modal.locator('[data-pet-preview]')).toHaveCount(5);
    await expect(modal.locator('.sanctuary-pet-preview')).toContainText('Willow');
    await expect(modal.getByRole('button',{name:'Next kennel page'})).toBeDisabled();
    expect(await modal.evaluate(el=>[el.offsetWidth,el.offsetHeight,el.offsetTop])).toEqual(size);
    expect(await modal.locator('#modal-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
    await expect(modal.locator('#modal-close')).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(page.locator('#pets-button')).toBeFocused();
  });
}
test('reduced motion closes a hub without animation', async ({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden();
    await page.getByRole('button',{name:'Open camp merchant'}).click();
  const modal=page.locator('#modal');
  await expect(modal).toBeVisible();
  expect(await modal.evaluate(el=>el.getAnimations().length)).toBe(0);
  await modal.locator('#modal-close').click();
  await expect(modal).toBeHidden();
});

test('charcoal glass uses a neutral translucent surface and animates the content only', async ({page})=>{
  await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden();
    await page.locator('#world-button').click();
    await page.locator('#modal [data-hub-tab="atlas"]').click();
  const modal=page.locator('#modal');
  await expect(modal).toBeVisible();
  expect(await modal.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgba(22, 25, 29, 0.627)');
  expect(await modal.evaluate(el=>getComputedStyle(el).backdropFilter)).toContain('blur(7px)');
  const geometry=await modal.evaluate(el=>[el.offsetWidth,el.offsetHeight]);
  const animation=await page.evaluate(async()=>{
    const modal=document.querySelector('#modal');
    modal.querySelector('[data-hub-tab="world"]').click();
    return modal.querySelector('#modal-body').getAnimations().map(a=>a.effect.getTiming().duration);
  });
  expect(animation).toContain(135);
  expect(await modal.evaluate(el=>[el.offsetWidth,el.offsetHeight])).toEqual(geometry);
});
