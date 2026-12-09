import {test,expect} from '@playwright/test';
import {SKILLS} from '../../src/data.js';
import {createGame} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

const archer={owls_eye:10,vultures_eye:10,double_strafe:10,arrow_shower:10,improve_concentration:10};
const hunter={beast_bane:10,falconry_mastery:1,blitz_beat:10,steel_crow:10,ankle_snare:5,skid_trap:5,land_mine:5,claymore_trap:4};
for(const width of [390,1440])test('camp rebuild finishes Archer then Hunter before restoring Sniper points at '+width,async({page})=>{
 test.setTimeout(65000);
 const state=createGame(42),c=state.characters[0];
 Object.assign(c,{job:'sniper',level:90,jobLevel:20,skillPointCarry:10,attributes:{dex:10},
  skills:{double_strafe:4,improve_concentration:3,beast_bane:3,true_sight:4,wind_walk:2}});
 await page.setViewportSize({width,height:900});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(({raw,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{raw:encodeSave(state),key:SAVE_KEY});
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator(width===390?'#open-sheet-btn':'[data-open-sheet="c1"]').click();
 await page.locator('[data-workspace-page="skills"]').click();
 await page.getByRole('button',{name:'Reset skills',exact:true}).click();
 const step=page.getByRole('region',{name:'Skill rebuild step'});
 const next=step.getByRole('button',{name:'Next job'});
 await expect(step.getByText('Archer',{exact:true})).toBeVisible();
 await expect(step.getByText('120 points total',{exact:true})).toBeVisible();
 const fill=async ranks=>{for(const [id,rank] of Object.entries(ranks)){
  await step.getByRole('spinbutton',{name:SKILLS[id].name,exact:true}).fill(String(rank));
 }};
 await expect(next).toBeDisabled();
 await fill({...archer,double_strafe:9});
 await expect(next).toBeDisabled();
 await fill({double_strafe:10});
 await next.click();
 await expect(step.getByText('Hunter',{exact:true})).toBeVisible();
 await expect(step.getByRole('button',{name:'Review rebuild'})).toBeDisabled();
 await expect(step.getByText(/70 still to assign/)).toBeVisible();
 await fill({...hunter,claymore_trap:3});
 await expect(step.getByRole('button',{name:'Review rebuild'})).toBeDisabled();
 await fill({claymore_trap:4});
 await step.getByRole('button',{name:'Review rebuild'}).click();
 const review=page.getByRole('region',{name:'Full skill rebuild review'});
 await expect(review.getByText('20 current-job skill points',{exact:true})).toBeVisible();
 const read=()=>page.evaluate(()=>window.__ragnaDebug?.renderer?.previousFrame?.state?.characters?.[0]??null);
 expect((await read()).skills.true_sight).toBe(4);
 await review.getByRole('button',{name:'Confirm skill rebuild'}).click();
 const expected={job:'sniper',jobLevel:20,level:90,skillPointCarry:100,attributes:{dex:10},
  skills:{...archer,...hunter}};
 await expect.poll(read).toMatchObject(expected);
 expect((await read()).skills.true_sight).toBeUndefined();
 await page.reload();
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await expect.poll(read).toMatchObject(expected);
 expect((await read()).skills.true_sight).toBeUndefined();
});
