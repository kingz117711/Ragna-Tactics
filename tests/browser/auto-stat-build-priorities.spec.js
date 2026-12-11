import {test,expect} from '@playwright/test';
import {createGame,stats} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const [width,job,buildId,preset,expected,excluded] of [
 [1440,'archer','archer-volley',null,['dex','agi','luk'],['str']],
 [390,'assassin','assassin-katar','assassin-crit',['str','agi','luk'],['vit','dex']],
 [1440,'ranger','ranger-arrowstorm',null,['dex','agi','vit','luk'],['str']],
]){
 test(job+' uses build priorities in the real stats review and confirmation',async({page})=>{
  const s=createGame(51),c=s.characters[0];
  Object.assign(c,{job,buildId,level:job==='ranger'?100:50,jobLevel:25,skills:{},attributes:{},gear:{},...(preset?{skillTrainingPreset:preset}:{})});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize({width,height:840});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('https://**',r=>r.abort());
  await page.addInitScript(raw=>{
   const context=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:context.call(this,type,...args);};
   if(!localStorage.getItem('ragna-tactics:save:v1')){
    const x=JSON.parse(raw);x.savedAt=Date.now();
    localStorage.setItem('ragna-tactics:save:v1',JSON.stringify(x));
   }
  },encodeSave(s));
  const current=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ragna-tactics:save:v1')).state.characters[0]);
  await page.goto('/?skip-login=1&hud-preview=1',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#loading')).toBeHidden({timeout:25000});
  await page.locator('[data-open-sheet="c1"]').click();
  await page.locator('[data-workspace-page="stats"]').click();
  const open=page.locator('[data-workspace-auto-allocate]');
  if(preset)await expect(open).toContainText('Katar Crit');
  await open.click();
  const dialog=page.getByRole('dialog');
  await expect(dialog.getByText('Review stat allocation')).toBeVisible();
  await expect(dialog.getByText(expected.map(x=>x.toUpperCase()).join(' → '))).toBeVisible();
  for(const key of expected)await expect(dialog.locator('[data-stat-review-row="'+key+'"]')).toBeVisible();
  for(const key of excluded)await expect(dialog.locator('[data-stat-review-row="'+key+'"]')).toHaveCount(0);
  expect((await current()).attributes).toEqual({});
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  expect((await current()).attributes).toEqual({});
  await open.click();
  await dialog.getByRole('button',{name:'Confirm allocation'}).click();
  await expect.poll(async()=>Object.keys((await current()).attributes).sort()).toEqual([...expected].sort());
  const saved=await current();
  expect(saved.buildId).toBe(buildId);
  expect(saved.skillTrainingPreset??null).toBe(preset);
  expect(errors).toEqual([]);
 });
}
