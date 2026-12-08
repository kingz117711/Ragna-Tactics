import {test,expect} from '@playwright/test';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from '../fixtures/mvp-workerd-stage.mjs';
import {command,createGame} from '../../src/sim.js';
import {encodeSave} from '../../src/persistence.js';

for(const width of [1440,390])test(`Restock on an older cloud reader spends nothing at ${width}px`,async({page})=>{
 test.setTimeout(85000);
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1'};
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
  expect(command(s,{type:'deploy',ids,mapId:'meadow'})).toBeNull();
  expect(command(s,{type:'rally',ids,mapId:'meadow',point:c.home,radius:6})).toBeNull();
  const center={...c.home};s.maps.meadow.monsters=[];
  const initial=await mf.dispatchFetch(base+slot,{method:'PUT',headers,body:JSON.stringify({
   cardSaveProtocol:2,potionCarryProtocol:1,expectedCheckpoint:null,envelope:JSON.parse(encodeSave(s))
  })});
  expect(initial.status,await initial.clone().text()).toBe(200);
  const red=width===390?24:100,orange=width===390?24:100;
  if(width===390){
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
  await page.locator('#roster [data-character="c1"]').click();
  const locate=page.locator('#individual-orders [data-world-character="c1"]');
  if(await locate.isVisible())await locate.click();
  await page.locator('#orders-supplies').click();
  await page.getByRole('button',{name:'Restock SP'}).click();
  await page.getByRole('spinbutton',{name:'Carry target'}).fill('100');
  await expect(page.getByText('Pack 12 from shared stock · Buy 88 for 8,800 Zeny')).toBeVisible();
  await page.getByRole('button',{name:'Return & restock'}).click();
  await expect(page.getByText('This restock needs the newer cloud save reader. No Zeny was spent.')).toBeVisible({timeout:4500});
  await page.locator('#potion-restock-form').getByRole('button',{name:'Close',exact:true}).click();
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
