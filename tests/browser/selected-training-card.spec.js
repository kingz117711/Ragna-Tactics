import {test,expect} from '@playwright/test';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from '../fixtures/mvp-workerd-stage.mjs';
import {createGame} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';
import {autoSkillPlan} from '../../src/skill-training.js';
import {skillPointsFor} from '../../src/data.js';

for(const width of [1440,390])test(`Skills-page card drives training after full reset at ${width}px`,async({page})=>{
 test.setTimeout(85000);
 const soul=width===1440, chosen=soul?'ac-soul':'ac-meteor', combat='assassin-katar';
 const expectedName=soul?'Soul Destroyer':'Meteor Cross';
 const targetSkill=soul?'soul_destroyer':'meteor_assault_cross', otherSkill=soul?'meteor_assault_cross':'soul_destroyer';
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker(process.env.RT_REFUND_WORKER_ROOT?new URL(process.env.RT_REFUND_WORKER_ROOT):undefined);
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const mf=new Miniflare(opts);
 const base='https://skills.local.invalid',slot='/save-protocol/v3/slots/1';
 const account={username:'SupplyTester',email:'supplytest@example.invalid',password:'isolated test passphrase'};
 const errors=[],traffic=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const db=await mf.getD1Database('DB');
  for(const name of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
   const sql=readFileSync(new URL(name,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(value=>value.trim()).filter(Boolean).map(value=>db.prepare(value)));
  }
  const signup=await mf.dispatchFetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(account)});
  expect(signup.status).toBe(201);
  const {token}=await signup.json(), headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const s=createGame(41), c=s.characters[0];
  Object.assign(c,{job:'assassinCross',level:90,jobLevel:20,buildId:combat,skills:{double_attack:5,sonic_blow:4},attributes:{dex:10},activeSkills:['sonic_blow'],activeSkill:'sonic_blow'});
  const initial=await mf.dispatchFetch(base+'/save-protocol/v2/slots/1',{method:'PUT',headers,body:JSON.stringify({
   cardSaveProtocol:2,travelPackProtocol:1,expectedCheckpoint:null,envelope:JSON.parse(encodeSave(s))
  })});
  expect(initial.status,await initial.clone().text()).toBe(200);
  await page.setViewportSize({width,height:844});
  await page.route('https://**',r=>r.abort());
  await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',
   body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
  await page.route('**/api/**',async r=>{
   const q=r.request(),url=new URL(q.url());
   const res=await mf.dispatchFetch(base+url.pathname.slice(4)+url.search,{method:q.method(),
    headers:q.headers(),...(q.postData()===null?{}:{body:q.postData()})});
   const raw=await res.text();
   traffic.push([url.pathname,url.search,q.method(),res.status,url.pathname.endsWith('/auth/me')?raw:undefined]);
   await r.fulfill({status:res.status,contentType:'application/json',body:raw});
  });
  await page.goto('/?login=1');
  const form=page.locator('[data-login-form]');
  const signIn=async()=>{
   await form.locator('[name=username]').fill(account.username);
   await form.locator('[name=password]').fill(account.password);
   await form.getByRole('button',{name:'Sign in'}).click();
   await expect(page.locator('#roster [data-character="c1"]')).toBeVisible({timeout:30000});
  };
  const openSkills=async()=>{
   if(await page.locator('[data-workspace-page="skills"]').isVisible()){await page.locator('[data-workspace-page="skills"]').click();return;}
   await page.locator('#roster [data-character="c1"]').first().click({button:'right'});
   await page.locator('[data-workspace-page="skills"]').click();
  };
  await signIn();
  await openSkills();
  await page.locator('.skill-tree-drawer > summary').click();
  const card=page.locator('.build-card[data-build="'+chosen+'"]');
  await card.getByRole('button',{name:'Select build',exact:true}).click();
  await expect(page.getByRole('region',{name:'Automatic skill training'})).toContainText('Training build: '+expectedName);
  await page.locator('[data-review-full-skill-refund]').click();
  await page.locator('[data-skill-refund-confirm]').click();
  await expect(page.locator('.skill-pts-pill')).toHaveText('120 skill points');
  await expect(page.locator('[data-skill-refund-progress]')).toContainText('Thief · 50 left to spend');
  await page.getByRole('button',{name:'Auto Skill Allocation',exact:true}).click();
  const preview=page.locator('dialog[data-page="auto-skill-review"]');
  await expect(preview).toContainText(expectedName);
  await expect(preview).toContainText(/Job order: Thief 50 → Assassin 50 → Assassin Cross [0-9]+/);
  await expect(preview.getByRole('button',{name:'Enable ongoing training'})).toHaveCount(0);
  await preview.getByRole('button',{name:'Apply once'}).click();
  await expect(page.locator('.skill-pts-pill')).not.toHaveText('120 skill points');
  await page.locator('#settings-button').click();
  await page.getByRole('button',{name:'Leave game',exact:true}).click();
  await page.getByRole('button',{name:'Save & leave',exact:true}).click();
  await expect(page.locator('#login-screen')).toBeVisible({timeout:16000});
  const updated=await mf.dispatchFetch(base+slot+'?cardSaveProtocol=2&potionCarryProtocol=1&skillRankSaveProtocol=1&travelPackProtocol=1&skillRefundReader=1&checkpoint=1',{headers});
  expect(updated.status,await updated.clone().text()).toBe(200);
  const result=await updated.json();
  const applied=decodeSave(JSON.stringify(result.envelope)).state.characters[0];
  expect(applied.buildId).toBe(combat);
  expect(applied.skillTrainingPreset).toBe(chosen);
  expect(applied.skills[targetSkill]).toBe(4);
  expect(applied.skills[otherSkill]??0).toBe(0);
  expect(skillPointsFor(applied)).toBeGreaterThan(0);
  console.log('VERIFIED BUILD',expectedName,targetSkill,applied.skills[targetSkill],otherSkill,applied.skills[otherSkill]??0);
  await signIn();
  await openSkills();
  await page.getByRole('button',{name:'Auto Skill Allocation',exact:true}).click();
  await expect(preview).toContainText(expectedName);
  expect(errors).toEqual([]);
 }catch(e){console.log(JSON.stringify(traffic));throw e;}finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
