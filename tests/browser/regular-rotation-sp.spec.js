import {test,expect} from '@playwright/test';
import {createGame,stats} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';

for(const width of [390,1440])test('combat Skills sheet shows the correct regular and preserved SP costs at '+width,async({page})=>{
 const s=createGame(41);
 for(const [i,job] of ['archer','priest'].entries()){
  const c=s.characters[i];
  Object.assign(c,{job,jobLevel:13,level:job==='archer'?20:50,skills:job==='archer'?{double_strafe:1}:{holy_light:1,heal:1},activeSkills:[job==='archer'?'double_strafe':'holy_light'],activeSkill:job==='archer'?'double_strafe':'holy_light',autoBuffs:[],mapId:null});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
 }
 const fixture=encodeSave(s);decodeSave(fixture);
 await page.setViewportSize({width,height:920});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),fixture);
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:20000});
 for(const [id,cost,skill] of [['c1','4 SP','double_strafe'],['c2','11 SP','holy_light']]){
  await page.locator('[data-open-sheet="'+id+'"]').click();
  await page.locator('#adventurer-panel [data-workspace-page="skills"]').click();
  await expect(page.locator('#adventurer-panel [data-combo-skill="'+skill+'"]')).toContainText(cost);
  await page.locator('#workspace-close').click();
 }
});
