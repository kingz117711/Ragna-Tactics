import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,rmSync} from 'node:fs';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {command,createGame} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

test('Workerd and D1: same authenticated Tavern Store, save again and reload on plain/rank/Forge/field routes',async()=>{
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SAVE_CONFLICT_GUARD:'1'};
 const mf=new Miniflare(opts);
 try {
  const db=await mf.getD1Database('DB');
  for(const name of ['schema.sql','registration.sql']){
   const sql=readFileSync(new URL(name,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  }
  let token;
  const req=(path,method,body,modern=true)=>{
   const url=new URL(path,'https://tavern.test');
   if(modern)url.searchParams.set('tavernProtocol','1');
   return mf.dispatchFetch(url.toString(),{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  };
  const register=await req('/auth/register','POST',{username:'TavernD1',password:'isolated only fixture',email:'tavern@example.invalid'});
  assert.equal(register.status,201,await register.clone().text());
  ({token}=await register.json());
  const rank={cardSaveProtocol:2,potionCarryProtocol:1,travelPackProtocol:1,skillRankSaveProtocol:1};
  const forge={...rank,gearEnchantProtocol:1};
  for(const [inner,path,wire] of [
   ['','/saves/1',{}],
   ['rt-card-v6:','/save-protocol/v3/slots/1',rank],
   ['rt-card-v7:','/save-protocol/v4/slots/1',forge],
   ['rt-card-v8:','/save-protocol/v5/slots/1',{...forge,fieldCardSaveProtocol:1}],
  ]){
   const state=createGame(12);
   const initial=JSON.parse(encodeSave(state,100));
   const query=path+'?'+new URLSearchParams({...wire,checkpoint:1});
   await db.prepare('INSERT OR REPLACE INTO saves VALUES(1,1,?,100,10)').bind(inner+JSON.stringify(initial)).run();
   assert.equal((await req(query,'GET')).status,200);
   assert.equal(command(state,{type:'tavern-store',id:'c1'}),null);
   const saved=JSON.parse(encodeSave(state,101));
   const put=await req(path,'PUT',{...wire,expectedCheckpoint:10,envelope:saved});
   assert.equal(put.status,200,await put.clone().text());
   let {checkpoint}=await put.json();
   assert.equal((await req(query,'GET',undefined,false)).status,428);
   assert.equal((await req(path,'PUT',{...wire,expectedCheckpoint:checkpoint,envelope:initial},false)).status,428);
   const read=await req(query,'GET');
   assert.equal(read.status,200,await read.clone().text());
   const loaded=decodeSave(JSON.stringify((await read.json()).envelope),101).state;
   assert.equal(loaded.tavern.guests[0].id,'c1');
   loaded.inventory.zeny++;
   const second=await req(path,'PUT',{...wire,expectedCheckpoint:checkpoint,envelope:JSON.parse(encodeSave(loaded,102))});
   assert.equal(second.status,200,await second.clone().text());
   ({checkpoint}=await second.json());
   const final=await req(query,'GET');
   assert.equal(final.status,200,await final.clone().text());
   const value=await final.json();
   assert.equal(value.checkpoint,checkpoint);
   assert.equal(value.envelope.state.tavern.guests[0].id,'c1');
   const row=await db.prepare('SELECT envelope FROM saves WHERE user_id=1 AND slot=1').first();
   assert.ok(row.envelope.startsWith('rt-card-vT:'+inner+'{'));
  }
 } finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
