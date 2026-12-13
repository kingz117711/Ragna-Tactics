import {join} from 'node:path';
import {test,expect} from '@playwright/test';
import {readFileSync,rmSync,writeFileSync} from 'node:fs';
const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
import {stageSoloWorker} from '../fixtures/mvp-workerd-stage.mjs';
import {soloTestPartySave} from '../fixtures/mvp-native-replay.mjs';
import {encodeSave} from '../../src/persistence.js';
const kind='thanatos',mapId='thanatos-tower',root='/solo-mvp/v1/'+kind;

for(const [width,size] of [[390,3],[390,4],[1440,5]])test('Thanatos with '+size+' party members at '+width,async({page})=>{
 test.setTimeout(60000);
 await page.setViewportSize({width,height:900});
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={SOLO_MVP_ENABLED:'1',SOLO_MVP_CLIENT:'1',MVP_CARD_CATALOG_V2:'1',
  SOLO_MVP_REWARD_KEY:'local test reward key - no production credentials'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 // Accelerate the existing Worker to a simultaneous Soul Shield and
 // cleave, without changing the UI or combat rules under test.
 const fightPath=join(stage,'cloudflare','solo-mvp','fight.js');
 const source=readFileSync(fightPath,'utf8');
 writeFileSync(fightPath,source.replace('trackSoloMvpFinalHit(s,mapId);',`trackSoloMvpFinalHit(s,mapId);
 if(replay.steps===0&&mapId==='thanatos-tower'){
   boss.hp=Math.ceil(boss.hp/2);
   s.maps[mapId].telegraph={x:boss.x,y:boss.y,radius:0,cleaveTarget:'c3',remaining:4.9,duration:4.9};
   s.maps[mapId].bossTimer=7;
 }`));
 const mf=new Miniflare(opts);
 const requests=[],pageErrors=[];
 try{
  const db=await mf.getD1Database('DB');
  for(const file of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
   const sql=readFileSync(new URL(file,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  }
  const wire=(p,init)=>mf.dispatchFetch('https://local-test.invalid'+p,init);
  const user={username:'ExpeditionTest',email:'solo@example.invalid',password:'test disposable browser login'};
  const registration=await wire('/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(user)});
  expect(registration.status).toBe(201);
  const {token}=await registration.json();
  const local=soloTestPartySave(kind);
  for(const c of local.characters)Object.assign(c,{mapId:null,status:'camp',order:'farm',targetId:null,cast:null,stance:'idle'});
  for(const c of local.characters.slice(size))c.partyId=null;
  local.characters[2].name='A & B';
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const saved=await wire('/save-protocol/v2/slots/1',{method:'PUT',headers,
   body:JSON.stringify({cardSaveProtocol:2,expectedCheckpoint:null,envelope:JSON.parse(encodeSave(local))})});
  expect(saved.status,await saved.clone().text()).toBe(200);
  page.on('pageerror',e=>pageErrors.push(e.stack));
  await page.route('https://**',r=>r.abort());
  await page.route('**/assets/**',r=>r.fulfill({status:404,body:''}));
  await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};
Sprites.prototype.monster=function(){return null;};
Sprites.prototype.portrait=function(){return '';};
Sprites.prototype.monsterPortrait=function(){return '';};
`}));
  await page.route('**/api/**',async r=>{
   const req=r.request(),url=new URL(req.url()),path=url.pathname.slice(4)+url.search;
   const response=await wire(path,{method:req.method(),headers:req.headers(),...(req.postData()===null?{}:{body:req.postData()})});
   const text=await response.text();
   requests.push({path,status:response.status,text,method:req.method()});
   await r.fulfill({status:response.status,contentType:'application/json',body:text});
  });
  await page.goto('/?login=1');
  const form=page.locator('[data-login-form]');
  await form.locator('[name=username]').fill(user.username);
  await form.locator('[name=password]').fill(user.password);
  await form.getByRole('button',{name:'Sign in'}).click();
  await expect(page.locator('.character-card')).toHaveCount(5,{timeout:18000});
  await page.locator('button[data-action=deploy]').click();
  await page.locator('#deploy-search').fill('Thanatos Summit');
  await page.locator('label[data-deploy-map=thanatos-tower]').click();
  const requirement=page.locator('#deploy-soul-seal-note');
  await expect(requirement).toBeVisible();
  if(size<4)await expect(requirement).toContainText('3 ready');
  await page.locator('#deployment-form').getByRole('button',{name:'Begin expedition'}).click();
  if(size<4){
   await expect(page.locator('#deployment-form')).toBeVisible();
   await expect(page.getByText(/Thanatos requires at least 4 standing adventurers/).first()).toBeVisible();
   await expect(page.locator('#solo-mvp-preview')).toBeHidden();
   expect(requests.some(p=>p.path.split('?')[0]===root+'/start')).toBe(false);
   expect((await db.prepare('SELECT COUNT(*) AS n FROM solo_mvp_attempts').first()).n).toBe(0);
   expect(pageErrors).toEqual([]);
   return;
  }
  await expect.poll(()=>requests.find(p=>p.path.split('?')[0]===root+'/start')?.status,{timeout:12000}).toBe(200);
  await expect.poll(()=>requests.find(p=>p.path.split('?')[0]===root+'/step'&&p.status===200)?.status,{timeout:8000}).toBe(200);
  const frames=()=>requests.filter(p=>p.path.split('?')[0]===root+'/step'&&p.status===200).map(p=>JSON.parse(p.text).frame);
  await expect.poll(()=>frames().some(f=>f.seals?.phase==='shielded'&&f.telegraph?.cleaveTarget==='c3')).toBe(true);
  await expect(page.locator('#solo-mvp-status-text')).toContainText('Soul Shield');
  await expect(page.locator('#solo-mvp-attack-warning')).toBeVisible();
  await expect(page.locator('#solo-mvp-attack-warning')).toContainText(/Soul Cleave · A & B .*\d\.\ds/);
  await expect(page.locator('#solo-mvp-followup-warning')).toHaveText('Party-wide follow-up: Soul Resonance');
  await expect(page.locator('#solo-mvp-followup-warning')).toBeInViewport();
  await expect(page.locator('#boss-status')).toBeHidden();
  await expect(page.locator('#solo-mvp-assign-seals')).toBeVisible();
  await page.locator('#solo-mvp-assign-seals').click();
  await expect.poll(()=>requests.some(p=>p.path.split('?')[0]===root+'/order'&&p.status===200)).toBe(true);
  await expect(page.locator('#solo-mvp-followup-warning')).toBeHidden({timeout:6500});
  await expect(page.locator('#solo-mvp-status-text')).toContainText('Soul Shield');
  expect(pageErrors).toEqual([]);
 }catch(e){console.log(requests.map(({path,status,text,method})=>[path,method,status,status>=400?text:undefined]).slice(-18));throw e;}
 finally{await page.unrouteAll({behavior:"wait"});await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
