import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const [width,job,build,expected] of [
  [1440,'guillotineCross','gc-sustain','8% skill crit'],
  [390,'sura','sura-asura','Auto Skills skips other attacks'],
  [390,'warlock','wl-tetra','waits for all four spheres, then consumes them'],
])test(job+' shows its build guide on the actual Skill page at '+width,async({page})=>{
  test.setTimeout(55_000);
  await page.setViewportSize({width,height:width===390?844:950});
  await page.emulateMedia({reducedMotion:'reduce'});
  // Real UI, with nonessential textures stubbed to keep browser memory small.
  await page.route(/\.(?:png|webp|jpg|avif)(?:\?|$)/i,route=>route.fulfill({contentType:'image/png',
    body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')}));
  const s=createGame(111),c=s.characters[0];
  Object.assign(c,{job,level:150,jobLevel:50,skills:{},activeSkill:null,activeSkills:[]});
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(s)});
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.evaluate(()=>{window.__ragnaDebug.renderer.draw=()=>{};});
  await expect(page.locator(`#roster [data-character="${c.id}"]`)).toHaveAttribute("aria-pressed","true");
  await page.locator('#open-sheet-btn').click();
  await page.locator('[data-workspace-page="skills"]').click();
  const pane=page.locator('#workspace-content');
  await pane.getByText('Class Dependency Tree & Build Presets',{exact:true}).press('Enter');
  const card=pane.locator(`.build-guide-card:has([data-build="${build}"])`);
  await card.getByText('Player build guide',{exact:true}).press('Enter');
  await expect(card.locator('.build-guide-details')).toHaveAttribute('open','');
  await expect(card.locator('.build-guide-details')).toContainText(expected);
  if(job==='guillotineCross'){
    await expect(card.locator('.build-guide-details')).toContainText('rising to 32% at +20');
    await expect(card.locator('.build-guide-details')).toContainText('off-hand dagger (no shield)');
    await expect(card.locator('.build-guide-details')).toContainText('does not add a second hit');
  }
});
