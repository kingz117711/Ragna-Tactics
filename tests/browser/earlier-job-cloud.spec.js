import {test,expect} from '@playwright/test';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from '../fixtures/mvp-workerd-stage.mjs';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390])test(`Signed-in earlier job retraining and cloud readback at ${width}px`,async({page})=>{
 test.setTimeout(85000);
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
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
  Object.assign(c,{job:'starGladiator',level:90,jobLevel:35,skillPointCarry:3,buildId:null,skills:{tk_kick:3},travelPack:{blue_potion:500,windstep:50,fire_converter:100},activeSkills:[],activeSkill:null});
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
   await page.locator('#roster [data-character="c1"]').first().click({button:'right'});
   await page.locator('[data-workspace-page="skills"]').click();
  };
  await signIn();
  await openSkills();
  await page.getByRole('button',{name:'Retrain earlier-job skills'}).click();
  const editor=page.getByRole('region',{name:'Earlier job retraining'});
  await expect(editor.getByLabel('Earlier job')).toHaveValue('taekwon');
  await editor.locator('#earlier-rank-tk_kick').fill('2');
  await editor.locator('#earlier-rank-tk_kihop').fill('1');
  await editor.getByRole('button',{name:'Review changes'}).click();
  await page.getByRole('button',{name:'Apply skill changes'}).click();
  const read=()=>page.evaluate(()=>window.__ragnaDebug.renderer.previousFrame.state.characters[0]);
  await expect.poll(read).toMatchObject({job:'starGladiator',skillPointCarry:3,skills:{tk_kick:2,tk_kihop:1}});
  await page.locator('#settings-button').click();
  await page.getByRole('button',{name:'Leave game',exact:true}).click();
  await page.getByRole('button',{name:'Save & leave',exact:true}).click();
  await expect(page.locator('#login-screen')).toBeVisible({timeout:16000});
  const saved=await mf.dispatchFetch(base+slot+'?cardSaveProtocol=2&potionCarryProtocol=1&skillRankSaveProtocol=1&travelPackProtocol=1&checkpoint=1',{headers});
  expect(saved.status,await saved.clone().text()).toBe(200);
  const {envelope}=await saved.json();
  expect(envelope.state.characters[0]).toMatchObject({job:'starGladiator',jobLevel:35,skillPointCarry:3,skills:{tk_kick:2,tk_kihop:1}});
  expect(envelope.state.characters[0].travelPack).toEqual({blue_potion:500,windstep:50,fire_converter:100});
  expect((await mf.dispatchFetch(base+'/save-protocol/v2/slots/1?cardSaveProtocol=2&travelPackProtocol=1',{headers})).status).toBe(428);
  await signIn();
  await openSkills();
  await expect.poll(read).toMatchObject({job:'starGladiator',skillPointCarry:3,skills:{tk_kick:2,tk_kihop:1}});
  expect(errors).toEqual([]);
 }catch(e){console.log(JSON.stringify(traffic));throw e;}finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
