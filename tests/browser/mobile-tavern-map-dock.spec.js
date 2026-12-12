import {test,expect} from '@playwright/test';

for (const width of [320,390,430,680,920,1440]) test('Map Data and the Tavern strip remain independently clickable at '+width,async({page})=>{
 test.setTimeout(65000);
 await page.setViewportSize({width,height:width>680?900:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('https://**',r=>r.abort());
 await page.goto('/?skip-login=1&tavern-preview=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:35000});
 const tavern=page.locator('#tavern-button'),map=page.locator('#current-map-intel');
 await expect(tavern).toBeVisible();
 await expect(map).toBeVisible();
 const boxes=await page.evaluate(()=>{
  const bounds=q=>JSON.parse(JSON.stringify(document.querySelector(q).getBoundingClientRect()));
  const nav=bounds('.navigator-panel'),bar=bounds('#expedition-sidebar');
  const top=bounds('.topbar'), tavern=bounds('#tavern-button'), map=bounds('#current-map-intel');
  const hit=r=>document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')?.id;
  return {nav,bar,top,tavern,map,tavernHit:hit(tavern),mapHit:hit(map)};
 });
 if(width<=680)expect(boxes.nav.y).toBeGreaterThanOrEqual(boxes.bar.bottom);
 expect(boxes.tavernHit).toBe('tavern-button');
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
