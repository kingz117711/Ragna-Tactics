import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {POTION_IDS,setCarriedSupply} from '../src/travel-supplies.js';

test('isolated Worker: expanded stacks require the negotiated reader and reject stale writes',async()=>{
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const mf=new Miniflare(opts);
 try{
  const db=await mf.getD1Database('DB');
  for(const file of ['schema.sql','registration.sql']){
   const sql=readFileSync(new URL(file,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  }
  let token;
  async function req(path,method='GET',body){
   const r=await mf.dispatchFetch('https://test.invalid'+path,{method,
     headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
     ...(body===undefined?{}:{body:JSON.stringify(body)})});
   return {code:r.status,data:await r.json()};
  }
  const signup=await req('/auth/register','POST',{username:'CarryTest',password:'disposable carry fixture',email:'carry@example.invalid'});
  assert.equal(signup.code,201,JSON.stringify(signup.data));token=signup.data.token;
  const me=await req('/auth/me?cardSaveProtocol=1&potionCarryProtocol=1');
  assert.equal(me.data.potionCarryProtocol,1);
  const s=createGame(410),snapshot=()=>JSON.parse(encodeSave(s)),base=snapshot();
  for(const c of s.characters)for(const id of POTION_IDS)setCarriedSupply(c,id,100);
  const expanded=snapshot(),path='/save-protocol/v2/slots/1',ack={cardSaveProtocol:2,potionCarryProtocol:1};
  assert.equal((await req('/saves/1','PUT',{envelope:expanded})).code,428);
  assert.equal((await req(path,'PUT',{cardSaveProtocol:2,expectedCheckpoint:null,envelope:expanded})).code,428);
  const write=await req(path,'PUT',{...ack,expectedCheckpoint:null,envelope:expanded});
  assert.equal(write.code,200,JSON.stringify(write.data));
  const expectedCheckpoint=write.data.checkpoint;
  assert.equal((await req(path+'?cardSaveProtocol=2&checkpoint=1')).code,428);
  assert.equal((await req(path,'PUT',{cardSaveProtocol:2,expectedCheckpoint,envelope:base})).code,428);
  assert.equal((await req(path,'DELETE',{cardSaveProtocol:2,expectedCheckpoint})).code,428);
  const read=await req(path+'?cardSaveProtocol=2&potionCarryProtocol=1&checkpoint=1');
  assert.equal(read.code,200,JSON.stringify(read.data));
  const restored=decodeSave(JSON.stringify(read.data.envelope)).state;
  for(const c of restored.characters)
   assert.equal(c.potions+Object.values(c.supplies).reduce((a,b)=>a+b,0),600);
  const shrink=await req(path,'PUT',{...ack,expectedCheckpoint,envelope:base});
  assert.equal(shrink.code,200,JSON.stringify(shrink.data));
  assert.equal((await req(path+'?cardSaveProtocol=2')).code,428,'do not downgrade a protected row');
  await mf.setOptions({...opts,bindings:{...opts.bindings,SOLO_MVP_CLIENT:'0',POTION_CARRY_V1:'0'}});
  const paused=await req('/auth/me?cardSaveProtocol=1&potionCarryProtocol=1');
  assert.equal(paused.data.potionCarryProtocol,1,'existing protected saves keep their reader when paused');
  const reopen=await req(path+'?cardSaveProtocol=2&potionCarryProtocol=1&checkpoint=1');
  assert.equal(reopen.code,200);
  assert.equal((await req(path,'PUT',{...ack,expectedCheckpoint:reopen.data.checkpoint,envelope:expanded})).code,200);
  const second=await req('/auth/register','POST',{username:'Unupgraded',password:'disposable carry fixture',email:'second@example.invalid'});
  assert.equal(second.code,201);token=second.data.token;
  assert.equal((await req('/auth/me?cardSaveProtocol=1&potionCarryProtocol=1')).data.potionCarryProtocol,undefined);
  assert.equal((await req(path,'PUT',{...ack,expectedCheckpoint:null,envelope:expanded})).code,428,'paused release cannot upgrade a new save');
 }finally{await mf.dispose();rmSync(stage,{force:true,recursive:true});}
});
