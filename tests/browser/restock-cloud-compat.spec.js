import {test,expect} from '@playwright/test';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from '../fixtures/mvp-workerd-stage.mjs';
import {command,createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const [width,currentReader,batch] of [[1440,false,false],[1440,true,false],[390,false,false],[390,true,false],[390,false,true],[390,true,true]])test(`Signed-in Restock at ${width}px (${currentReader?'current':'older'} reader${batch?' · combined':''})`,async({page})=>{
 test.setTimeout(85000);
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1'};
 if(currentReader)opts.bindings.SKILL_RANK_SAVE_V1='1';
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const mf=new Miniflare(opts);
 const base='https://restock.local.invalid',slot='/save-protocol/v2/slots/1';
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
  const s=createGame(41), c=s.characters[0], ids=[c.id];
  s.inventory.zeny=10000;s.inventory.items.blue_potion=12;c.potions=100;c.supplies={orange_potion:100};
  c.tactics.potionAt=0;c.tactics.spPotionAt=0;c.autoBattle.enabled=false;
  if(currentReader){
    c.potions=0;c.supplies={};c.travelPack={orange_potion:500};
    s.inventory.supplyStock={...s.inventory.supplyStock,white_potion:450};
  }else{
    expect(command(s,{type:'deploy',ids,mapId:'meadow'})).toBeNull();
    expect(command(s,{type:'rally',ids,mapId:'meadow',point:c.home,radius:6})).toBeNull();
  }
  const center={...c.home};s.maps.meadow.monsters=[];
  const initial=await mf.dispatchFetch(base+slot,{method:'PUT',headers,body:JSON.stringify({
   cardSaveProtocol:2,potionCarryProtocol:1,...(currentReader?{travelPackProtocol:1}:{}),expectedCheckpoint:null,envelope:JSON.parse(encodeSave(s))
  })});
  expect(initial.status,await initial.clone().text()).toBe(200);
  const red=width===390?24:100,orange=width===390?24:100;
  if(width===390&&!currentReader){
    const {checkpoint}=await initial.json();
    // The stored carry marker stays even after the old stacks are consumed.
    c.potions=red;c.supplies.orange_potion=orange;
    const afterConsumption=await mf.dispatchFetch(base+slot,{method:'PUT',headers,body:JSON.stringify({
      cardSaveProtocol:2,potionCarryProtocol:1,expectedCheckpoint:checkpoint,envelope:JSON.parse(encodeSave(s))
    })});
    expect(afterConsumption.status,await afterConsumption.clone().text()).toBe(200);
  }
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
   traffic.push([url.pathname,url.search,q.method(),res.status,url.pathname.endsWith('/auth/me')||res.status>=400?raw:undefined]);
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
  await signIn();
  if(currentReader){
   if(width===390)await page.getByRole('button',{name:'Open camp merchant'}).click();
   else await page.locator('[data-action="merchant"]').click();
   await page.getByRole('button',{name:'Manage travel supply'}).click();
   const orange=page.locator('[data-provision-row="orange_potion"]'), blue=page.locator('[data-provision-row="blue_potion"]');
   await expect(orange).toContainText('Full · 500/500');
   await expect(orange.locator('[data-open-restock]')).toHaveCount(0);
   await expect(page.locator('[data-provision-row="white_potion"]')).toContainText('450 shared');
   await expect(blue.getByText('Pack/return qty')).toBeVisible();
   await page.getByRole('button',{name:'Restock potions',exact:true}).click();
   if(batch){
    await page.locator('[name=potion0]').selectOption('red_potion');
    await page.locator('[name=target0]').fill('20');
    await page.locator('[name=target1]').fill('20');
    await expect(page.locator('[data-restock-summary]')).toContainText('Total: 1,200 Zeny');
   }else{
   await page.locator('[name=potion0]').selectOption('');
   const target=page.locator('[name=target1]');
   await target.fill('500');
   await expect(page.getByText(/Short 38,800 Zeny/)).toBeVisible();
   await target.fill('20');
   await expect(page.getByText(/Pack 12 from shared stock · Buy 8 for 800 Zeny/)).toBeVisible();
   }
   await page.locator('#potion-restock-form button[type="submit"]').click();
   await expect(page.getByText('Restocked.',{exact:true})).toBeVisible();
   await expect(page.locator('#potion-restock-form button[type="submit"]')).toBeDisabled();
   await page.locator('#potion-restock-form').getByRole('button',{name:'Close',exact:true}).click();
   await expect(page.locator('#modal')).toBeVisible();
   await page.locator('#modal-close').click();
   await expect(page.locator('#modal')).toBeHidden();
   await page.locator('#settings-button').click();
   await page.getByRole('button',{name:'Leave game',exact:true}).click();
   await page.getByRole('button',{name:'Save & leave',exact:true}).click();
   await expect(page.locator('#login-screen')).toBeVisible({timeout:16000});
   const saved=await mf.dispatchFetch(base+'/save-protocol/v3/slots/1?cardSaveProtocol=2&potionCarryProtocol=1&skillRankSaveProtocol=1&travelPackProtocol=1&checkpoint=1',{headers});
   expect(saved.status,await saved.clone().text()).toBe(200);
   const {envelope}=await saved.json(), after=envelope.state.characters[0];
   expect([after.travelPack.orange_potion,after.travelPack.blue_potion,envelope.state.inventory.zeny]).toEqual([500,20,batch?8800:9200]);
   if(batch)expect(after.travelPack.red_potion).toBe(20);
   expect(envelope.state.inventory.supplyStock.white_potion).toBe(450);
   expect(envelope.state.inventory.items.blue_potion??0).toBe(0);
   expect(errors).toEqual([]);
   return;
  }
  await page.locator('#roster [data-character="c1"]').click();
  const locate=page.locator('#individual-orders [data-world-character="c1"]');
  if(await locate.isVisible())await locate.click();
  await page.locator('#orders-supplies').click();
  await page.getByRole('button',{name:'Restock potions'}).click();
  if(batch){
   await page.locator('[name=potion0]').selectOption('red_potion');
   await page.locator('[name=target0]').fill('40');
   await page.locator('[name=target1]').fill('30');
   await page.getByRole('button',{name:'Return & restock',exact:true}).click();
  }else{
   await page.locator('[name=potion0]').selectOption('');
   await page.locator('[name=target1]').fill('100');
   await expect(page.getByText(/Pack 12 from shared stock · Buy 88 for 8,800 Zeny/)).toBeVisible();
   await page.getByRole('button',{name:'Return & restock'}).click();
  }
  await expect(page.getByText('This restock needs the newer cloud save reader. No Zeny was spent.')).toBeVisible({timeout:4500});
  await page.locator('#potion-restock-form').getByRole('button',{name:'Close',exact:true}).click();
  await page.locator('#orders-supply-form').getByRole('button',{name:'Close',exact:true}).click();
  await expect(page.locator('#modal')).not.toBeVisible();
  await page.locator('#settings-button').click();
  await page.getByRole('button',{name:'Leave game',exact:true}).click();
  await page.getByRole('button',{name:'Save & leave',exact:true}).click();
  await expect(page.locator('#login-screen')).toBeVisible({timeout:16000});
  const saved=await mf.dispatchFetch(base+slot+'?cardSaveProtocol=2&potionCarryProtocol=1&checkpoint=1',{headers});
  expect(saved.status,await saved.clone().text()).toBe(200);
  const {envelope}=await saved.json(), after=envelope.state.characters[0];
  expect([after.potions,after.supplies.orange_potion,after.supplies.blue_potion,envelope.state.inventory.zeny]).toEqual([red,orange,undefined,10000]);
  expect([after.mapId,after.farmCenter,after.farmRadius]).toEqual(['meadow',center,6]);
  expect(envelope.state.inventory.items.blue_potion).toBe(12);
  expect(after.travelPack).toBeUndefined();
  expect(traffic.filter(row=>row[2]==='PUT'&&row[3]===428)).toEqual([]);
  await signIn();
  await page.locator('#roster [data-character="c1"]').click();
  if(await locate.isVisible())await locate.click();
  await page.locator('#orders-supplies').click();
  await expect(page.getByText('Blue Potion · 0 carried')).toBeVisible();
  expect(errors).toEqual([]);
 }catch(e){console.log(JSON.stringify(traffic));throw e;}finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
