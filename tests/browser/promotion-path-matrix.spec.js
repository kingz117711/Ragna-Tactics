import {test,expect} from '@playwright/test';
import {JOBS,jobChoices,jobLineage} from '../../src/data.js';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const [width,height] of [[1440,950],[390,844]])test('Every job only shows its reachable promotions at '+width+'px',async({page})=>{
 test.setTimeout(90000);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width,height});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(raw=>localStorage.setItem('ragna-tactics:save:v1',raw),encodeSave(createGame(901)));
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator(width<600?'#open-sheet-btn':'[data-open-sheet="c1"]').click();
 const tabs=page.getByRole('navigation',{name:'Character customization'});
 const dialog=page.locator('.workspace-jobs-panel');
 const jobs=Object.keys(JOBS);
 for(const id of jobs){
   const d=JOBS[id];
   await page.evaluate(({id,cap})=>{
     const c=window.__ragnaDebug.renderer.previousFrame.state.characters[0];
     Object.assign(c,{job:id,level:150,jobLevel:cap,buildId:null,skills:{},activeSkill:null,activeSkills:[]});
   },{id,cap:d.jobLevelCap});
   await tabs.getByRole('button',{name:'Job',exact:true}).evaluate(el=>el.click());
   const routes=jobChoices(id).map(([id])=>id).sort();
   const visible=(await dialog.locator('[data-workspace-job]').evaluateAll(rows=>rows.map(row=>row.dataset.workspaceJob))).sort();
   expect(visible,id).toEqual(routes);
   expect(await dialog.locator('.job-banner-top strong').textContent(),id).toBe(jobLineage(id).join(' → '));
   if(id==='novice')expect(await dialog.locator('.novice-job-card').count()).toBe(routes.length);
   else expect(await dialog.locator('.job-node.is-current > .job-node-card strong').textContent(),id).toBe(d.name);
   if(!routes.length)expect(await dialog.locator('[data-workspace-promote]').count(),id).toBe(0);
 }
 console.log(jobs.length+' job paths audited at '+width+'px');
});
