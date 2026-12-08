import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

const routes=[
  ['warlock','wizard-storm','comet','jupitel_thunder'],
  ['sorcerer','sage-elemental','diamond_dust','lightning_bolt'],
  ['mechanic','mech-mado','mado_gear','cart_termination'],
];
for(const [job,preset,primary,bridge] of routes)for(const width of [1440,390])
test(job+' Skills applies the same fresh rotation on '+width,async({page})=>{
  test.setTimeout(50000);
  await page.setViewportSize({width,height:width===390?844:950});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route(/\.(?:png|webp|jpg|avif)(?:\?|$)/i,route=>route.fulfill({contentType:'image/png',
    body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')}));
  const s=createGame(115),c=s.characters[0];
  Object.assign(c,{job,level:99,jobLevel:1,skills:{[primary]:1,[bridge]:1},activeSkill:primary,
    activeSkills:[primary],gear:{}});
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(s)});
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.evaluate(()=>{window.__ragnaDebug.renderer.draw=()=>{};});
  await page.locator('#open-sheet-btn').click();
  await page.locator('[data-workspace-page="skills"]').click();
  const pane=page.locator('#workspace-content');
  if(!await pane.locator('.skill-tree-drawer').evaluate(drawer=>drawer.open))
    await pane.getByText('Class Dependency Tree & Build Presets',{exact:true}).press('Enter');
  await pane.locator('.build-card[data-build="'+preset+'"]').click();
  await expect.poll(()=>page.evaluate(key=>{
    const unit=JSON.parse(localStorage.getItem(key)).state.characters[0];
    return [unit.buildId,unit.activeSkills];
  },SAVE_KEY)).toEqual([preset,[primary,bridge]]);
});
