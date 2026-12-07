import {test,expect} from '@playwright/test';
import {readFileSync,rmSync} from 'node:fs';
const {Miniflare}=await import('miniflare').catch(()=>import('../../deps/node_modules/miniflare/dist/src/index.js'));
import {stageSoloWorker} from '../fixtures/mvp-workerd-stage.mjs';
import {soloTestPartySave} from '../fixtures/mvp-native-replay.mjs';
import {encodeSave} from '../../src/persistence.js';
import {populateFieldMvps} from '../../src/sim.js';
import {MAPS} from '../../src/data.js';
const isField=process.env.RT_SOLO_FIELD==='1';
const kind=isField?'drake':'baphomet',mapId=isField?'sunken-captain':'arena',root='/solo-mvp/v1/'+kind;

test('existing game controls start a signed-in MVP fight and settle on cloud',async({page})=>{
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={SOLO_MVP_ENABLED:'1',SOLO_MVP_CLIENT:'1',MVP_CARD_CATALOG_V2:'1',
  SOLO_MVP_REWARD_KEY:'local test reward key - no production credentials'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const mf=new Miniflare(opts);
 const requests=[],pageErrors=[];let dropFinishOnce=true;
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
  if(isField)populateFieldMvps(local,MAPS[mapId]);
  else for(const c of local.characters)Object.assign(c,{mapId:null,status:'camp',order:'farm',targetId:null,cast:null,stance:'idle'});
  const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const saved=await wire('/save-protocol/v2/slots/1',{method:'PUT',headers,
   body:JSON.stringify({cardSaveProtocol:2,expectedCheckpoint:null,envelope:JSON.parse(encodeSave(local))})});
  expect(saved.status,await saved.clone().text()).toBe(200);
  page.on('pageerror',e=>pageErrors.push(e.stack));
  await page.route('https://**',r=>r.abort());
  await page.route('**/assets/**',r=>r.fulfill({status:404,body:''}));
  if(isField)await page.route('**/src/renderer.js',r=>{
   const foe=local.maps[mapId].monsters.find(m=>m.kind===kind);
   return r.fulfill({contentType:'text/javascript',body:readFileSync(new URL('../../src/renderer.js',import.meta.url),'utf8')+`
const pickForSoloFixture=Renderer.prototype.pickActors;
Renderer.prototype.pickActors=function(...args){
 if(this.mapId!==${JSON.stringify(mapId)})return pickForSoloFixture.call(this,...args);
 const foe={id:${JSON.stringify(foe.id)}};
 return {primary:foe,enemy:foe};
};
const floorForSoloFixture=Renderer.prototype.world;
Renderer.prototype.world=function(...args){return this.mapId===${JSON.stringify(mapId)}?${JSON.stringify({x:foe.x,y:foe.y})}:floorForSoloFixture.call(this,...args);};
Renderer.prototype.worldGateHit=()=>false;
`});
  });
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
   if(dropFinishOnce&&path.endsWith('/settle')&&response.ok){
    dropFinishOnce=false;
    return r.abort();
   }
   await r.fulfill({status:response.status,contentType:'application/json',body:text});
  });
  await page.goto('/?login=1');
  const form=page.locator('[data-login-form]');
  await form.locator('[name=username]').fill(user.username);
  await form.locator('[name=password]').fill(user.password);
  await form.getByRole('button',{name:'Sign in'}).click();
  await expect(page.locator('.character-card')).toHaveCount(5,{timeout:18000});
  if(isField){
   await expect(page.locator('#battlefield')).toBeVisible();
   await page.locator('.character-card[data-character="c1"]').dblclick();
   await expect(page.locator('#minimap')).toHaveAttribute('aria-label',/Corsair/i,{timeout:10000});
   // Render the real map and drive the native canvas listener. Offset
   // sprite picking is supplied by the renderer fixture, as art is stubbed.
   await page.locator('#battlefield').click({position:{x:180,y:160}});
  }else{
   await page.locator('button[data-action=deploy]').click();
   await page.locator('#deploy-search').fill('Labyrinth Forest');
   await page.locator('label[data-deploy-map=arena]').click();
   await page.locator('#deployment-form').getByRole('button',{name:'Begin expedition'}).click();
  }
  await expect.poll(()=>requests.find(p=>p.path===root+'/start')?.status,{timeout:12000}).toBe(200);
  if(isField){
   await expect(page.locator('#solo-mvp-preview')).not.toContainText('Confirming the saved party');
   await page.locator('#battlefield').click({position:{x:180,y:160}});
   await expect.poll(()=>requests.some(p=>p.path===root+'/order'&&p.status===200)).toBe(true);
  }
  await expect.poll(()=>requests.find(p=>p.path===root+'/step'&&p.status===200)?.status,{timeout:8000}).toBe(200);
  const frames=()=>requests.filter(p=>p.path===root+'/step'&&p.status===200).map(p=>JSON.parse(p.text).frame);
  await expect.poll(()=>frames().some(f=>f.effects.some(e=>['cast','hit','skill-hit','skill'].includes(e.kind)))).toBe(true);
  await expect.poll(()=>requests.find(p=>p.path===root+'/settle'&&p.status===200)?.status,{timeout:16000}).toBe(200);
  const result=await wire('/save-protocol/v2/slots/1?cardSaveProtocol=2&checkpoint=1',{headers}).then(r=>r.json());
  if(!isField)expect(result.envelope.state.maps[mapId].bossDefeated).toBe(true);
  expect(result.envelope.state.maps[mapId].mvpDefeatCount).toBe(1);
  expect(requests.some(p=>p.path.startsWith('/qa-solo2/'))).toBe(false);
  await expect(page.locator('#solo-mvp-preview')).toBeHidden({timeout:12000});
  expect(requests.filter(p=>p.path===root+'/settle'&&p.status===200)).toHaveLength(2);
  expect(pageErrors).toEqual([]);
  await page.reload();
  await expect(page.locator('.character-card')).toHaveCount(5,{timeout:18000});
  const reloaded=await wire('/save-protocol/v2/slots/1?cardSaveProtocol=2&checkpoint=1',{headers}).then(r=>r.json());
  expect(reloaded.envelope.state.maps[mapId].mvpDefeatCount).toBe(1);
  expect(pageErrors).toEqual([]);
 }catch(e){console.log(requests.map(({path,status,text,method})=>[path,method,status,status>=400?text:undefined]).slice(-18));throw e;}
 finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
