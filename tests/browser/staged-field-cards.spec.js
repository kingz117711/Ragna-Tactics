import {test,expect} from '@playwright/test';
import {readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {stageSoloWorker} from '../fixtures/mvp-workerd-stage.mjs';
import {createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const [width,enabled] of [[1440,true],[390,false]])test('field cards '+(enabled?'claim and reload':'stay off')+' at '+width,async({page})=>{
 test.setTimeout(65000);
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',
   FIELD_CARD_READER_V1:'1',
   ...(enabled?{FIELD_CARD_PUBLIC_DROPS:'1'}:{})};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 if(enabled){
  const worker=join(stage,'cloudflare','worker.js'),code=readFileSync(worker,'utf8');
  const draw='claimStagedFieldCards(envelope.state,stagedFieldDraw())';
  expect(code).toContain(draw);
  writeFileSync(worker,code.replace(draw,'claimStagedFieldCards(envelope.state,()=>0)'));
 }
 const mf=new Miniflare(opts),origin='https://field-cards.local.invalid';
 const account={username:'CardsLab',email:'fieldcards@example.invalid',password:'disposable field card fixture'};
 const requests=[];
 try{
  const db=await mf.getD1Database('DB');
  for(const name of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
   const sql=readFileSync(new URL(name,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  }
  // Reserve the first account without enabling any owner/pilot privilege.
  const other=await mf.dispatchFetch(origin+'/auth/register',{method:'POST',headers:{'content-type':'application/json'},
   body:JSON.stringify({username:'OtherFixture',email:'otherfixture@example.invalid',password:'disposable nonplayer fixture'})});
  expect(other.status).toBe(201);
  const signup=await mf.dispatchFetch(origin+'/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(account)});
  expect(signup.status).toBe(201);
  const {token}=await signup.json();
  const me=await mf.dispatchFetch(origin+'/auth/me?cardSaveProtocol=2&potionCarryProtocol=1&travelPackProtocol=1&skillRankSaveProtocol=1&gearEnchantProtocol=1&fieldCardSaveProtocol=1',{headers:{authorization:'Bearer '+token}});
  const flags=await me.json();
  expect(flags.fieldCardAwardsProof===true).toBe(enabled);
  expect(flags.forgeGearCatalog===true).toBe(false);
  expect(flags.gearEnchantCost??null).toBe(null);
  const s=createGame(58),now=Date.now();
  if(enabled){
   s.milestones.enemiesDefeated=2;
   s.milestones.stagedFieldKills={ferus:{normal:1,elite:0},uzhas:{normal:0,elite:1}};
  }
  await db.prepare('INSERT INTO saves VALUES(2,1,?,?,10)').bind('rt-card-v7:'+encodeSave(s,now),now).run();
  await page.setViewportSize({width,height:844});
  await page.route('https://**',r=>r.abort());
  await page.route('**/api/**',async route=>{
   const q=route.request(),u=new URL(q.url()),path=u.pathname.slice(4),body=q.postData();
   const res=await mf.dispatchFetch(origin+path+u.search,{method:q.method(),headers:q.headers(),...(body===null?{}:{body})});
   requests.push({path,method:q.method(),status:res.status,claim:body!==null&&q.method()==='PUT'&&Boolean(q.postDataJSON()?.fieldClaimNonce)});
   await route.fulfill({status:res.status,contentType:'application/json',body:await res.text()});
  });
  await page.goto('/?login=1');
  const login=page.locator('[data-login-form]');
  const signIn=async()=>{
   await login.locator('[name=username]').fill(account.username);
   await login.locator('[name=password]').fill(account.password);
   await login.getByRole('button',{name:'Sign in'}).click();
   await expect(page.locator('#roster [data-character="c1"]')).toBeVisible({timeout:30000});
  };
  await signIn();
  const get=()=>db.prepare('SELECT envelope FROM saves WHERE user_id=2 AND slot=1').first();
  await page.locator('#settings-button').click();
  await page.getByRole('button',{name:'Leave game',exact:true}).click();
  await page.getByRole('button',{name:'Save & leave',exact:true}).click();
  await expect(login).toBeVisible({timeout:13000});
  const saved=(await get()).envelope;
  const parsed=JSON.parse(saved.slice(saved.indexOf(':')+1)).state;
  expect(parsed.inventory.cards.ferus??0).toBe(enabled?1:0);
  expect(parsed.inventory.cards.uzhas??0).toBe(enabled?1:0);
  const claims=()=>requests.filter(r=>r.method==='PUT'&&r.path.includes('/v5/')&&r.claim);
  if(enabled){
   expect(saved).toMatch(/^rt-card-v8:/);
   expect(claims()).toHaveLength(1);
   expect(claims()[0].status).toBe(200);
   await signIn();
   const bag=page.locator('#field-hud-nav [data-hub-tab="bag"]');
   if(await bag.isVisible()){
    await bag.click();
    await page.locator('.hud-local-tabs [data-hub-tab="cards"]').click();
   }else{
    await page.locator('#bag-button').click();
    await page.locator('[data-bag-station="cards"]').click();
   }
   for(const name of ['Red Ferus Card','Uzhas Card'])await expect(page.locator('.ro-card-tile').filter({hasText:name})).toHaveCount(1);
   await expect.poll(async()=>JSON.parse((await get()).envelope.replace(/^rt-card-v8:/,'')).state.inventory.cards.uzhas).toBe(1);
  }else{
   expect(saved).not.toMatch(/^rt-card-v8:/);
   expect(claims()).toHaveLength(0);
  }
 }finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
