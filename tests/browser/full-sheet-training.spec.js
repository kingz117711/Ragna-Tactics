import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createGame,addGearToBag} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';

async function load(page,width,s,path='/?skip-login=1&hud-preview=1'){
  await page.setViewportSize({width,height:900});
  await page.route('https://**',r=>r.abort());
  const checkedArt=new Map();
  await page.route('**/assets/skill-icons/**',r=>{
    const file=new URL(r.request().url()).pathname.split('/').at(-1);
    if(!/^[a-zA-Z0-9_-]+\.png$/.test(file))return r.continue();
    if(!checkedArt.has(file)){
      try{checkedArt.set(file,execFileSync('git',['show',`HEAD:public/assets/skill-icons/${file}`],{stdio:['ignore','pipe','ignore']}));}
      catch{checkedArt.set(file,null);}
    }
    const bytes=checkedArt.get(file);
    return bytes?r.fulfill({contentType:'image/png',body:bytes}):r.continue();
  });
  await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
    body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};`}));
  if(s)await page.addInitScript(({raw,key})=>{if(!localStorage.getItem(key))localStorage.setItem(key,raw);},{raw:encodeSave(s),key:SAVE_KEY});
  await page.goto(path);
  await expect(page.locator('#loading')).toBeHidden({timeout:30000});
}
async function openSkills(page,width){
  await page.locator(width===390?'#open-sheet-btn':'[data-open-sheet="c1"]').click();
  await page.locator('[data-workspace-page="skills"]').click();
  await page.getByRole('button',{name:'Full skill sheet'}).click();
}
for(const width of [1440,390])test('train in the full skill tree and auto-allocate from the full stats sheet '+width,async({page},info)=>{
  const s=createGame(234),c=s.characters[0];
  Object.assign(c,{job:'archer',level:32,jobLevel:20,skills:{owls_eye:1,double_strafe:1}});
  await load(page,width,s);
  await openSkills(page,width);
  const sheet=page.locator('dialog[data-page="skills"]');
  await expect(sheet.getByRole('heading',{name:'Learned skills'})).toHaveCount(0);
  await expect(sheet.getByRole('button',{name:'Cast this',exact:true})).toHaveCount(0);
  const ranks=sheet.locator('.skill-node[data-skill="owls_eye"]');
  await expect(ranks).toContainText('Lv. 1/');
  await ranks.getByRole('button',{name:/Raise Owl/}).click();
  await expect(ranks).toContainText('Lv. 2/');
  await page.screenshot({path:info.outputPath(`full-skills-${width}.png`)});
  await sheet.getByRole('button',{name:'Auto Skill Allocation',exact:true}).click();
  const skillReview=page.locator('dialog[data-page="auto-skill-review"]');
  await expect(skillReview).toBeVisible();
  await skillReview.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(ranks).toContainText('Lv. 2/');
  await sheet.getByRole('button',{name:'Reset skills',exact:true}).click();
  const reset=page.getByRole('region',{name:'Confirm full skill reset'});
  await reset.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(ranks).toContainText('Lv. 2/');
  await sheet.getByRole('button',{name:'Reset skills',exact:true}).click();
  await reset.getByRole('button',{name:'Reset skills',exact:true}).click();
  await expect(ranks).toContainText('Lv. 0/');
  await expect(sheet.getByText('20 skill points available')).toBeVisible();
  await sheet.locator('[data-character-page="stats"]').click();
  const stats=page.locator('dialog[data-page="stats"]');
  const before=await stats.locator('#stat-remaining').textContent();
  await stats.getByRole('button',{name:'Increase Strength',exact:true}).click();
  const draft=await stats.locator('#stat-remaining').textContent();
  expect(draft).not.toBe(before);
  await stats.getByRole('button',{name:'Auto Stat Allocation'}).click();
  const review=page.getByRole('region',{name:'Stat allocation preview'});
  await expect(review).toContainText('1 from your draft');
  await page.screenshot({path:info.outputPath(`full-stats-review-${width}.png`)});
  await review.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(stats.locator('#stat-remaining')).toHaveText(draft);
  await stats.getByRole('button',{name:'Auto Stat Allocation'}).click();
  await review.getByRole('button',{name:'Confirm allocation',exact:true}).click();
  await expect(stats).toBeVisible();
  expect(await stats.locator('#stat-remaining').textContent()).not.toBe(draft);
});

test('maximum refinement is inspectable without a +21 cost or action',async({page})=>{
  const s=createGame(42),max=addGearToBag(s,'armory_weapon_katar_150'),next=addGearToBag(s,'armory_weapon_katar_150');
  max.refine=20;next.refine=19;
  await load(page,1440,s);
  await page.locator('[data-open-sheet="c1"]').click();
  await page.locator('[data-workspace-page="gear"]').click();
  await page.locator('[data-workspace-refine]').click();
  await page.locator('#forge-picker-query').fill('katar');
  await page.locator(`[data-forge-pick="${max.uid}"]`).click();
  const details=page.locator('.camp-forge-controls');
  await expect(details).toContainText('Maximum refinement (+20)');
  await expect(details.getByText('Cost',{exact:true})).toHaveCount(0);
  await expect(details.locator('[data-refine-at-forge]')).toHaveCount(0);
  await page.locator(`[data-forge-pick="${next.uid}"]`).click();
  await expect(details).toContainText('+19 → +20');
  await expect(details).not.toContainText('+21');
});

test('the preview demo starts in a separate local save with active effects and stocked ore',async({page})=>{
  const accountCalls=[];
  await page.route('**/api/**',r=>{accountCalls.push(r.request().url());return r.abort();});
  await load(page,1440,null,'/?hud-preview=1&hud-demo=1&hud-sample=polish');
  await expect(page.getByRole('button',{name:'Movement Speed Potion on Aren'})).toBeVisible();
  await page.getByRole('button',{name:'Map Data',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Equipment drops'})).toBeVisible();
  const demoSave=await page.evaluate(()=>Object.keys(localStorage).find(k=>k.includes('dec10-ui-polish-demo')&&k.includes('save')));
  expect(demoSave).toBeTruthy();
  expect(accountCalls).toEqual([]);
});
