import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import pins from '../../scripts/verified-held-weapon-pins.json' with {type:'json'};

test('native held routes actually render in the production hero renderer for eight facings',async({page},info)=>{
 await page.setViewportSize({width:1170,height:950});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [url,local,type] of [
  ['/tests/browser/held-weapon-review.html','./held-weapon-review.html','text/html'],
  ['/tests/browser/held-weapon-review.js','./held-weapon-review.js','text/javascript'],
  ['/scripts/verified-held-weapon-pins.json','../../scripts/verified-held-weapon-pins.json','application/json'],
 ]){
  const body=await readFile(new URL(local,import.meta.url));
  await page.route('**'+url,route=>route.fulfill({body,contentType:type}));
 }
 await page.goto('/tests/browser/held-weapon-review.html');
 await expect.poll(()=>page.evaluate(()=>typeof window.runHeldReview)).toBe('function');
 const proof=await page.evaluate(()=>window.runHeldReview());
 expect(proof).toHaveLength(pins.routes.length*8);
 expect(proof.every(row=>row.changed>0)).toBe(true);
 expect(errors).toEqual([]);
 await page.locator('canvas').screenshot({path:info.outputPath('native-held-weapon-swings.png')});
});
