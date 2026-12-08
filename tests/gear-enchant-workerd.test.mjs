import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,rmSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {cloudGearEnchant,cloudGetSave,cloudMe,cloudPutSave} from '../src/auth.js';
import {createGame} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {ENCHANT_MATERIAL as DUST} from '../src/gear-enchant-rules.js';

test('isolated Cloudflare runtime: paid preview is durable and pause retains the reader',async()=>{
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',
  GEAR_ENCHANT_PILOT:'1',GEAR_ENCHANT_PILOT_USER_ID:'1',GEAR_ENCHANT_DUST_COST:'3',GEAR_ENCHANT_FIELD_DUST:'1',SAVE_COMPRESSION:'gzip-v1',SAVE_COMPRESSION_PILOT_USER_ID:'1'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const mf=new Miniflare(opts);
 try{
  const db=await mf.getD1Database('DB');
  for(const file of ['schema.sql','registration.sql']){
   const sql=readFileSync(new URL(file,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  }
  const api='https://test.invalid',fetch=(...args)=>mf.dispatchFetch(...args);
  const registered=await fetch(api+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({username:'ForgeTest',password:'disposable forge fixture',email:'forge@example.invalid'})});
  assert.equal(registered.status,201);
  const {token}=await registered.json();
  const protocol={cardSaveProtocol:2,potionCarryProtocol:1,skillRankSaveProtocol:1,travelPackProtocol:1,gearEnchantProtocol:1};
  assert.equal((await cloudMe(api,token,fetch,protocol)).gearEnchantProtocol,1);
  const state=createGame(7),uid='forge_fixture',itemId='jormungand_2020';
  state.inventory.gearItems.push({uid,itemId,affixes:[],refine:0});
  state.inventory.gear[itemId]=1;
  await db.prepare('INSERT INTO saves VALUES(1,1,?,1,10)').bind('rt-card-v6:'+encodeSave(state,1)).run();
  state.time+=300;
  Object.assign(state.milestones,{enemiesDefeated:1,miniBossKills:1,miniBossMaps:{meadow:1},fieldEnchantKills:{normal:0,elite:0,miniboss:1}});
  const staged=JSON.parse(encodeSave(state));
  const earned=await cloudPutSave(api,token,1,staged,fetch,{...protocol,expectedCheckpoint:10,codec:'gzip-v1'});
  assert.ok(earned.checkpoint>10);
  const claim={action:'claim-field',expectedCheckpoint:earned.checkpoint};
  const claimRuns=await Promise.allSettled([cloudGearEnchant(api,token,1,claim,fetch),cloudGearEnchant(api,token,1,claim,fetch)]);
  assert.equal(claimRuns.filter(v=>v.status==='fulfilled').length,1);
  assert.equal(claimRuns.find(v=>v.status==='fulfilled').value.dust,4);
  assert.equal(claimRuns.find(v=>v.status==='rejected').reason.status,409);
  const collected=await cloudGetSave(api,token,1,fetch,{...protocol,checkpoint:true});
  assert.equal(collected.envelope.state.inventory.materials[DUST],4);
  const storedRow=()=>db.prepare('SELECT envelope FROM saves WHERE user_id=1 AND slot=1').first();
  assert.match((await storedRow()).envelope,/^rt-card-v7:rt-gzip-v1:/);
  assert.equal(collected.envelope.state.inventory.fieldEnchantClaimed.miniboss,1);
  await assert.rejects(cloudGearEnchant(api,token,1,{...claim,expectedCheckpoint:collected.checkpoint},fetch),{status:422});
  const request={action:'roll',uid,itemId,expectedSequence:0,expectedCheckpoint:collected.checkpoint};
  const results=await Promise.allSettled([cloudGearEnchant(api,token,1,request,fetch),cloudGearEnchant(api,token,1,request,fetch)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.find(r=>r.status==='rejected').reason.status,409);
  const stored=await cloudGetSave(api,token,1,fetch,{...protocol,checkpoint:true});
  const restored=decodeSave(JSON.stringify(stored.envelope)).state;
  assert.equal(restored.inventory.materials[DUST],1);
  assert.match((await storedRow()).envelope,/^rt-card-v7:rt-gzip-v1:/);
  assert.equal(restored.inventory.gearItems.find(g=>g.uid===uid).enchant.pending.sequence,1);
  await mf.setOptions({...opts,bindings:{...opts.bindings,GEAR_ENCHANT_PILOT:'0',SOLO_MVP_CLIENT:'0',SKILL_RANK_SAVE_V1:'0',POTION_CARRY_V1:'0'}});
  const paused=await cloudMe(api,token,fetch,protocol);
  assert.equal(paused.gearEnchantProtocol,1);
  assert.equal(paused.gearEnchantCost,null);
  assert.deepEqual(await cloudGetSave(api,token,1,fetch,{...protocol,checkpoint:true}),stored);
  await assert.rejects(cloudGearEnchant(api,token,1,request,fetch),{status:404});
  const settled=await cloudGearEnchant(api,token,1,{action:'settle',uid,itemId,expectedSequence:1,expectedCheckpoint:stored.checkpoint,accept:true},fetch);
  assert.equal(settled.envelope.state.inventory.materials[DUST],1);
  assert.equal(settled.envelope.state.inventory.gearItems.find(g=>g.uid===uid).enchant.applied.normal.length,3);
  assert.equal(settled.envelope.state.inventory.gearItems.find(g=>g.uid===uid).enchant.pending,null);
 }finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});

test('reader-first overlap: old saves remain writable and upgraded gear survives pause',async()=>{
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',
  GEAR_ENCHANT_PILOT:'0',GEAR_ENCHANT_FIELD_DUST:'0',GEAR_ENCHANT_PLAIN_DROPS:'0',GEAR_ENCHANT_MVP_DUST:'0'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const olderRoot=process.env.RT_SOLO_CLIENT_ROOT;
 const previous=olderRoot?stageSoloWorker(pathToFileURL(resolve(olderRoot)+'/')):null;
 let mf=new Miniflare(opts);
 try{
  const db=await mf.getD1Database('DB');
  for(const file of ['schema.sql','registration.sql']){
   const sql=readFileSync(new URL(file,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  }
  const api='https://test.invalid',fetch=(...args)=>mf.dispatchFetch(...args);
  const response=await fetch(api+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({username:'OverlapTest',password:'disposable overlap fixture',email:'overlap@example.invalid'})});
  assert.equal(response.status,201);
  const {token}=await response.json();
  const legacy={cardSaveProtocol:2,potionCarryProtocol:1,travelPackProtocol:1,skillRankSaveProtocol:1};
  const current={...legacy,gearEnchantProtocol:1};
  const state=createGame(9);
  await db.prepare('INSERT INTO saves VALUES(1,1,?,1,10)').bind('rt-card-v6:'+encodeSave(state,1)).run();
  const stored=async()=>(await mf.getD1Database('DB')).prepare('SELECT envelope, updated_at FROM saves WHERE user_id=1 AND slot=1').first();
  const start=await stored();
  assert.equal((await cloudMe(api,token,fetch,current)).gearEnchantProtocol,undefined);
  const old=await cloudGetSave(api,token,1,fetch,{...legacy,checkpoint:true});
  assert.equal(old.checkpoint,10);
  assert.deepEqual(await stored(),start);
  old.envelope.state.inventory.zeny+=500;
  const saved=await cloudPutSave(api,token,1,old.envelope,fetch,{...legacy,expectedCheckpoint:old.checkpoint});
  const next=await cloudGetSave(api,token,1,fetch,{...legacy,checkpoint:true});
  assert.equal(next.checkpoint,saved.checkpoint);
  assert.equal(next.envelope.state.inventory.zeny,state.inventory.zeny+500);
  assert.match((await stored()).envelope,/^rt-card-v6:/);
  const staff='jormungand_2020',ring='progression_90_ironward_ring';
  const advanced=structuredClone(next.envelope);
  advanced.state.inventory.gearItems.push(
    {uid:'gear-v7-staff',itemId:staff,refine:0,affixes:[],cards:['drops']},
    {uid:'gear-v7-ring',itemId:ring,refine:0,affixes:[],cards:[]});
  Object.assign(advanced.state.inventory.gear,{[staff]:1,[ring]:1});
  advanced.state.collection.items[ring]=true;
  await assert.rejects(cloudPutSave(api,token,1,advanced,fetch,{...current,expectedCheckpoint:next.checkpoint}),{status:428});
  const off=opts.bindings;
  await mf.setOptions({...opts,bindings:{...off,GEAR_CATALOG_V7:'1',GEAR_ENCHANT_PILOT_USER_ID:'1'}});
  assert.equal((await cloudMe(api,token,fetch,current)).forgeGearCatalog,true);
  const upgrade=await cloudPutSave(api,token,1,advanced,fetch,{...current,expectedCheckpoint:next.checkpoint});
  assert.match((await stored()).envelope,/^rt-card-v7:/);
  await mf.setOptions({...opts,bindings:off});
  const confirmed=await cloudGetSave(api,token,1,fetch,{...current,checkpoint:true});
  const beforeReject=await stored();
  await assert.rejects(cloudPutSave(api,token,1,next.envelope,fetch,{...legacy,expectedCheckpoint:upgrade.checkpoint}),{status:428});
  assert.deepEqual(await stored(),beforeReject);
  const loaded=decodeSave(JSON.stringify(confirmed.envelope)).state;
  assert.equal(loaded.inventory.gearItems.find(x=>x.uid==='gear-v7-ring').itemId,ring);
  assert.deepEqual(loaded.inventory.gearItems.find(x=>x.uid==='gear-v7-staff').cards,['drops']);
  if(previous){
   await mf.dispose();
   mf=new Miniflare({...previous.opts,d1Persist:opts.d1Persist,bindings:off,durableObjects:opts.durableObjects});
   await assert.rejects(cloudGetSave(api,token,1,fetch,{...legacy,checkpoint:true}),{status:428});
   await assert.rejects(cloudPutSave(api,token,1,next.envelope,fetch,{...legacy,expectedCheckpoint:upgrade.checkpoint}),{status:428});
   assert.deepEqual(await stored(),beforeReject);
  }
 }finally{
  await mf.dispose();
  rmSync(stage,{recursive:true,force:true});
  if(previous)rmSync(previous.stage,{recursive:true,force:true});
 }
});
