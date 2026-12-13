import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {cloudGetSave,cloudMe,cloudPutSave} from '../src/auth.js';
import {createGame, command, stats} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

test('an ordinary ungated account can Store, sign in again, and Rejoin through Workerd',async()=>{
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={SAVE_CONFLICT_GUARD:'1'};
 const mf=new Miniflare(opts);
 try{
  const db=await mf.getD1Database('DB');
  for(const file of ['schema.sql','registration.sql']){
   const sql=readFileSync(new URL(file,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  }
  const api='https://tavern-fixture.invalid', fetch=(...args)=>mf.dispatchFetch(...args);
  const credentials={username:'TavernOrdinary',password:'temporary fixture only',email:'tavern@example.invalid'};
  const enter=path=>fetch(api+'/auth/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(credentials)});
  const registered=await enter('register');assert.equal(registered.status,201,await registered.clone().text());
  let {token}=await registered.json();
  const meta=await cloudMe(api,token,fetch);
  assert.equal(meta.tavernProtocol,1);assert.equal(meta.gearEnchantProtocol,undefined);
  const get=()=>cloudGetSave(api,token,1,fetch,{checkpoint:true});
  const write=(state,checkpoint)=>cloudPutSave(api,token,1,JSON.parse(encodeSave(state)),fetch,{expectedCheckpoint:checkpoint});
  const state=createGame(826); const c=state.characters[0];
  Object.assign(c,{level:150,job:'thief',jobLevel:30,jobExp:19518,name:'Tavern QA'});
  state.characters[0].gear.weapon={uid:'tavern-sword',itemId:'knife',refine:5,saleLocked:true,affixes:[],cards:[]};
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  const seeded=await write(state,null);
  assert.equal(command(state,{type:'tavern-store',id:'c1'}),null);
  const storing=await write(state,seeded.checkpoint);
  const peek=await get();
  assert.equal(peek.checkpoint,storing.checkpoint);
  assert.equal(peek.envelope.state.tavern.guests[0].gear.weapon.uid,'tavern-sword');
  const row=async()=>await db.prepare('SELECT envelope FROM saves WHERE user_id=1 AND slot=1').first();
  assert.match((await row()).envelope,/^rt-card-vT:\{/);
  const old=await fetch(api+'/saves/1?checkpoint=1',{headers:{Authorization:'Bearer '+token}});
  assert.equal(old.status,428);
  const fresh=await enter('login');
  assert.equal(fresh.status,200,await fresh.clone().text());
  token=(await fresh.json()).token;
  assert.equal((await cloudMe(api,token,fetch)).gearEnchantProtocol,undefined);
  const fromCloud=await get(),restored=decodeSave(JSON.stringify(fromCloud.envelope)).state;
  assert.equal(command(restored,{type:'tavern-recall',id:'c1'}),null);
  await write(restored,fromCloud.checkpoint);
  const after=await get(),returned=after.envelope.state.characters.find(c=>c.id==='c1');
  assert.equal(returned.level,150);assert.ok(Math.abs(decodeSave(JSON.stringify(after.envelope)).state.characters.find(c=>c.id==='c1').jobExp-c.jobExp)<1e-6);assert.equal(returned.gear.weapon.refine,5);assert.equal(returned.gear.weapon.saleLocked,true);
  assert.equal(after.envelope.state.tavern.guests.length,0);
  assert.match((await row()).envelope,/^rt-card-vT:\{/);
 }finally{
  await mf.dispose();rmSync(stage,{recursive:true,force:true});
 }
});
