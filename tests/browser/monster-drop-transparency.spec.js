import {test,expect} from '@playwright/test';

test('monster drops popup is translucent on hover',async({page})=>{
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{
    const panel=document.createElement('section');
    panel.id='test-monster-panel';
    panel.className='selected-monster-status';
    panel.style.cssText='position:fixed;top:200px;left:50%;z-index:2147483647';
    panel.innerHTML='<div class="selected-monster-drops"><button type="button">Drops</button><div data-monster-drops><ul class="map-intel-species-rewards"><li>Fluff</li></ul></div></div>';
    document.body.append(panel);
    const probe=document.createElement('div');
    probe.id='test-transparency-probe';
    probe.style.background='color-mix(in srgb,var(--surface-glass-strong) 58%,transparent)';
    document.body.append(probe);
  });
  const panel=page.locator('#test-monster-panel'), popup=panel.locator('[data-monster-drops]');
  await panel.getByRole('button',{name:'Drops'}).hover();
  await expect(popup).toBeVisible();
  const actual=await popup.evaluate(el=>getComputedStyle(el).backgroundColor);
  const expected=await page.locator('#test-transparency-probe').evaluate(el=>getComputedStyle(el).backgroundColor);
  expect(actual).toBe(expected);
  expect(await popup.locator('li').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
});
