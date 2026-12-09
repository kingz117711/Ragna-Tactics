import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

for(const width of [390,1440])test('earlier-job retraining previews an exact same-budget swap and survives reload at '+width,async({page})=>{
 test.setTimeout(60000);
 const s=createGame(12),c=s.characters[0];
 Object.assign(c,{job:'sniper',level:90,jobLevel:45,buildId:null,skillPointCarry:7,
  skills:{double_strafe:4,improve_concentration:3},activeSkills:['double_strafe'],activeSkill:'double_strafe'});
 await page.setViewportSize({width,height:width===390?844:900});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(({raw,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{raw:encodeSave(s),key:SAVE_KEY});
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator(width===390?'#open-sheet-btn':'[data-open-sheet="c1"]').click();
 await page.locator('[data-workspace-page="skills"]').click();
 await page.getByRole('button',{name:'Retrain earlier-job skills'}).click();
 const form=page.getByRole('region',{name:'Earlier job retraining'});
 await expect(form.getByLabel('Earlier job')).toHaveValue('archer');
 const select=(name)=>form.getByRole('spinbutton',{name,exact:true});
 await select('Double Strafe').fill('5');
 await expect(form.getByRole('button',{name:'Review changes'})).toBeDisabled();
 await select('Improve Concentration').fill('2');
 await expect(form.getByRole('status')).toContainText('7 of 7 ranks assigned');
 const read=()=>page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame.state.characters[0]);
 await form.getByRole('button',{name:'Review changes'}).click();
 const preview=page.getByRole('region',{name:'Earlier job skill changes'});
 await expect(preview.getByText('Double Strafe: Lv. 4 → 5')).toBeVisible();
 expect((await read()).skills.double_strafe).toBe(4);
 await preview.getByRole('button',{name:'Apply skill changes'}).click();
 await expect.poll(read).toMatchObject({job:'sniper',jobLevel:45,skillPointCarry:7,skills:{double_strafe:5,improve_concentration:2}});
 await page.reload();
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect.poll(read).toMatchObject({job:'sniper',jobLevel:45,skillPointCarry:7,skills:{double_strafe:5,improve_concentration:2}});
});
