import {randomUUID} from 'node:crypto';
import {resolveFieldCardRecovery} from '../src/field-card-recovery.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,writeFileSync,rmSync } from 'node:fs';
import { join } from 'node:path';
import { Miniflare } from 'miniflare';
import { stageSoloWorker } from './fixtures/mvp-workerd-stage.mjs';
import { createGame, command, tick, settleOffline, advance } from '../src/sim.js';
import { encodeSave, decodeSave } from '../src/persistence.js';
import { MAPS } from '../src/data.js';
import { setStagedFieldTracking, stagedFieldLedger } from '../src/field-card-earnings.js';
import { cloudGetSave, cloudPutSave, cloudMe } from '../src/auth.js';

test('real active and offline defeats flow through isolated authenticated claim, reload, and socket',async()=>{
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',
   FIELD_CARD_AWARD_PROOF:'1',FIELD_CARD_AWARD_PROOF_ACCOUNT:'1'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 // Staging-only seam: guarantee a winning card draw; no HTTP or production override.
 const module=join(stage,'cloudflare','worker.js');
 const code=readFileSync(module,'utf8');
 const needle='claimStagedFieldCards(envelope.state,stagedFieldDraw())';
 assert.ok(code.includes(needle));
 const outputMarker='const output=claim?JSON.stringify';
 assert.ok(code.includes(outputMarker));
 const stagedCode=code.replace(needle,'claimStagedFieldCards(envelope.state,()=>0)')
   .replace(outputMarker,"if(claim&&claimDeadline-Date.now()<2500)await new Promise(r=>setTimeout(r,2600)); "+outputMarker);
 writeFileSync(module,stagedCode);
 const mf=new Miniflare(opts),origin='https://earned-field.test';
 const req=(p,options)=>mf.dispatchFetch(origin+p,options);
 const localFetch=(url,Options)=>mf.dispatchFetch(url,Options);
 const wire={cardSaveProtocol:2,potionCarryProtocol:1,travelPackProtocol:1,skillRankSaveProtocol:1,gearEnchantProtocol:1,checkpoint:true};
 const v5={...wire,fieldCardSaveProtocol:1};
 const post=(path,body,token)=>req(path,{method:'POST',headers:{'content-type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
 try{
  const db=await mf.getD1Database('DB');
  for(const name of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
   const sql=readFileSync(new URL(name,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(v=>v.trim()).filter(Boolean).map(v=>db.prepare(v)));
  }
  const account={username:'EarnedCardLab',email:'earnedtest@example.invalid',password:'isolated-test-pass-144'};
  const reg=await post('/auth/register',account);assert.equal(reg.status,201,await reg.clone().text());
  let {token}=await reg.json();
  let s=createGame(14);s.inventory.zeny=100000;
  const start=await cloudPutSave(origin,token,1,JSON.parse(encodeSave(s)),localFetch,{...wire,expectedCheckpoint:null});
  const attempted=await req('/save-protocol/v5/slots/1',{method:'PUT',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({...v5,expectedCheckpoint:start.checkpoint,envelope:JSON.parse(encodeSave(s))})});
  assert.equal(attempted.status,428);
  let checkpoint=start.checkpoint;
  let firstIntent;
  for(const [kind,offline] of [['ferus',false],['uzhas',true]]){
   const [c]=s.characters;
   const map=Object.values(s.maps).find(m=>!MAPS[m.id].boss&&m.monsters.some(v=>v.kind===kind&&!v.isFieldMvp&&!v.isMiniBoss));
   const mob=map.monsters.find(v=>v.kind===kind&&!v.isFieldMvp&&!v.isMiniBoss);
   assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:map.id}),null);
   Object.assign(c,{level:150,order:'hold',attackTimer:200,autoBuffEnabled:false,x:mob.x,y:mob.y,home:{x:mob.x,y:mob.y},
    autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
   map.monsters=[mob];
   Object.assign(mob,{hp:1,rewarded:false,isElite:offline,isMiniBoss:false,statuses:{poison:{remaining:3,potency:100,sourceId:c.id}}});
   setStagedFieldTracking(state=>state===s);
   if(offline)settleOffline(s,.1);
   else tick(s,.1,{idleMaps:new Set(Object.keys(s.maps).filter(id=>id!==map.id))});
   setStagedFieldTracking();
   assert.ok(mob.rewarded);
   assert.equal(s.inventory.cards[kind]??0,0);
   const save=JSON.parse(encodeSave(s));
   const priorCheckpoint=checkpoint;
   const fieldClaimNonce=randomUUID();
   const claimWire={...v5,fieldClaimNonce,fieldClaimIssuedAt:Date.now(),expectedCheckpoint:priorCheckpoint};
   if(!offline){
    firstIntent={kind:'field-card-award',nonce:fieldClaimNonce,expectedCheckpoint:priorCheckpoint};
    await assert.rejects(cloudPutSave(origin,token,1,save,localFetch,{...claimWire,fieldClaimIssuedAt:Date.now()-23000}),{status:422});
    assert.equal((await cloudGetSave(origin,token,1,localFetch,wire)).checkpoint,priorCheckpoint);
    // Pass the initial deadline gate, then expire during Worker processing.
    await assert.rejects(cloudPutSave(origin,token,1,save,localFetch,{...claimWire,fieldClaimIssuedAt:Date.now()-18400}),{status:409});
    assert.equal((await cloudGetSave(origin,token,1,localFetch,wire)).checkpoint,priorCheckpoint);

    let backendReceipt=null;
    const loseResponse=async(url,options)=>{
      const persisted=await localFetch(url,options);
      assert.equal(persisted.status,200);
      backendReceipt=await persisted.json();
      throw new TypeError('Test transport lost the response after cloud commit.');
    };
    await assert.rejects(cloudPutSave(origin,token,1,save,loseResponse,claimWire),/Cannot reach the account server/);
    assert.deepEqual(backendReceipt?.fieldAwards,{[kind]:1});
   }else{
    const ack=await cloudPutSave(origin,token,1,save,localFetch,claimWire);
    assert.deepEqual(ack.fieldAwards,{[kind]:1});assert.equal(ack.fieldKillsProcessed,1);
   }
   await assert.rejects(cloudPutSave(origin,token,1,save,localFetch,claimWire),{status:409});
   const list=await cloudGetSave(origin,token,1,localFetch,v5);
   assert.ok(list.checkpoint>priorCheckpoint);
   assert.equal(resolveFieldCardRecovery({kind:'field-card-award',nonce:fieldClaimNonce,fieldClaimIssuedAt:Date.now(),expectedCheckpoint:priorCheckpoint},list),'committed');
   checkpoint=list.checkpoint;
   s=decodeSave(JSON.stringify(list.envelope)).state;
   assert.equal(s.inventory.cards[kind],1);
   assert.equal(stagedFieldLedger(s).consumed[kind][offline?'elite':'normal'],1);
   assert.equal(command(s,{type:'retreat',ids:['c1']}),null);
   advance(s,2.1);assert.equal(s.characters[0].mapId,null);
  }
  assert.equal((await post('/auth/logout',{},token)).status,200);
  const signin=await post('/auth/login',{username:account.username,password:account.password});assert.equal(signin.status,200,await signin.clone().text());
  token=(await signin.json()).token;
  assert.equal((await cloudMe(origin,token,localFetch,{...v5,cardSaveProtocol:1})).fieldCardSaveProtocol,1);
  const loaded=await cloudGetSave(origin,token,1,localFetch,v5);
  assert.equal(loaded.checkpoint,checkpoint);
  assert.deepEqual(loaded.envelope.state.inventory.cards,{ferus:1,uzhas:1});
  s=decodeSave(JSON.stringify(loaded.envelope)).state;
  const [c]=s.characters,ids=[c.id],item='knife_1201';
  assert.equal(command(s,{type:'retreat',ids}),null);advance(s,2.1);
  assert.equal(command(s,{type:'gear-buy',item,id:c.id}),null);
  assert.equal(command(s,{type:'gear-equip',ids,slot:'weapon',item}),null);
  assert.equal(command(s,{type:'gear-card',ids,uid:c.gear.weapon.uid,card:'ferus'}),null);
  const socket=await cloudPutSave(origin,token,1,JSON.parse(encodeSave(s)),localFetch,{...v5,expectedCheckpoint:checkpoint});
  assert.equal(socket.fieldAwards,undefined);
  const final=await cloudGetSave(origin,token,1,localFetch,v5);
  assert.equal(final.checkpoint,socket.checkpoint);
  assert.equal(final.envelope.state.inventory.cards.uzhas,1);
  assert.deepEqual(final.envelope.state.characters[0].gear.weapon.cards,['ferus']);
  assert.equal((await req('/save-protocol/v4/slots/1?'+new URLSearchParams(wire),{headers:{Authorization:'Bearer '+token}})).status,428);
 }finally{setStagedFieldTracking();await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
