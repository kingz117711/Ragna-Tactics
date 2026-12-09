import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { stageSoloWorker } from './fixtures/mvp-workerd-stage.mjs';
import { createGame, command, tick, settleOffline, advance } from '../src/sim.js';
import { randomUUID } from 'node:crypto';
import { setStagedFieldTracking } from '../src/field-card-earnings.js';
import { MAPS } from '../src/data.js';
import { CARD_SAVE_PROTOCOL } from '../src/card-save-protocol.js';
import { encodeSave, decodeSave } from '../src/persistence.js';
import { cloudMe, cloudGetSave, cloudPutSave } from '../src/auth.js';
const { Miniflare }=await import(process.env.RT_CARRY_MINIFLARE || 'miniflare');
const baseline=process.env.RT_DORMANT_CARD_BASE;
const wire={cardSaveProtocol:2,potionCarryProtocol:1,travelPackProtocol:1,skillRankSaveProtocol:1,gearEnchantProtocol:1,checkpoint:true};
const baseWire={...wire,cardSaveProtocol:CARD_SAVE_PROTOCOL,fieldCardSaveProtocol:1};
const gameOrigin='https://dormant-field.test';
function kill(state,kind,offline) {
  const [c]=state.characters;
  const map=Object.values(state.maps).find(m=>!MAPS[m.id].boss&&m.monsters.some(v=>v.kind===kind&&!v.isFieldMvp&&!v.isMiniBoss));
  const mob=map.monsters.find(v=>v.kind===kind&&!v.isFieldMvp&&!v.isMiniBoss);
  assert.equal(command(state,{type:'deploy',ids:[c.id],mapId:map.id}),null);
  Object.assign(c,{level:150,order:'hold',attackTimer:200,autoBuffEnabled:false,x:mob.x,y:mob.y,home:{x:mob.x,y:mob.y},
    autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
  map.monsters=[mob];
  Object.assign(mob,{hp:1,rewarded:false,isElite:offline,isMiniBoss:false,statuses:{poison:{remaining:3,potency:100,sourceId:c.id}}});
  if(offline)settleOffline(state,.1);
  else tick(state,.1,{idleMaps:new Set(Object.keys(state.maps).filter(id=>id!==map.id))});
  assert.equal(mob.rewarded,true);
  return state;
}
test('dormant rollback is transparent; rollback after an earned new card preserves its bytes',{skip:!baseline},async()=>{
 const old=stageSoloWorker(pathToFileURL(baseline+'/')), next=stageSoloWorker();
 next.opts.d1Persist=old.opts.d1Persist;
 const settings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',GEAR_ENCHANT_PILOT:'1',GEAR_ENCHANT_PILOT_USER_ID:'1',GEAR_ENCHANT_DUST_COST:'3'};
 for(const e of [old,next]){e.opts.bindings=settings;e.opts.durableObjects={SOLO_MVP:'SoloStartEnd'};}
 let worker;
 async function boot(e){if(worker)await worker.dispose();worker=new Miniflare(e.opts);}
 const fetchLocal=(url,p)=>worker.dispatchFetch(url,p);
 const call=(path,body)=>fetchLocal(gameOrigin+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 const login={username:'DormantFieldTest',password:'temporary release rehearsal',email:'field-stage@example.invalid'};
 try{
   await boot(old);
   const db=await worker.getD1Database('DB');
   for(const name of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
     const sql=readFileSync(new URL(name,old.cloud),'utf8').replace(/^--[^\n]*$/gm,'');
     await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
   }
   const reg=await call('/auth/register',login);assert.equal(reg.status,201,await reg.clone().text());
   let {token}=await reg.json();
   const initial=JSON.parse(encodeSave(createGame(9)));
   const written=await cloudPutSave(gameOrigin,token,1,initial,fetchLocal,{...wire,expectedCheckpoint:null});
   const before=await cloudGetSave(gameOrigin,token,1,fetchLocal,wire);
   assert.equal(before.checkpoint,written.checkpoint);
   const fetchRaw=async()=> (await worker.getD1Database('DB')).prepare('SELECT envelope,updated_at FROM saves WHERE user_id=1 AND slot=1').first();
   const oldRaw=await fetchRaw();
   await boot(next);
   const entered=await call('/auth/login',login); assert.equal(entered.status,200,await entered.clone().text());
   token=(await entered.json()).token;
   const me=await cloudMe(gameOrigin,token,fetchLocal,baseWire);
   assert.equal(me.fieldCardAwardsProof,undefined);
   assert.equal(me.fieldCardSaveProtocol,undefined);
   assert.equal(me.gearEnchantProtocol,1);
   assert.deepEqual(await fetchRaw(),oldRaw);
   const ordinary=await cloudGetSave(gameOrigin,token,1,fetchLocal,wire);
   assert.deepEqual(ordinary,before);
   await assert.rejects(cloudPutSave(gameOrigin,token,1,ordinary.envelope,fetchLocal,{...wire,fieldCardSaveProtocol:1,expectedCheckpoint:before.checkpoint}),{status:428});
   for(const [kind,offline] of [['ferus',false],['uzhas',true]]){
     const s=kill(decodeSave(JSON.stringify(ordinary.envelope)).state,kind,offline);
     assert.equal(s.milestones.enemiesDefeated,1);
     assert.equal(s.milestones.stagedFieldKills,undefined);
     assert.equal(s.inventory.cards[kind]??0,0);
     assert.equal(s.collection.cards[kind],undefined);
   }
   const ended=kill(decodeSave(JSON.stringify(ordinary.envelope)).state,'ferus',false);
   const envelope=JSON.parse(encodeSave(ended));
   const settled=await cloudPutSave(gameOrigin,token,1,envelope,fetchLocal,{...wire,expectedCheckpoint:ordinary.checkpoint});
   const continued=await fetchRaw();
   assert.doesNotMatch(continued.envelope,/^rt-card-v8:/);
   assert.equal(continued.updated_at,settled.checkpoint);
   await boot(old);
   const rolledBack=await cloudGetSave(gameOrigin,token,1,fetchLocal,wire);
   assert.equal(rolledBack.checkpoint,settled.checkpoint);
   assert.deepEqual(rolledBack.envelope,envelope);
   assert.deepEqual(await fetchRaw(),continued);

   // Run a second rollout in the same isolated D1. We force a winning draw
   // only in the staged test Worker; the production branch has no override.
   const stagedWorker=next.stage+'/cloudflare/worker.js';
   const code=readFileSync(stagedWorker,'utf8'), draw='claimStagedFieldCards(envelope.state,stagedFieldDraw())';
   assert.ok(code.includes(draw));
   writeFileSync(stagedWorker,code.replace(draw,'claimStagedFieldCards(envelope.state,()=>0)'));
   next.opts.bindings={...settings,FIELD_CARD_AWARD_PROOF:'1',FIELD_CARD_AWARD_PROOF_ACCOUNT:'1'};
   await boot(next);
   const pilotReady=await cloudMe(gameOrigin,token,fetchLocal,baseWire);
   assert.equal(pilotReady.fieldCardAwardsProof,true);
   const participating=decodeSave(JSON.stringify(rolledBack.envelope)).state;
   assert.equal(command(participating,{type:'retreat',ids:['c1']}),null);advance(participating,2.1);
   assert.equal(participating.characters[0].mapId,null);
   setStagedFieldTracking(state=>state===participating);
   try{kill(participating,'uzhas',true);}finally{setStagedFieldTracking();}
   assert.equal(participating.milestones.stagedFieldKills.uzhas.elite,1);
   assert.equal(participating.milestones.stagedFieldKills.ferus.normal,0);
   const v5={...wire,fieldCardSaveProtocol:1};
   const claim=await cloudPutSave(gameOrigin,token,1,JSON.parse(encodeSave(participating)),fetchLocal,{...v5,
     expectedCheckpoint:rolledBack.checkpoint,fieldClaimNonce:randomUUID(),fieldClaimIssuedAt:Date.now()});
   assert.deepEqual(claim.fieldAwards,{uzhas:1});
   const marked=await fetchRaw();
   assert.match(marked.envelope,/^rt-card-v8:/);
   await boot(old);
   await assert.rejects(cloudGetSave(gameOrigin,token,1,fetchLocal,wire),{status:428});
   await assert.rejects(cloudPutSave(gameOrigin,token,1,envelope,fetchLocal,{...wire,expectedCheckpoint:claim.checkpoint}),{status:428});
   const denied=await fetchLocal(gameOrigin+'/saves/1',{
     method:'DELETE',headers:{Authorization:'Bearer '+token,'content-type':'application/json'},
     body:JSON.stringify({expectedCheckpoint:claim.checkpoint})
   });
   assert.equal(denied.status,428,await denied.clone().text());
   assert.deepEqual(await fetchRaw(),marked);
   next.opts.bindings=settings; // stop new awards without removing the compatible reader
   await boot(next);
   const recovered=await cloudGetSave(gameOrigin,token,1,fetchLocal,v5);
   assert.equal(recovered.checkpoint,claim.checkpoint);
   assert.equal(recovered.envelope.state.inventory.cards.uzhas,1);
   assert.deepEqual(await fetchRaw(),marked);
   assert.equal((await cloudMe(gameOrigin,token,fetchLocal,baseWire)).fieldCardAwardsProof,undefined);

 }finally{if(worker)await worker.dispose();rmSync(old.stage,{recursive:true,force:true});rmSync(next.stage,{recursive:true,force:true});}
});
