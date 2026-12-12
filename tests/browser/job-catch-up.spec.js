import {test,expect} from '@playwright/test';
import {createGame,command,settleOffline,setJobCatchUpAdmission} from '../../src/sim.js';
import {encodeSave,SAVE_KEY} from '../../src/persistence.js';
import {recordEarlyPromotion,selectCatchUp,applyCatchUpExperience} from '../../src/job-catch-up.js';
import {jobNeed} from '../../src/data.js';

for(const width of [390,1440])test(`earlier-job training controls at ${width}px`,async({page})=>{
 await page.setViewportSize({width,height:844});
 const s=createGame(12),c=s.characters[0];
 Object.assign(c,{job:'rebellion',level:70,jobLevel:1,buildId:'reb-desperado',skills:{gunslinger_pistol:1},skillPointCarry:1,activeSkills:['gunslinger_pistol'],activeSkill:'gunslinger_pistol'});
 c.jobCatchUp=recordEarlyPromotion(null,'gunslinger','rebellion',40,{buildId:'gun-pistol',auto:false});
 c.jobCatchUp=selectCatchUp(c.job,c.jobCatchUp,'gunslinger');
 c.jobCatchUp=applyCatchUpExperience(c.job,c.jobCatchUp,jobNeed(40,'gunslinger')).ledger;
 await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(s)});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('/?skip-login=1');
 await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator('#roster [data-character="c1"]').first().click({button:'right'});
 await page.locator('[data-workspace-page="skills"]').click();
 const panel=page.locator('[aria-label="Earlier-job catch-up"]').first();
 await expect(panel).toContainText('Gunslinger · Job Lv. 41/50');
 await expect(panel).toContainText('1 Gunslinger point available');
 await panel.getByRole('button',{name:'Pause catch-up'}).click();
 await expect(page.getByRole('button',{name:'Train Gunslinger'}).first()).toBeVisible();
 await page.locator('[data-skill-filter="gunslinger"]').first().click();
 const coin=page.locator('.skill-row[data-skill="gun_coin"]');
 await coin.getByRole('button',{name:'Earlier +'}).click();
 await expect(coin).toContainText('Lv. 1/');
 await expect(page.locator('[aria-label="Earlier-job catch-up"]').first()).toContainText('0 Gunslinger points available');
 await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state.characters[0].jobCatchUp.stages.gunslinger.points,SAVE_KEY)).toBe(0);
 expect(errors).toEqual([]);
});

test('signed-in catch-up selection and earlier rank survive cloud save and reload',async({page})=>{
 test.setTimeout(90000);
 const {readFileSync,rmSync}=await import('node:fs');
 const {stageSoloWorker}=await import('../fixtures/mvp-workerd-stage.mjs');
 const {Miniflare}=await import('miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',SAVE_CONFLICT_GUARD:'1'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const mf=new Miniflare(opts),base='https://catchup.local.invalid';
 const account={username:'CatchupTester',email:'catchup@example.invalid',password:'isolated test passphrase'};
 try{
  const db=await mf.getD1Database('DB');
  for(const name of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
   const sql=readFileSync(new URL(name,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(v=>v.trim()).filter(Boolean).map(v=>db.prepare(v)));
  }
  const signup=await mf.dispatchFetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(account)});
  expect(signup.status).toBe(201);const {token}=await signup.json();
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const s=createGame(12),c=s.characters[0];
  Object.assign(c,{job:'rebellion',level:70,jobLevel:1,buildId:'reb-desperado',skills:{gunslinger_pistol:1},skillPointCarry:1,activeSkills:['gunslinger_pistol'],activeSkill:'gunslinger_pistol'});
  c.jobCatchUp=recordEarlyPromotion(null,'gunslinger','rebellion',40,{buildId:'gun-pistol',auto:false});
  c.jobCatchUp=selectCatchUp(c.job,c.jobCatchUp,'gunslinger');
  c.jobCatchUp=applyCatchUpExperience(c.job,c.jobCatchUp,jobNeed(40,'gunslinger')).ledger;
  const optsSave={cardSaveProtocol:2,potionCarryProtocol:1,travelPackProtocol:1,skillRankSaveProtocol:1};
  const slot='/save-protocol/v3/slots/1';
  const initial=await mf.dispatchFetch(base+slot+'?jobCatchUpReader=1',{method:'PUT',headers,body:JSON.stringify({...optsSave,expectedCheckpoint:null,envelope:JSON.parse(encodeSave(s))})});
  expect(initial.status,await initial.clone().text()).toBe(200);
  await page.route('https://**',r=>r.abort());
  await page.route('**/src/sprites.js',r=>r.fulfill({contentType:'text/javascript',body:readFileSync(new URL('../../src/sprites.js',import.meta.url),'utf8')+`
Sprites.prototype.init=async function(){this.index={monsters:new Proxy({}, {get:()=>({idleHeight:24,actions:{}})}),skillIcons:{}};this.dungeonMobs={};this.fallenRecords=new Map();this.fallenLoads=new Map();};
Sprites.prototype.hero=function(){return null;};Sprites.prototype.monster=function(){return null;};Sprites.prototype.portrait=function(){return '';};Sprites.prototype.monsterPortrait=function(){return '';};
`}));
  await page.route('**/api/**',async r=>{
   const q=r.request(),url=new URL(q.url());
   const res=await mf.dispatchFetch(base+url.pathname.slice(4)+url.search,{method:q.method(),headers:q.headers(),...(q.postData()===null?{}:{body:q.postData()})});
   await r.fulfill({status:res.status,contentType:'application/json',body:await res.text()});
  });
  await page.goto('/?login=1');
  const form=page.locator('[data-login-form]');
  const signIn=async()=>{
   await form.locator('[name=username]').fill(account.username);await form.locator('[name=password]').fill(account.password);
   await form.getByRole('button',{name:'Sign in'}).click();
   await expect(page.locator('#roster [data-character="c1"]')).toBeVisible({timeout:30000});
  };
  const open=async()=>{await page.locator('#roster [data-character="c1"]').first().click({button:'right'});await page.locator('[data-workspace-page="skills"]').click();};
  await signIn();await open();
  await expect(page.locator('[aria-label="Earlier-job catch-up"]').first()).toContainText('1 Gunslinger point available');
  await page.locator('[data-skill-filter="gunslinger"]').first().click();
  await page.locator('.skill-row[data-skill="gun_coin"]').getByRole('button',{name:'Earlier +'}).click();
  await page.locator('#settings-button').click();await page.getByRole('button',{name:'Leave game',exact:true}).click();
  await page.getByRole('button',{name:'Save & leave',exact:true}).click();
  await expect(page.locator('#login-screen')).toBeVisible({timeout:16000});
  const query='?cardSaveProtocol=2&potionCarryProtocol=1&travelPackProtocol=1&skillRankSaveProtocol=1&jobCatchUpReader=1&checkpoint=1';
  const read=await mf.dispatchFetch(base+slot+query,{headers});expect(read.status,await read.clone().text()).toBe(200);
  const saved=(await read.json()).envelope.state.characters[0];
  expect(saved.skills.gun_coin).toBe(1);expect(saved.jobCatchUp.stages.gunslinger.points).toBe(0);
  await signIn();await open();
  await expect(page.locator('[aria-label="Earlier-job catch-up"]').first()).toContainText('0 Gunslinger points available');
 }finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});


test('offline worker preserves the selected catch-up track and matches foreground replay',async({page})=>{
 const sample=createGame(63),c=sample.characters[0];c.level=99;c.jobLevel=10;
 setJobCatchUpAdmission(true);
 try{
  expect(command(sample,{type:'promote',ids:[c.id],job:'gunslinger'})).toBeNull();c.jobLevel=40;
  expect(command(sample,{type:'promote',ids:[c.id],job:'rebellion'})).toBeNull();
  expect(command(sample,{type:'job-catch-up-select',ids:[c.id],stage:'gunslinger'})).toBeNull();
  c.level=1;c.attributes={str:99,agi:99,dex:99};c.jobCatchUp.stages.gunslinger.exp=jobNeed(40,'gunslinger')-1;
  expect(command(sample,{type:'deploy',ids:[c.id],mapId:'meadow'})).toBeNull();
  const native=structuredClone(sample);settleOffline(native,180);
  await page.goto('/?skip-login=1');
  const workerState=await page.evaluate(state=>new Promise((resolve,reject)=>{
    const w=new Worker('/src/offline-worker.js',{type:'module'}),timer=setTimeout(()=>{w.terminate();reject(Error('worker timed out'));},30000);
    w.onerror=e=>{clearTimeout(timer);w.terminate();reject(Error(e.message));};
    w.onmessage=({data})=>{if(data.error){clearTimeout(timer);w.terminate();reject(Error(data.error));}
      else if(data.state){clearTimeout(timer);w.terminate();resolve(data.state);}};
    w.postMessage({state,elapsed:180,jobCatchUpAdmission:true,expandedSkillTraining:true,mode:'offline'});
  }),sample);
  expect(workerState.characters[0].jobCatchUp.stages.gunslinger.level).toBeGreaterThan(40);
  expect(workerState.characters[0].jobCatchUp).toEqual(native.characters[0].jobCatchUp);
  expect(workerState.characters[0].skills).toEqual(native.characters[0].skills);
  expect(workerState.characters[0].jobLevel).toBe(native.characters[0].jobLevel);
 }finally{setJobCatchUpAdmission(false);}
});

test('early promotion records the former job and presents the catch-up choice',async({page})=>{
 const s=createGame(18),c=s.characters[0];
 Object.assign(c,{job:'gunslinger',level:70,jobLevel:40,buildId:'gun-pistol',skills:{gunslinger_pistol:1},skillPointCarry:0,activeSkills:['gunslinger_pistol'],activeSkill:'gunslinger_pistol'});
 await page.addInitScript(({key,raw})=>localStorage.setItem(key,raw),{key:SAVE_KEY,raw:encodeSave(s)});
 await page.goto('/?skip-login=1');await expect(page.locator('#loading')).toBeHidden({timeout:30000});
 await page.locator('#roster [data-character="c1"]').first().click({button:'right'});
 await page.locator('[data-workspace-page="jobs"]').click();
 await expect(page.locator('#workspace-content')).toContainText('earn missing Gunslinger levels later');
 await page.locator('[data-workspace-job="rebellion"]').click();await page.locator('[data-workspace-promote]').click();
 await page.locator('[data-workspace-page="skills"]').click();
 await expect(page.locator('[aria-label="Earlier-job catch-up"]').first()).toContainText('Gunslinger · Job Lv. 40/50');
 await page.getByRole('button',{name:'Train Gunslinger'}).first().click();
 await expect(page.getByRole('button',{name:'Pause catch-up'}).first()).toBeVisible();
});
