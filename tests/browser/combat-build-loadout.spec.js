import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

test('a mobile build guide loads Warlock combat and four elemental buffs into separate bars',async({page})=>{
  await page.setViewportSize({width:1280,height:850});
  await page.emulateMedia({reducedMotion:'reduce'});
  const state=createGame(145),c=state.characters[1];
  const combat=['wl_tetra_vortex','wl_crimson_rock','wl_soul_expansion'];
  const buffs=['wl_summon_fire_ball','wl_summon_water_ball','wl_summon_lightning_ball','wl_summon_stone'];
  Object.assign(c,{job:'warlock',level:140,jobLevel:60,skills:Object.fromEntries([...combat,...buffs].map(id=>[id,1])),
    activeSkills:[],activeSkill:null,autoBuffs:[],autoBuffEnabled:false,gear:{}});
  await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(state));
  await page.goto('/?skip-login=1');
  await expect(page.locator('#loading')).toBeHidden({timeout:20000});
  await page.locator('[data-open-sheet="c2"]').click();
  await page.locator('[data-workspace-page="skills"]').click();
  await page.setViewportSize({width:390,height:850});
  await page.locator('.skill-tree-drawer > summary').click();
  await page.locator('.build-card[data-build="wl-tetra"]').click();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[1]);
  await expect.poll(async()=>(await read()).activeSkills).toEqual(combat);
  const saved=await read();
  expect(saved.autoBuffs).toEqual(buffs);
  expect(saved.autoBuffEnabled).toBe(true);
  expect(saved.buildId).toBe('wl-tetra');
});
