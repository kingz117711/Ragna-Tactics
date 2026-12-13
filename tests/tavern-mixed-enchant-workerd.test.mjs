import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {createGame,command,stats} from '../src/sim.js';
import {GEAR_ITEMS} from '../src/data.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {rollEnchantProposal,needsMixedEnchantReader} from '../src/gear-enchant-rules.js';

test('A resting guest’s only mixed roll survives old readers, pause and Rejoin in Workerd',async()=>{
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',
  GEAR_ENCHANT_PILOT:'1',GEAR_ENCHANT_PILOT_USER_ID:'1',GEAR_ENCHANT_DUST_COST:'3',GEAR_ENCHANT_MIXED_V1:'0'};
 const mf=new Miniflare(opts);
 try{
  const db=await mf.getD1Database('DB');
  for(const name of ['schema.sql','registration.sql']){
   const sql=readFileSync(new URL(name,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(x=>x.trim()).filter(Boolean).map(x=>db.prepare(x)));
  }
  let token;
  const request=(method,path,body,options={})=>{
   const url=new URL(path,'https://mixed-test.invalid');
   url.searchParams.set('tavernProtocol','1');
   url.searchParams.set('armoryReader','1');
   url.searchParams.set('jobCatchUpReader','1');
   url.searchParams.set('skillRefundReader','1');
   if(options.mixed!==false)url.searchParams.set('mixedEnchantReader','1');
   return mf.dispatchFetch(url.toString(),{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
  };
  const register=await request('POST','/auth/register',{username:'RestingForge',password:'disposable isolated runtime',email:'fixture@example.invalid'});
  assert.equal(register.status,201,await register.clone().text());
  ({token}=await register.json());
  const state=createGame(259);
  state.milestones.forestKills=35;
  assert.equal(command(state,{type:'recruit',name:'Kronos holder'}),null);
  const hero=state.characters.at(-1);
  Object.assign(hero,{job:'highWizard',level:100,jobLevel:20});
  Object.assign(hero,{hp:stats(hero).hp,sp:stats(hero).sp});
  const itemId='kronos_2004', uid='rested-kronos';
  const applied=rollEnchantProposal(GEAR_ITEMS[itemId],{normalIds:['int','focus','guard'],normalDraws:[.5,.75,.9],specialChance:0,gateDraw:.5,pickDraw:.5,rankDraw:.5,mixedPool:true});
  assert.ok(applied,'authoritative mixed pool must generate a legal roll');
  const enchant={version:1,sequence:1,misses:1,applied,pending:null};
  // This is a reader/rollback fixture, not a roll issuance: seed one previously
  // paid, legal worn item on a character who is now resting.
  hero.gear.weapon={uid,itemId,refine:20,affixes:[],cards:[],enchant};
  assert.equal(command(state,{type:'tavern-store',id:hero.id}),null);
  const starting=JSON.parse(encodeSave(state,100));
  const canonical=decodeSave(JSON.stringify(starting),100).state;
  assert.ok(needsMixedEnchantReader(starting.state,GEAR_ITEMS));
  assert.equal(starting.state.inventory.gearItems.some(x=>x.uid===uid),false);
  assert.equal(starting.state.characters.some(x=>x.gear?.weapon?.uid===uid),false);
  assert.deepEqual(canonical.tavern.guests[0].gear.weapon.enchant.applied,applied);
  await db.prepare('INSERT INTO saves VALUES(1,1,?,100,10)').bind('rt-card-vT:rt-card-v7:'+JSON.stringify(starting)).run();
  const readRow=()=>db.prepare('SELECT envelope,updated_at FROM saves WHERE user_id=1 AND slot=1').first();
  const before=await readRow();
  const protocol={cardSaveProtocol:2,potionCarryProtocol:1,travelPackProtocol:1,skillRankSaveProtocol:1,gearEnchantProtocol:1};
  const slot='/save-protocol/v4/slots/1', query=slot+'?'+new URLSearchParams({...protocol,checkpoint:1});
  const old=await request('GET',query,undefined,{mixed:false});
  assert.equal(old.status,428,await old.clone().text());
  assert.match((await old.json()).error,/new Forge rolls/);
  const scrubbed=structuredClone(starting);
  delete scrubbed.state.tavern.guests[0].gear.weapon.enchant;
  const badWrite=await request('PUT',slot,{...protocol,expectedCheckpoint:10,envelope:scrubbed},{mixed:false});
  assert.equal(badWrite.status,428,await badWrite.clone().text());
  assert.match((await badWrite.json()).error,/new Forge rolls/);
  const legacyDelete=await request('DELETE',slot,{...protocol,expectedCheckpoint:10},{mixed:false});
  assert.equal(legacyDelete.status,428,await legacyDelete.clone().text());
  assert.match((await legacyDelete.json()).error,/new Forge rolls/);
  assert.deepEqual(await readRow(),before);
  const checked=await request('GET',query);
  assert.equal(checked.status,200,await checked.clone().text());
  const decoded=decodeSave(JSON.stringify((await checked.json()).envelope),100).state;
  assert.equal(command(decoded,{type:'tavern-recall',id:hero.id}),null);
  const rejoin=await request('PUT',slot,{...protocol,expectedCheckpoint:10,envelope:JSON.parse(encodeSave(decoded,101))});
  assert.equal(rejoin.status,200,await rejoin.clone().text());
  const after=await request('GET',query);
  assert.equal(after.status,200,await after.clone().text());
  const readback=await after.json();
  assert.equal(readback.checkpoint,(await rejoin.json()).checkpoint);
  const saved=decodeSave(JSON.stringify(readback.envelope),101).state;
  let w=saved.characters.find(c=>c.id===hero.id).gear.weapon;
  assert.equal(w.uid,uid);assert.equal(w.refine,20);assert.deepEqual(w.enchant.applied,applied);
  assert.equal(saved.tavern.guests.length,0);
  assert.match((await readRow()).envelope,/^rt-card-vT:rt-card-v7:/);
 }finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
