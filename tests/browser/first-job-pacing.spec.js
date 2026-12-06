import {test,expect} from '@playwright/test';
import {createGame} from '../../src/sim.js';
import {encodeSave,decodeSave} from '../../src/persistence.js';
import {jobNeed} from '../../src/data.js';

for(const [width,height] of [[1440,950],[390,844]])test(`advancement reads the saved Job progress and preserves Base on promotion at ${width}px`,async({page})=>{
 test.setTimeout(75000);
 await page.emulateMedia({reducedMotion:'reduce'});
 const s=createGame(41),[c,a]=s.characters;
 Object.assign(c,{job:'thief',level:44,jobLevel:39,jobExp:jobNeed(39,'thief')*.5,skills:{double_attack:5},exp:999});
 Object.assign(a,{job:'thief',level:45,jobLevel:40,jobExp:0,skills:{double_attack:5},exp:321});
 const raw=encodeSave(s,Date.now());
 expect(decodeSave(raw).state.characters[0].jobExp/jobNeed(39,'thief')).toBeCloseTo(.5,10);
 await page.setViewportSize({width,height});
 await page.addInitScript(raw=>{
   const key='ragna-tactics:save:v1';
   if(!localStorage.getItem(key))localStorage.setItem(key,raw);
 },raw);
 await page.goto('/');
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await page.locator(width<600 ? "#open-sheet-btn" : "[data-open-sheet='c1']").click();
 await page.getByRole('navigation',{name:'Character customization'}).getByRole('button',{name:'Job',exact:true}).click();
 const dialog=page.locator('.workspace-jobs-panel');
 await dialog.locator('[data-workspace-job="assassin"]').click();
 await expect(dialog.locator('[data-workspace-promote]')).toBeDisabled();
 await expect(dialog.locator('.job-gate-pill')).toContainText('Job Lv. 39/40');
 await page.getByRole('button',{name:'Close character panel'}).click();
 await expect(dialog).toBeHidden();
 await page.locator('#job-notice').click();
 await expect(page.locator('#job-form')).toBeVisible();
 await page.locator('#job-form input[value="assassin"]').check();
 await expect(page.locator('#job-form button.primary')).toBeEnabled();
 await page.locator('#job-form button.primary').click();
 await expect.poll(()=>page.evaluate(()=>{
   const c=JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[1];
   return [c.job,c.level,c.jobLevel,c.exp,c.skills.double_attack];
 })).toEqual(['assassin',45,1,321,5]);
 await page.reload();
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await expect.poll(()=>page.evaluate(()=>window.__ragnaDebug?.renderer.previousFrame?.state?.characters[1]?.job)).toBe('assassin');
});
