import {test,expect} from '@playwright/test';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from '../fixtures/mvp-workerd-stage.mjs';
import {addGearToBag,command,createGame} from '../../src/sim.js';
import {GEAR_ITEMS} from '../../src/data.js';
import {encodeSave} from '../../src/persistence.js';
import {BALANCED_ENCHANT_DUST_COST,normalEnchantOptions} from '../../src/gear-enchant-rules.js';

for(const width of [1440,390])test(`Forge rolls and cloud recovery at ${width}px`,async({page})=>{
 test.setTimeout(45000);
 page.setDefaultTimeout(7000);
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',GEAR_ENCHANT_PILOT:'1',GEAR_ENCHANT_PILOT_USER_ID:'1',GEAR_ENCHANT_DUST_COST:String(BALANCED_ENCHANT_DUST_COST),GEAR_ENCHANT_FIELD_DUST:'1',GEAR_ENCHANT_MIXED_V1:'1'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const mf=new Miniflare(opts);
 const base='https://restock.local.invalid',slot='/save-protocol/v4/slots/1';
 const username='Forge'+crypto.randomUUID().slice(0,8);
 const account={username,email:username+'@example.invalid',password:crypto.randomUUID()};
 const forgeRolls=[];
 let dropReply=false,failReadAfterAction=null,dropNextRead=false,failedReadbacks=0;const errors=[],traffic=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const db=await mf.getD1Database('DB');
  for(const name of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
   const sql=readFileSync(new URL(name,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(value=>value.trim()).filter(Boolean).map(value=>db.prepare(value)));
  }
  const signup=await mf.dispatchFetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(account)});
  expect(signup.status).toBe(201);
  const {token}=await signup.json(), headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
  const s=createGame(41);
  if(width===1440){
    const [c]=s.characters;
    expect(command(s,{type:'deploy',mapId:'meadow',ids:[c.id]})).toBeNull();
    c.autoBattle.enabled=false;
    c.attackTimer=60;
  }
  const original={normal:[{id:'force',value:3},{id:'focus',value:3},{id:'reserve',value:4}],special:{id:'razor_focus',rank:4}};
  Object.assign(s.inventory.gearItems.find(v=>v.itemId==='knife'),{uid:'forge_fixture',enchant:{version:1,sequence:1,misses:0,applied:original,pending:null}});
  if(width===390){
    const fixture=addGearToBag(s,'knife');
    const normal=[{id:'force',value:3},{id:'focus',value:3},{id:'reserve',value:4}];
    Object.assign(fixture,{uid:'forge_preserve',refine:7,cards:['drops'],enchant:{version:1,sequence:2,misses:1,
      applied:{normal,special:{id:'razor_focus',rank:4}},pending:{sequence:2,guaranteed:false,result:{normal,special:null}}}});
  }

  s.inventory.materials['Enchanting Dust']=24;
  Object.assign(s.milestones,{enemiesDefeated:1,miniBossKills:1,miniBossMaps:{meadow:1},fieldEnchantKills:{normal:0,elite:0,miniboss:1}});
  const now=Date.now();
  await db.prepare('INSERT INTO saves VALUES(1,1,?,?,10)').bind('rt-card-v7:'+encodeSave(s,now),now).run();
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
   if(q.method()==='POST'&&url.pathname.endsWith(slot)&&q.postDataJSON()?.action==='roll')forgeRolls.push(q.postDataJSON());
   traffic.push([url.pathname,url.search,q.method(),res.status,url.pathname.endsWith('/auth/me')?raw:undefined]);
   if(failReadAfterAction&&url.pathname.endsWith(slot)&&q.method()==='POST'&&q.postDataJSON()?.action===failReadAfterAction){
    failReadAfterAction=null;dropNextRead=true;
   }else if(dropNextRead&&url.pathname.endsWith(slot)&&q.method()==='GET'){
    dropNextRead=false;failedReadbacks++;await r.abort();return;
   }
   if(dropReply&&url.pathname.endsWith(slot)&&q.method()==='POST'){dropReply=false;await r.abort();return;}
   if(width===1440&&url.pathname.endsWith(slot)&&q.method()==='POST'&&q.postDataJSON()?.action==='settle'){
    await new Promise(resolve=>setTimeout(resolve,500));
   }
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
   const forge=async()=>{
     const nav=page.locator('#field-hud-nav');
     const camp=nav.getByRole('button',{name:'Camp',exact:true});
     if(await camp.isVisible())await camp.click();
     else{
       await nav.getByRole('button',{name:'More',exact:true}).click();
       await page.getByRole('navigation',{name:'More destinations'}).getByRole('button',{name:'Camp',exact:true}).click();
     }
     await page.locator('.hud-local-tabs [data-hub-tab="enchant"]').click();
     await page.locator('[data-forge-pick="forge_fixture"]').click();
     return page.locator('[data-forge-enchant-preview]');
  };
  let panel=await forge();
  await expect(panel.getByText('24 Dust owned',{exact:false})).toBeVisible();
  await panel.getByText('Possible enchants & guarantee').click();
  await expect(panel.getByText('on this item. Type and rank are random.',{exact:false})).toBeVisible();
  const collect=page.getByRole('button',{name:'Collect field Dust'});
  const rollName='Roll enchant';
  const reloadForge=async()=>{
    await expect(page.getByText('Reload to check the cloud before trying again.',{exact:false})).toBeVisible();
    await page.reload();
    if(await form.isVisible())await signIn();
    else await expect(page.locator('#roster [data-character="c1"]')).toBeVisible();
    return forge();
  };
  if(width===390)dropReply=true;
  await collect.click();
  if(width===390)panel=await reloadForge();
  await expect(collect).toBeDisabled();
  await expect(panel.getByText('28 Dust owned',{exact:false})).toBeVisible();
  if(width===1440){
    await expect(panel.getByRole('button',{name:rollName})).toBeDisabled();
    await page.locator('[data-bag-char="c2"]').click();
    await page.locator('[data-forge-pick="forge_fixture"]').click();
  }
  await expect(panel.locator('select')).toHaveCount(0);
  await expect(panel.locator('.enchant-stats')).toContainText('STR · AGI · VIT · INT · DEX · LUK');
  await expect(panel.locator('.enchant-stats')).toContainText('+2 to +4');
  if(width===390)dropReply=true;
  else failReadAfterAction='roll';
  await panel.getByRole('button',{name:rollName}).click();
  if(width===390)panel=await reloadForge();
  await expect(panel.getByRole('heading',{name:'New roll'})).toBeVisible();
  await expect(panel).toHaveAttribute('data-pending-roll','true');
  await page.screenshot({path:`artifacts/forge-stats-${width}.png`});
  if(width===1440)expect(failedReadbacks).toBe(1);
  if(width===390)await panel.getByRole('button',{name:'Keep current roll'}).click();
  else{
   failReadAfterAction='settle';
   await page.evaluate(()=>{
    const apply=document.querySelector('[data-forge-enchant-action="accept"]');
    const keep=document.querySelector('[data-forge-enchant-action="keep"]');
    for(let n=0;n<15;n++){apply.click();keep.click();}
   });
   await expect(panel.getByRole('button',{name:'Applying…'})).toBeDisabled();
   await expect(panel.getByRole('button',{name:'Keep current roll'})).toBeDisabled();
   await expect(page.locator('#modal-error')).not.toContainText('Confirm your cloud save');
  }
  await expect(panel.getByRole('button',{name:rollName})).toBeVisible();
  await expect(panel.getByText('3 Dust owned',{exact:false})).toBeVisible();
  if(width===390){
    await page.locator("#forge-picker-query").fill("+7");
    await page.locator('[data-forge-pick="forge_preserve"]').click();
    await expect(panel.getByText('Apply it to remove the current fourth line',{exact:false})).toBeVisible();
    await expect(panel.getByText('Refine, card sockets and set effects stay unchanged.',{exact:false})).toBeVisible();
    await panel.getByRole('button',{name:'Keep current roll'}).click();
    await expect(panel).toHaveAttribute('data-pending-roll','false');
    await expect(panel.getByText('Razor Focus · Rank 4',{exact:false})).toBeVisible();
  }
  const saved=await mf.dispatchFetch(base+slot+'?cardSaveProtocol=2&potionCarryProtocol=1&skillRankSaveProtocol=1&travelPackProtocol=1&gearEnchantProtocol=1&mixedEnchantReader=1&checkpoint=1',{headers});
  expect(saved.status,await saved.clone().text()).toBe(200);
  const {envelope}=await saved.json();
  const item=envelope.state.inventory.gearItems.find(v=>v.uid==='forge_fixture');
  expect(item.enchant.sequence).toBe(2);
  expect(forgeRolls).toHaveLength(1);
  expect(forgeRolls[0].mixedEnchantRoll).toBe(true);
  if(width===1440){
    const options=new Map(normalEnchantOptions(GEAR_ITEMS.knife).map(x=>[x.id,x.range]));
    expect(item.enchant.applied.normal.every(x=>options.has(x.id)&&x.value>=options.get(x.id)[0]&&x.value<=options.get(x.id)[1])).toBe(true);
    expect(item.enchant.applied).not.toEqual(original);
  }else expect(item.enchant.applied).toEqual(original);
  expect(item.enchant.pending).toBeNull();
  expect(item.enchant.applied?.normal?.length??0).toBe(3);
  expect(envelope.state.inventory.materials['Enchanting Dust']).toBe(3);
  if(width===390){
    const retained=envelope.state.inventory.gearItems.find(v=>v.uid==='forge_preserve');
    expect([retained.refine,retained.cards,retained.enchant.applied.special,retained.enchant.pending])
      .toEqual([7,['drops'],{id:'razor_focus',rank:4},null]);
  }
  await page.screenshot({path:`artifacts/forge-stats-${width}.png`});
  if(width===1440)expect(failedReadbacks).toBe(2);
  expect(traffic.filter(v=>v[0].includes('/save-protocol/v4/')&&v[2]==='POST')).toHaveLength(width===390?4:3);
  expect(errors).toEqual([]);
 }catch(e){console.log(JSON.stringify(traffic));throw e;}finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
