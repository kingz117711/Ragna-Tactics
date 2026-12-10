import {test,expect} from '@playwright/test';
import {createGame,addGearToBag} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for (const [width,rank] of [[1440,14],[390,18]])test(`forge protects a failed milestone refine at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:900});
 const s=createGame(7);s.seed=1892;s.inventory.zeny=250000;s.inventory.items.bradium=1;
 const knife=s.inventory.gearItems.find(x=>x.itemId==='knife');
 Object.assign(knife,{refine:rank,cards:['poring'],cardStars:[2],saleLocked:true});
 await page.route('**/*',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())&&!r.request().url().includes('workers.dev')?r.continue():r.abort());
 await page.route(/\.(?:png|webp|jpg|avif)(?:\?|$)/i,route=>route.fulfill({contentType:'image/png',
   body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')}));
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s,Date.now()));
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:20000});
 await page.getByRole('button',{name:'Open camp merchant'}).click();
 await page.locator('[data-hub-tab="bag"]').click();
 await page.locator('[data-bag-station="refining"]').click();
 await page.locator(`[data-forge-pick="${knife.uid}"]`).click();
 await expect(page.locator('.camp-forge-controls')).toContainText(rank===14?'Milestone protected: failure keeps +14':'never below +17');
 await page.locator(`[data-refine-at-forge="${knife.uid}"]`).click();
 await expect(page.locator('.camp-forge-result')).toContainText(rank===14?'remains at +14':'fell from +18 to +17');
 await expect(page.locator('.camp-forge-item-name')).toContainText(rank===14?'+14':'+17');
 const item=await page.evaluate(uid=>window.__ragnaDebug.renderer.previousFrame.state.inventory.gearItems.find(x=>x.uid===uid),knife.uid);
 expect(item.cards).toEqual(['poring']);expect(item.cardStars).toEqual([2]);expect(item.saleLocked).toBe(true);
});

test('Forge preview explains the actual next Katar ATK step',async({page})=>{
 const s=createGame(7);
 const weapon=addGearToBag(s,'armory_weapon_katar_150'),capped=addGearToBag(s,'armory_weapon_katar_150');
 const {uid}=weapon,{uid:end}=capped;
 weapon.refine=19;capped.refine=20;
 await page.route('**/*',r=>['GET','HEAD','OPTIONS'].includes(r.request().method())&&!r.request().url().includes('workers.dev')?r.continue():r.abort());
 await page.route(/\.(?:png|webp|jpg|avif)(?:\?|$)/i,route=>route.fulfill({contentType:'image/png',
   body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')}));
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(s,Date.now()));
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:20000});
 await page.getByRole('button',{name:'Open camp merchant'}).click();
 await page.locator('[data-hub-tab="bag"]').click();
 await page.locator('[data-bag-station="refining"]').click();
 await page.locator('#forge-picker-query').fill('katar');
 await page.locator(`[data-forge-pick="${uid}"]`).click();
 await expect(page.locator('.camp-forge-controls')).toContainText('Katar physical ATK bonus');
 await expect(page.locator('.camp-forge-controls')).toContainText('+29.6% → +32%');
 await expect(page.locator(`[data-forge-pick="${end}"]`)).toHaveCount(0);
});
