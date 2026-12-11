import {test,expect} from '@playwright/test';
import {createGame,stats} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';

for(const width of [390,1440])test('combat Skills sheet shows the current job’s Holy Light cost at '+width,async({page})=>{
 const s=createGame(41);
 for(const [i,job] of ['acolyte','priest'].entries()){
  const c=s.characters[i];
  Object.assign(c,{job,jobLevel:13,level:job==='acolyte'?20:50,skills:{holy_light:1,heal:1},activeSkills:['holy_light'],activeSkill:'holy_light',autoBuffs:[],mapId:null});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
 }
 const fixture=encodeSave(s);decodeSave(fixture);
 await page.setViewportSize({width,height:920});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),fixture);
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:20000});
 for(const [id,cost] of [['c1','5 SP'],['c2','11 SP']]){
  await page.locator('[data-open-sheet="'+id+'"]').click();
  await page.locator('#adventurer-panel [data-workspace-page="skills"]').click();
  await expect(page.locator('#adventurer-panel [data-combo-skill="holy_light"]')).toContainText(cost);
  await page.locator('#workspace-close').click();
 }
});
