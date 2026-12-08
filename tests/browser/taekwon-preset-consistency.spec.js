import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const width of [1440,390])test('Skills applies distinct Taekwon bars on '+width,async({page})=>{
  test.setTimeout(55000);
  await page.setViewportSize({width,height:width===390?844:950});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route(/\.(?:png|webp|jpg|avif)(?:\?|$)/i,route=>route.fulfill({contentType:'image/png',
    body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')}));
  const s=createGame(111),c=s.characters[0];
  const rush=['tk_counter','tk_kick','tk_roundhouse'],pack=['tk_tornado','tk_flying','tk_roundhouse'];
  Object.assign(c,{job:'taekwon',level:99,jobLevel:50,skills:Object.fromEntries([...new Set([...rush,...pack])].map(id=>[id,1])),activeSkill:null,activeSkills:[],gear:{}});
  await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(s)});
  await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.evaluate(()=>{window.__ragnaDebug.renderer.draw=()=>{};});
  await page.locator('#open-sheet-btn').click();
  await page.locator('[data-workspace-page="skills"]').click();
  const pane=page.locator('#workspace-content');
  const active=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.characters[0].activeSkills,SAVE_KEY);
  for(const [id,expected] of [['tk-kicks',rush],['tk-spin',pack]]){
    if (!await pane.locator('.skill-tree-drawer').evaluate(drawer=>drawer.open))
      await pane.getByText('Class Dependency Tree & Build Presets',{exact:true}).press('Enter');
    await pane.locator('.build-card[data-build="'+id+'"]').click();
    await expect.poll(active).toEqual(expected);
  }
});
