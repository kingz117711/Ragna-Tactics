import {test,expect} from '@playwright/test';

for (const width of [320,390,430,680,920,1440]) test('Map Data and the Tavern strip remain independently clickable at '+width,async({page})=>{
 test.setTimeout(65000);
 await page.setViewportSize({width,height:width>680?900:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('https://**',r=>r.abort());
 await page.goto('/?skip-login=1&tavern-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:35000});
 const mobile=width<=680;
 const tavern=page.locator(mobile?'#field-hud-nav [data-action="open-tavern"]':'#tavern-button'),map=page.locator('#current-map-intel');
 await expect(page.locator(mobile?'#tavern-button':'#field-hud-nav [data-action="open-tavern"]')).toBeHidden();
 await expect(tavern).toBeVisible();
 await expect(map).toBeVisible();
 const boxes=await page.evaluate(mobile=>{
  const bounds=q=>JSON.parse(JSON.stringify(document.querySelector(q).getBoundingClientRect()));
  const nav=bounds('.navigator-panel'),bar=bounds('#expedition-sidebar');
  const target=mobile?'#field-hud-nav [data-action="open-tavern"]':'#tavern-button';
  const top=bounds('.topbar'), tavern=bounds(target), map=bounds('#current-map-intel');
  const atTavern=document.elementFromPoint(tavern.x+tavern.width/2,tavern.y+tavern.height/2);
  const nextToMerchant=!mobile||document.querySelector('#field-hud-nav [data-hub-tab="merchant"]').nextElementSibling===document.querySelector(target);
  const hit=r=>document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')?.id;
  return {nav,bar,top,tavern,map,tavernHit:document.querySelector(target).contains(atTavern),nextToMerchant,mapHit:hit(map)};
 },mobile);
 if(width<=680)expect(boxes.nav.y).toBeGreaterThanOrEqual(boxes.bar.bottom);
 expect(boxes.tavernHit).toBe(true);
 expect(boxes.nextToMerchant).toBe(true);
 expect(boxes.mapHit).toBe('current-map-intel');
 await map.click({timeout:7000});
 await expect(page.locator('#modal[data-page="map-intel"]')).toBeVisible();
 await page.locator('#modal-close').click();
 await tavern.click({timeout:7000});
 await expect(page.locator('#tavern-map')).toBeVisible();
 await expect(page.locator('[data-tavern-wardrobe]')).toBeVisible();
 await page.locator('#tavern-map').getByRole('button',{name:'Back to field'}).click({timeout:7000});
 await expect(tavern).toBeFocused();
 await expect(map).toBeVisible();
});
