import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const width of [1440,390])test('Fresh Champion Skills keeps Asura and distinguishes both presets on '+width,async({page})=>{
  test.setTimeout(50000);
  await page.setViewportSize({width,height:width===390?844:950});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route(/\.(?:png|webp|jpg|avif)(?:\?|$)/i,route=>route.fulfill({contentType:'image/png',
    body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')}));
  const s=createGame(113),c=s.characters[0];
  const skills=Object.fromEntries(['asura_strike','raging_trifecta','chain_combo','investigate','blessing'].map(id=>[id,1]));
  Object.assign(c,{job:'champion',level:99,jobLevel:1,skills,activeSkill:'asura_strike',
    activeSkills:['asura_strike'],autoBuffs:['blessing'],autoBuffEnabled:false,buildId:'monk-asura',gear:{}});
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(s)});
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.evaluate(()=>{window.__ragnaDebug.renderer.draw=()=>{};});
  await page.locator('#open-sheet-btn').click();
  await page.locator('[data-workspace-page="skills"]').click();
  const pane=page.locator('#workspace-content');
  const active=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.characters[0].activeSkills,SAVE_KEY);
  for(const [id,expected] of [
    ['monk-combo',['asura_strike','raging_trifecta','chain_combo']],
    ['monk-asura',['asura_strike','investigate']],
  ]){
    if(!await pane.locator('.skill-tree-drawer').evaluate(drawer=>drawer.open))
      await pane.getByText('Class Dependency Tree & Build Presets',{exact:true}).press('Enter');
    await pane.locator('.build-card[data-build="'+id+'"]').click();
    await expect.poll(active).toEqual(expected);
    await expect.poll(()=>page.evaluate(key=>{
      const unit=JSON.parse(localStorage.getItem(key)).state.characters[0];
      return [unit.autoBuffEnabled,unit.autoBuffs];
    },SAVE_KEY)).toEqual([false,['blessing']]);
  }
});
