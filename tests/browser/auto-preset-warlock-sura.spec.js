import {test,expect} from '@playwright/test';
import {createGame,command} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';
import {JOBS,promotionRequirement} from '../../src/data.js';

const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64');
const curated=['lightning_bolt','fire_bolt','napalm_beat','frost_diver','fire_ball','cold_bolt'];

function fixture(job){
 const g=createGame(41),c=g.characters[0];
 const run=cmd=>expect(command(g,{...cmd,ids:[c.id]}),JSON.stringify(cmd)).toBeNull();
 c.level=120;
 for(const target of job==='warlock'?['mage','wizard','highWizard','warlock']:['acolyte','monk','champion','sura']){
   c.jobLevel=promotionRequirement(c.job).jobLevel;
   run({type:'promote',job:target});
   if(target==='mage'){
     c.jobLevel=JOBS.mage.jobLevelCap;
     for(const [id,rank] of [['lightning_bolt',1],['fire_bolt',4],['increase_sp_recovery',1],['napalm_beat',1],['cold_bolt',5],['frost_diver',1],['fire_ball',1]]) for(let r=c.skills[id]??0;r<rank;r++)run({type:'skill-learn',skillId:id});
     run({type:'skill-preset',skills:curated});
   }
 }
 c.jobLevel=JOBS[job].jobLevelCap;
 run({type:'build',buildId:job==='warlock'?'wl-tetra':'sura-tank'});
 return g;
}

async function openSkills(page,job,width){
 test.setTimeout(55000);
 await page.setViewportSize({width,height:width===390?844:950});
 await page.emulateMedia({reducedMotion:'reduce'});
 const origin=new URL(test.info().project.use.baseURL).origin;
 await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin)return route.abort();
   if(/\.(png|webp|jpg|avif)$/i.test(url.pathname))return route.fulfill({contentType:'image/png',body:pixel});
   if(url.pathname.startsWith('/api/'))return route.abort();
   return route.continue();
 });
 await page.addInitScript(({key,raw})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{key:SAVE_KEY,raw:encodeSave(fixture(job))});
 await page.goto('/?skip-login=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#loading')).toBeHidden({timeout:25000});
 await page.evaluate(()=>{window.__ragnaDebug.renderer.draw=()=>{};});
 await expect(page.locator('#roster [data-character="c1"]')).toHaveAttribute('aria-pressed','true');
 await page.locator('#open-sheet-btn').click();
 await page.locator('[data-workspace-page="skills"]').click();
 return page.locator('#workspace-content');
}
const slots=(root,key='combo')=>root.locator('[data-'+key+'-skill]').evaluateAll(rows=>rows.map(e=>e.getAttribute(rows[0]?.hasAttribute('data-combo-skill')?'data-combo-skill':'data-buff-skill')));
const c1=page=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.characters[0],SAVE_KEY);
async function train(page,goals,button='Apply once'){
 const pane=page.locator('#workspace-content');
 await pane.getByRole('button',{name:'Review Auto Skill Allocation'}).click();
 const dialog=page.locator('#modal[open][data-page=auto-skill-review]');
 for(const goal of goals)await expect(dialog.locator('p').filter({hasText:'Build goals:'})).toContainText(goal);
 await dialog.getByRole('button',{name:button,exact:true}).click();
 await expect(dialog).toHaveCount(0);
}
for(const width of [1440,390]){
 test(`Warlock's curated attack slots survive real Auto Training at ${width}px, until explicit preset selection`,async({page})=>{
   const pane=await openSkills(page,'warlock',width);
   expect(await slots(pane)).toEqual(curated);
   const prior=await c1(page);
   await pane.getByRole('button',{name:'Review Auto Skill Allocation'}).click();
   const review=page.locator('#modal[open][data-page=auto-skill-review]');
   await expect(review).toContainText('Nothing changes until you confirm');
   expect((await c1(page)).skills).toEqual(prior.skills);
   await review.getByRole('button',{name:'Cancel',exact:true}).click();
   await expect(review).toHaveCount(0);
   await train(page,['Tetra Vortex Lv. 1','Crimson Rock Lv. 3','Soul Expansion Lv. 1'],width===390?'Enable ongoing training':'Apply once');
   expect(await slots(pane)).toEqual(curated);
   await expect.poll(async()=>{const c=await c1(page);return [c.skills.wl_tetra_vortex,c.skills.wl_crimson_rock,c.skills.wl_soul_expansion,c.activeSkills,c.tactics?.autoSkill];}).toEqual([1,3,1,curated,prior.tactics?.autoSkill]);
   await pane.getByText('Class Dependency Tree & Build Presets',{exact:true}).press('Enter');
   await pane.locator('[data-build=wl-tetra]').click();
   expect(await slots(pane)).toEqual(['wl_tetra_vortex','wl_crimson_rock','wl_soul_expansion']);
   expect(await slots(pane,'buff')).toEqual(['wl_summon_fire_ball','wl_summon_water_ball','wl_summon_lightning_ball','wl_summon_stone']);
 });
 test(`Frontline Sura trains and explicitly selects two legal strikes via actual Skills UI at ${width}px`,async({page})=>{
   const pane=await openSkills(page,'sura',width);
   await train(page,['Rising Dragon Lv. 5','Gate of Hell Lv. 3','Tiger Knuckle Fist Lv. 3']);
   await pane.getByText('Class Dependency Tree & Build Presets',{exact:true}).press('Enter');
   const card=pane.locator('[data-build=sura-tank]');
   await expect(card).toContainText('Gate of Hell');
   await expect(card).toContainText('Tiger Knuckle Fist');
   await card.click();
   expect(await slots(pane)).toEqual(['gate_of_hell','tiger_knuckle']);
   expect(await slots(pane,'buff')).toEqual(['sr_rising_dragon']);
   await expect.poll(async()=>{const c=await c1(page);return [c.skills.gate_of_hell,c.skills.tiger_knuckle,c.skills.sr_rising_dragon,c.activeSkills,c.autoBuffs];}).toEqual([3,3,5,['gate_of_hell','tiger_knuckle'],['sr_rising_dragon']]);
 });
}
