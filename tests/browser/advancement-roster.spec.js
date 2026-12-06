import { test, expect } from '@playwright/test';
import { createGame } from '../../src/sim.js';
import { encodeSave, SAVE_KEY } from '../../src/persistence.js';

test.use({hasTouch:true});

for (const [width,job,expected] of [[390,'sura',false],[390,'acolyte',true],[1440,'acolyte',true]]) test(`roster at ${width} with ${job}`, async ({page})=>{
  await page.setViewportSize({width,height:width===390?844:950});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route(/\.(?:png|webp|jpg|avif)(?:\?|$)/i,route=>route.fulfill({contentType:'image/png',
    body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')}));
  const state=createGame(111),[first,second]=state.characters;
  Object.assign(first,{job,level:150,jobLevel:50,skills:{},activeSkill:null,activeSkills:[]});
  Object.assign(second,{mapId:'meadow',status:'holding',order:'hold',x:0,y:0});
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(state)});
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:22000});
  await page.evaluate(()=>{const r=window.__ragnaDebug.renderer; r.draw=()=>{}; r.followId=null;});
  const card=page.locator(`#roster [data-character="${second.id}"]`);
  const notice=page.locator('#job-notice');
  if (expected) await expect(notice).toBeVisible(); else await expect(notice).toBeHidden();
  const roster=await page.locator('#roster').boundingBox();
  expect(roster.height).toBeGreaterThanOrEqual(44);
  if (expected && width===390) {
    const bar=await notice.boundingBox();
    expect(bar.y+bar.height).toBeLessThanOrEqual(roster.y);
  }
  await page.locator(`#roster [data-character="${first.id}"]`).click({timeout:4000});
  await expect(card).toHaveAttribute('aria-pressed','false');
  if (width===390) await card.tap({timeout:4000}); else await card.click({timeout:4000});
  await expect(card).toHaveAttribute('aria-pressed','true');
  await page.evaluate(()=>{window.__ragnaDebug.renderer.followId=null;});
  await card.dblclick({timeout:4000});
  await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug.renderer.followId)).toBe(second.id);
  if (expected) {
    await notice.click({timeout:4000});
    await expect(page.locator('#job-form')).toBeVisible();
  }
});
