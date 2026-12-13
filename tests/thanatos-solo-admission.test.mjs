import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {soloTestPartySave} from './fixtures/mvp-native-replay.mjs';
import {soloRoster} from '../cloudflare/solo-mvp/roster.js';
import {encodeSave} from '../src/persistence.js';
import {command} from '../src/sim.js';
const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');

test('Worker rejects an unwinnable Thanatos roster without reserving or replacing an attempt',async()=>{
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={SOLO_MVP_ENABLED:'1',SOLO_MVP_CLIENT:'1',MVP_CARD_CATALOG_V2:'1',
  SOLO_MVP_REWARD_KEY:'local test reward key - no production credentials'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const mf=new Miniflare(opts);
 try {
  const db=await mf.getD1Database('DB');
  for(const file of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
   const sql=readFileSync(new URL(file,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  }
  let token;
  const request=async(path,method,body,status)=>{
   const r=await mf.dispatchFetch('https://local-test.invalid'+path,{method,headers:{
    'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    ...(body?{body:JSON.stringify(body)}:{})});
   const result=await r.json();
   assert.equal(r.status,status,JSON.stringify(result));
   return result;
  };
  const ready=(n,change=c=>Object.assign(c,{mapId:null,status:'camp',order:'farm'}))=>{
   const state=soloTestPartySave('thanatos',41);
   state.characters.slice(n).forEach(c=>change(c,state));
   return JSON.parse(encodeSave(state));
  };
  const rows=()=>db.prepare('SELECT id, generation, result FROM solo_mvp_attempts WHERE kind=? ORDER BY generation').bind('thanatos').all();
  const save=(envelope,expectedCheckpoint)=>request('/save-protocol/v2/slots/1','PUT',{cardSaveProtocol:2,expectedCheckpoint,envelope},200);
  const start=(saveRevision,status,extra={restart:true})=>request('/solo-mvp/v1/thanatos/start','POST',{saveRevision,leader:'c1',...extra},status);
  ({token}=await request('/auth/register','POST',{username:'SealTest',password:'disposable test only',email:'seals@example.invalid'},201));
  let checkpoint=null;
  for(const n of [1,2,3]){
   ({checkpoint}=await save(ready(n),checkpoint));
   assert.match((await start(checkpoint,409)).error,new RegExp(n+' ready'));
   assert.deepEqual((await rows()).results,[]);
  }
  for(const change of [c=>Object.assign(c,{hp:0,status:'down'}),c=>{c.partyId=null;},(c,state)=>assert.equal(command(state,{type:'retreat',ids:[c.id],individual:true}),null)]){
   ({checkpoint}=await save(ready(3,change),checkpoint));
   assert.match((await start(checkpoint,409)).error,/3 ready/);
   assert.deepEqual((await rows()).results,[]);
  }
  // A legal older/imported checkpoint can have a retreat order without a
  // retreat cast or status. Neither member nor leader may pass admission.
  const imported=ready(4);
  imported.state.characters[3].order='retreat';
  ({checkpoint}=await save(imported,checkpoint));
  assert.match((await start(checkpoint,409)).error,/3 ready/);
  assert.deepEqual((await rows()).results,[]);
  const leavingLeader=ready(5);
  leavingLeader.state.characters[0].order='retreat';
  ({checkpoint}=await save(leavingLeader,checkpoint));
  assert.match((await start(checkpoint,409)).error,/roster not on this map/i);
  assert.deepEqual((await rows()).results,[]);
  const down=ready(3,c=>Object.assign(c,{hp:0,status:'down'}));
  ({checkpoint}=await save(down,checkpoint));
  const owner=(await db.prepare('SELECT id FROM users').first()).id;
  const pinned=soloRoster(down,'thanatos','c1');
  const legacy='legacy-insufficient';
  await db.prepare('INSERT INTO solo_mvp_attempts(owner,kind,generation,id,seed,roster) VALUES(?,?,?,?,?,?)')
   .bind(owner,'thanatos',1,legacy,41,JSON.stringify(pinned)).run();
  await start(checkpoint,409,{});
  await start(checkpoint,409);
  assert.deepEqual((await rows()).results,[{id:legacy,generation:1,result:null}]);
  // Reviving the same exact loadout should not reproduce its dead legacy pin.
  ({checkpoint}=await save(ready(5),checkpoint));
  const second=await start(checkpoint,200);
  assert.notEqual(second.id,legacy);
  assert.equal(second.frame.party.length,5);
  assert.equal(JSON.parse((await rows()).results[0].result).forfeited,true);
  ({checkpoint}=await save(ready(4),checkpoint));
  const third=await start(checkpoint,200);
  assert.equal(third.frame.party.length,4);
  assert.notEqual(third.id,second.id);
  ({checkpoint}=await save(ready(3),checkpoint));
  await start(checkpoint,409);
  const final=(await rows()).results;
  assert.equal(final.length,3);
  assert.equal(final[2].result,null,'a valid pending attempt must survive the failed replacement');
 }finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
