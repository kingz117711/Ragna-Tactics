import {MVP_SERVER_CARD_ROLL_SCALE} from '../../src/mvp-reward-catalog.js';
import {CATCH_UP_RANK_PREFIX,CATCH_UP_GEAR_PREFIX,CATCH_UP_FIELD_PREFIX,JOB_CATCH_UP_READER,JOB_CATCH_UP_RELOAD,hasJobCatchUp} from '../../src/job-catch-up-protocol.js';
import {ARMORY_READER_PARAM,ARMORY_RELOAD,armoryAcquisitionEnabled,needsArmoryReader} from '../../src/armory-save-admission.js';
import {FIELD_CARD_ROW_PREFIX,hasFieldCardPrefix,retainFieldCardGeneration} from '../../src/field-card-save-generation.js';
import {needsForgeGearReader,forgeGearCatalogEnabled,forgePilotOwner} from '../../src/forge-gear-catalog.js';
import {ENCHANT_MATERIAL,enchantMaterialYield,MIXED_ENCHANT_READER,MIXED_ENCHANT_RELOAD,needsMixedEnchantReader} from '../../src/gear-enchant-rules.js';
import {GEAR_ENCHANT_ROW_PREFIX,hasGearEnchantPrefix} from '../../src/gear-enchant-save.js';
import {needsExpandedSkillReader} from '../../src/skill-rank-save-protocol.js';
import {setExpandedSkillTrainingAdmission} from '../../src/skill-training.js';
import {SKILL_RANK_ROW_PREFIX,hasSkillRankPrefix} from '../../src/skill-rank-save-protocol.js';
import {SUPPLY_CATALOG,carriedSupply} from '../../src/travel-supplies.js';
import {POTION_CARRY_PREFIX,hasPotionCarryPrefix} from '../../src/potion-carry-protocol.js';
import {unwrapTavernRow,tavernRowMarker,TAVERN_RELOAD,hasTavernPrefix,hasTavernState} from '../../src/tavern-save-protocol.js';
// Start/end persistence. A Durable Object owns volatile simulation
// for one signed-in account/boss; D1 only keeps admission and final receipt.
import {readStoredEnvelope,MAX_ENVELOPE_BYTES,TRAVEL_PACK_PREFIX} from '../worker.js';
import {soloSources} from './sources.js';
import {soloRoster} from './roster.js';
import {startSoloFight,soloOrder,stepSoloFight,normalizeSoloFight} from './fight.js';
import {encodeCloudEnvelope} from '../../src/save-compression.js';
import {FIELD_MVP_RESPAWN_SECONDS,MVP_RESPAWN_MAX_SECONDS} from '../../src/field-mvp.js';
import {GEAR_ITEMS,STEP} from '../../src/data.js';
import {thanatosEntryError} from '../../src/thanatos-soul-seals.js';
import {thanatosSoulSealStatus,applySoloMvpOutcome} from '../../src/sim.js';
import {decodeSave,encodeSave} from '../../src/persistence.js';
// A fight may settle an existing rank snapshot, but cannot create a new
// rank generation through automatic training. Admit new ranks in the game.
setExpandedSkillTrainingAdmission(false);
const usesFieldReader=input=>input?.fieldCardSaveProtocol===1&&input?.gearEnchantProtocol===1;
const readSoloEnvelope=readStoredEnvelope;
const perPotionRow=raw=>hasPotionCarryPrefix(raw)||hasSkillRankPrefix(raw)||hasGearEnchantPrefix(raw)||hasFieldCardPrefix(raw);
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const textEncoder=new TextEncoder();
const readSave=(db,owner)=>db.prepare('SELECT envelope,saved_at,updated_at FROM saves WHERE user_id=? AND slot=1').bind(owner).first();
async function roll(secret,owner,id){
 const key=await crypto.subtle.importKey('raw',textEncoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=await crypto.subtle.sign('HMAC',key,textEncoder.encode(JSON.stringify(['solo-2',owner,id])));
 return Number(new DataView(bytes).getUint32(0)<Math.floor(2**32/MVP_SERVER_CARD_ROLL_SCALE));
}
export const soloMvpAvailable=env=>env.SOLO_MVP_ENABLED==='1'&&env.MVP_CARD_CATALOG_V2==='1'&&
 Boolean(env.SOLO_MVP)&&typeof env.SOLO_MVP_REWARD_KEY==='string'&&env.SOLO_MVP_REWARD_KEY.length>=32;
export async function soloStartEnd(request,env,authenticate){
 if(!soloMvpAvailable(env))return reply({error:'not found'},404);
 if(request.method!=='POST')return reply({error:'method'},405);
 const m=/^\/solo-mvp\/v1\/([a-zA-Z]+)\/(start|step|order|settle)$/.exec(new URL(request.url).pathname);
 if(!m||!Object.hasOwn(soloSources,m[1]))return reply({error:'unknown boss'},404);
 const user=await authenticate(request);
 if(!user)return reply({error:'not signed in'},401);
 const reader=request.body?.getReader();
 const all=[];let length=0;
 if(reader)try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   length+=value.byteLength;
   if(length>1024){await reader.cancel();return reply({error:'input too large'},413);}
   all.push(value);
  }
 }finally{reader.releaseLock();}
 let input;
 try{input=JSON.parse(new TextDecoder().decode(await new Blob(all).arrayBuffer()));}
 catch{return reply({error:'invalid action'},400);}
 if(!input||typeof input!=='object'||Array.isArray(input))return reply({error:'invalid action'},400);
 const [_,kind,action]=m,stub=env.SOLO_MVP.get(env.SOLO_MVP.idFromName(JSON.stringify([user.id,kind])));
 return stub.fetch('https://solo.internal/',{method:'POST',body:JSON.stringify({owner:user.id,ownerUsername:user.username,armoryReader:new URL(request.url).searchParams.get(ARMORY_READER_PARAM)==='1',catchUpReader:new URL(request.url).searchParams.get(JOB_CATCH_UP_READER)==='1',tavernReader:new URL(request.url).searchParams.get('tavernProtocol')==='1',mixedEnchantReader:new URL(request.url).searchParams.get(MIXED_ENCHANT_READER)==='1',kind,action,input})});
}

const generationFor=row=>(row?.generation??0)+1;
const immutableLoadout=c=>JSON.stringify([c.id,c.mapId,c.partyId,c.job,c.level,c.jobLevel,c.gear,c.skills,c.attributes,c.buildId]);
const packedSupplyIds=Object.keys(SUPPLY_CATALOG);
const sameSupplySnapshot=(a,b)=>packedSupplyIds.every(id=>carriedSupply(a,id)===carriedSupply(b,id))&&
 ['move','haste','weapon'].every(kind=>a.supplyBuffs?.[kind]?.item===b.supplyBuffs?.[kind]?.item&&
 a.supplyBuffs?.[kind]?.remaining===b.supplyBuffs?.[kind]?.remaining);
function matchingParty(current,prior){
 return current.characters.length===prior.characters.length&&prior.characters.every(before=>
  current.characters.some(c=>immutableLoadout(c)===immutableLoadout(before)&&sameSupplySnapshot(c,before)));
}

const soloRespawn=game=>{
 const field=game.s.maps[game.mapId],boss=field.monsters.find(m=>m.id===game.bossId);
 return boss?.isFieldMvp?boss.respawn:field.bossRespawnRemaining;
};
const spawnStillCooling=(row,previous,last,roster)=>{
 const stored=row.finished_at,seconds=row.respawn_seconds;
 return previous.clear
  ? !Number.isSafeInteger(stored)||!Number.isFinite(seconds)||Date.now()-stored<seconds*1000||roster.spawn.defeats<=last.spawn.defeats
  : !roster.spawn.ready; // Retreated attempts did not defeat a boss or spend a roll.
};
// Bounded display projection. The client can render it but never posts it back
// as combat input. No inventory or saved character details leave this endpoint.
function frameOf({s,mapId,bossId,sealView}){
 const f=s.maps[mapId],b=f.monsters.find(m=>m.id===bossId);
 const telegraph=f.telegraph;
 const motion=u=>({x:u.x,y:u.y,direction:u.direction,stance:u.stance,attackFlash:u.attackFlash,attackSwing:u.attackSwing,cast:u.cast});
 return {
  boss:{id:b.id,kind:b.kind,hp:b.hp,...motion(b),phase:b.mvpPhase??null},
  party:s.characters.map(c=>({id:c.id,hp:c.hp,sp:c.sp,status:c.status,order:c.order,...motion(c)})),
  effects:s.effects.filter(e=>e.mapId===mapId).slice(-36),
  adds:f.monsters.filter(m=>m.id!==bossId).map(m=>({id:m.id,kind:m.kind,hp:m.hp,...motion(m)})),
  telegraph:telegraph?structuredClone(telegraph):null,
  seals:sealView??thanatosSoulSealStatus(s)
 };
}

export class SoloStartEnd {
 constructor(state,env){this.env=env;this.live=null;this.serial=Promise.resolve();}
 async fetch(request){
  const data=await request.json();
  const run=this.serial.then(()=>this.apply(data));
  this.serial=run.catch(()=>{});
  return run;
 }
 async apply({owner,ownerUsername,armoryReader=false,catchUpReader=false,tavernReader=false,mixedEnchantReader=false,kind,action,input}){
  const {DB:db}=this.env;
  if(action==='settle'&&typeof input.id==='string'){
   const prior=await db.prepare('SELECT result FROM solo_mvp_attempts WHERE owner=? AND kind=? AND id=?').bind(owner,kind,input.id).first();
   if(prior?.result)return reply(JSON.parse(prior.result));
  }
  let row=await db.prepare('SELECT * FROM solo_mvp_attempts WHERE owner=? AND kind=? ORDER BY generation DESC LIMIT 1').bind(owner,kind).first();
  if(row&&!row.result){
   const pinnedReaders=JSON.parse(row.roster);
   if(!catchUpReader&&pinnedReaders.requiresCatchUpReader)return reply({error:JOB_CATCH_UP_RELOAD},428);
   if(!mixedEnchantReader&&pinnedReaders.requiresMixedEnchantReader)return reply({error:MIXED_ENCHANT_RELOAD},428);
  }
  if(action==='start'){
   if(Object.keys(input).some(k=>!['leader','nextAfter','restart','saveRevision','gearEnchantProtocol','fieldCardSaveProtocol'].includes(k))||!/^c[1-9]\d{0,3}$/.test(input.leader??'')||
      (!Number.isSafeInteger(input.saveRevision)||input.saveRevision<1)||
      (input.gearEnchantProtocol!==undefined&&input.gearEnchantProtocol!==1)||
      (input.restart!==undefined&&(input.restart!==true||input.nextAfter!==undefined)))return reply({error:'invalid start'},400);
   if(row&&row.result&&input.nextAfter!==undefined){
    if(input.nextAfter!==row.id)return reply({error:'wrong previous encounter'},409);
   }
   let current,roster;
   if(!row||(row.result&&input.nextAfter===row.id)||(input.restart===true&&!row.result)){
    current=await readSave(db,owner);
    if(!current||current.updated_at!==input.saveRevision)return reply({error:'confirm the current cloud save first'},409);
    if(hasFieldCardPrefix(current.envelope)&&!usesFieldReader(input))return reply({error:'Reload the game before starting this encounter.'},428);
    if(hasGearEnchantPrefix(current.envelope)&&input.gearEnchantProtocol!==1)return reply({error:'Reload the game before starting this encounter.'},428);
    if(hasTavernPrefix(current.envelope)&&!tavernReader)return reply({error:TAVERN_RELOAD},428);
    try{const read=await readSoloEnvelope(current.envelope);
      if(!armoryReader&&needsArmoryReader(read.state))return reply({error:ARMORY_RELOAD},428);
      if(!mixedEnchantReader&&needsMixedEnchantReader(read.state,GEAR_ITEMS))return reply({error:MIXED_ENCHANT_RELOAD},428);
      if(!catchUpReader&&hasJobCatchUp(read.state))return reply({error:JOB_CATCH_UP_RELOAD},428);
      if(!tavernReader&&hasTavernState(read.state))return reply({error:TAVERN_RELOAD},428);
      roster=soloRoster(read,kind,input.leader,{perPotionCarry:perPotionRow(current.envelope)});
      // Pin admission, never the ledger: payout must use the latest checkpoint.
      if(hasJobCatchUp(read.state))roster.requiresCatchUpReader=true;
      if(needsMixedEnchantReader(read.state,GEAR_ITEMS))roster.requiresMixedEnchantReader=true;}
    catch{return reply({error:'roster not on this map'},409);}
   }
   const pinned=row&&!row.result?JSON.parse(row.roster):null;
   const entryError=candidate=>kind==='thanatos'
    ?thanatosEntryError(candidate.characters,candidate.leaderId):'';
   // Do not reserve a reward seed or retire a prior run for an ineligible crew.
   // A legacy invalid pin can be replaced after the same party recovers.
   if(roster){
    const eligibility=entryError(roster);
    if(eligibility)return reply({error:eligibility},409);
   }
   let replaceUnfinished=false;
   if(pinned&&input.restart===true&&(!matchingParty(roster,pinned)||(!this.live?.terminal&&entryError(pinned)))){
    if(!roster.spawn.ready)return reply({error:'native boss has not respawned'},425);
    const retired={clear:false,won:0,forfeited:true};
    const prior=JSON.parse(row.roster);
    const closed=await db.prepare(`UPDATE solo_mvp_attempts SET result=?,roster=?,finished_at=? WHERE owner=? AND id=?
     AND result IS NULL AND EXISTS(SELECT 1 FROM saves WHERE user_id=? AND slot=1 AND updated_at=? AND envelope=?) RETURNING id`)
     .bind(JSON.stringify(retired),JSON.stringify({spawn:prior.spawn}),Date.now(),owner,row.id,owner,current.updated_at,current.envelope).first();
    if(!closed)return reply({error:'save changed'},409);
    row={...row,result:JSON.stringify(retired),roster:JSON.stringify({spawn:prior.spawn})};
    this.live=null;replaceUnfinished=true;
   }
   if(!row||replaceUnfinished||(row.result&&input.nextAfter===row.id)){
    if(!roster.spawn.ready)return reply({error:'native boss has not respawned'},425);
    if(row?.result){
     const prev=JSON.parse(row.result),last=JSON.parse(row.roster);
     // Normal save-side active-play cooldown still controls native spawn.
     // The server timestamp additionally bounds when a new reward roll can
     // open; neither a browser boolean nor repeated POSTs can skip the delay.
     if(spawnStillCooling(row,prev,last,roster))
      return reply({error:'native boss has not respawned'},425);
    }
    const id=crypto.randomUUID();
    const seed=crypto.getRandomValues(new Uint32Array(1))[0]||1;
    const generation=generationFor(row);
    row=await db.prepare(`INSERT INTO solo_mvp_attempts(owner,kind,id,seed,roster,result,generation)
     SELECT user_id,?,?,?,?,NULL,? FROM saves WHERE user_id=? AND slot=1 AND updated_at=? AND envelope=?
     RETURNING *`).bind(kind,id,seed,JSON.stringify(roster),generation,owner,current.updated_at,current.envelope).first();
    if(!row)return reply({error:'save changed'},409);
    this.live=null;
   }
   if(row.result)return reply({id:row.id,receipt:JSON.parse(row.result)});
   // An unfinished fight can restart with the same start record and reward seed.
   // Keep an in-memory finished result recoverable until settlement.
   if(input.restart===true&&!this.live?.terminal)this.live=null;
   if(!this.live){
    const snapshot=JSON.parse(row.roster);
    const eligibility=entryError(snapshot);
    if(eligibility)return reply({error:eligibility},409);
    const game=startSoloFight(snapshot,row.seed);
    this.live={epoch:crypto.randomUUID(),rev:0,started:Date.now(),game,terminal:null};
   }
   const s=this.live;
   return reply({id:row.id,epoch:s.epoch,rev:s.rev,steps:s.game.steps,hp:s.game.initialHp,mapId:s.game.mapId,frame:frameOf(s.game)});
  }
  if(!row)return reply({error:'no encounter'},404);
  if(input.id!==row.id)return reply({error:'stale encounter'},409);
  if(action==='settle'&&row.result)return reply(JSON.parse(row.result));
  const s=this.live;
  if(!s||input.epoch!==s.epoch||input.rev!==s.rev)return reply({error:'stale attempt; reopen the same fight'},409);
  if(action==='step'){
   if(s.terminal)return reply({rev:s.rev,...s.terminal,frame:frameOf(s.game)});
   const age=(Date.now()-s.started)/(STEP*1000);
   const steps=Math.min(4,Math.floor(age)-s.game.steps);
   if(steps<1)return reply({error:'waiting for clock'},425);
   const outcome=stepSoloFight(s.game,steps);
   // Normalize in RAM to keep the verified native order/replay semantics.
   s.game=normalizeSoloFight(s.game);
   if(outcome.done)s.terminal=outcome;
   return reply({rev:++s.rev,...outcome,frame:frameOf(s.game)});
  }
  if(action==='order'){
   if(s.terminal)return reply({error:'fight ended'},409);
   const issue=soloOrder(s.game,input.order);
   return issue?reply({error:issue},400):reply({rev:++s.rev});
  }
  if(action!=='settle'||!s.terminal?.done)return reply({error:'fight not finished'},409);
  const clear=s.terminal.result.clear,source=soloSources[kind];
  // Native combat has already sampled the respawn using its canonical map,
  // defeat counter and RNG. Save that value rather than rolling a second one.
  const respawnSeconds=clear?soloRespawn(s.game):null;
  if(clear&&(!Number.isFinite(respawnSeconds)||respawnSeconds<FIELD_MVP_RESPAWN_SECONDS||respawnSeconds>MVP_RESPAWN_MAX_SECONDS))
   return reply({error:'invalid native respawn'},409);
  const spawnOnly=JSON.stringify({spawn:JSON.parse(row.roster).spawn});
  const nativeHandoff=this.env.SOLO_MVP_CLIENT==='1';
  const pilotOwner={id:owner,username:ownerUsername};
  const forgeGear=nativeHandoff&&input.gearEnchantProtocol===1&&forgeGearCatalogEnabled(this.env,pilotOwner);
  const dustReward=nativeHandoff&&clear&&input.gearEnchantProtocol===1&&
    this.env.GEAR_ENCHANT_MVP_DUST==='1'&&this.env.GEAR_ENCHANT_PILOT==='1'&&
    forgePilotOwner(this.env,pilotOwner)?enchantMaterialYield('mvp',0):0;
  if(!nativeHandoff&&(!source.newCard||!clear)){
   // No new card rolled here for the eight existing reward paths.
   const receipt={clear,won:0,legacy:clear&&!source.newCard,...(clear?{respawnSeconds}:{})};
   const final=await db.prepare('UPDATE solo_mvp_attempts SET result=?,roster=?,respawn_seconds=?,finished_at=? WHERE owner=? AND kind=? AND id=? AND result IS NULL RETURNING result')
    .bind(JSON.stringify(receipt),spawnOnly,respawnSeconds,Date.now(),owner,kind,row.id).first();
   return final?reply(receipt):reply({error:'already settled'},409);
  }
  const save=await readSave(db,owner);
  if(!save||save.updated_at!==input.saveRevision)return reply({error:'save changed'},409);
  if(hasFieldCardPrefix(save.envelope)&&!usesFieldReader(input))return reply({error:'Reload the game before saving this encounter.'},428);
  if(hasGearEnchantPrefix(save.envelope)&&input.gearEnchantProtocol!==1)return reply({error:'Reload the game before saving this gear.'},428);
  const won=clear&&source.newCard?await roll(this.env.SOLO_MVP_REWARD_KEY,owner,row.id):0;
  const receipt={clear,won,checkpoint:save.updated_at+Number(nativeHandoff||won),...(dustReward?{dust:dustReward}:{}),...(!source.newCard?{legacy:true}:{}),...(clear?{respawnSeconds}:{})};
  if(!nativeHandoff&&!won){
   // A losing draw records its receipt but does not rewrite an unchanged save.
   const final=await db.prepare(`UPDATE solo_mvp_attempts SET result=?,roster=?,respawn_seconds=?,finished_at=?
    WHERE owner=? AND kind=? AND id=? AND result IS NULL
    AND EXISTS(SELECT 1 FROM saves WHERE user_id=? AND slot=1 AND updated_at=? AND envelope=?) RETURNING id`)
    .bind(JSON.stringify(receipt),spawnOnly,respawnSeconds,Date.now(),owner,kind,row.id,owner,save.updated_at,save.envelope).first();
   return final?reply(receipt):reply({error:'save changed'},409);
  }
  const candidate=await readSoloEnvelope(save.envelope);
  if(!armoryReader&&needsArmoryReader(candidate.state))return reply({error:ARMORY_RELOAD},428);
  if(!mixedEnchantReader&&needsMixedEnchantReader(candidate.state,GEAR_ITEMS))return reply({error:MIXED_ENCHANT_RELOAD},428);
  if(!catchUpReader&&hasJobCatchUp(candidate.state))return reply({error:JOB_CATCH_UP_RELOAD},428);
  if(!tavernReader&&hasTavernState(candidate.state))return reply({error:TAVERN_RELOAD},428);
  const at=save.saved_at+1;
  let nextEnvelope=candidate;
  if(nativeHandoff){
   let state;
   try{state=decodeSave(JSON.stringify(candidate),at).state;}
   catch{return reply({error:'invalid cloud checkpoint'},409);}
   const pinned=JSON.parse(row.roster);
   const sameCrew=pinned.characters.every(c=>state.characters.some(now=>now.id===c.id&&
    now.mapId===c.mapId&&now.partyId===c.partyId&&now.job===c.job&&
    JSON.stringify(now.gear)===JSON.stringify(c.gear)&&sameSupplySnapshot(now,c)));
   if(!sameCrew||!applySoloMvpOutcome(state,{mapId:pinned.mapId,bossKind:pinned.bossKind,field:pinned.field,
    expectedDefeats:pinned.spawn.defeats,respawnSeconds,hit:s.game.finalHit,party:s.game.s.characters,clear,combatTime:s.game.s.time,retinueHits:s.game.retinueHits,forgeGear,armoryGear:armoryReader&&input.gearEnchantProtocol===1&&armoryAcquisitionEnabled(this.env),plainDrops:!!dustReward&&this.env.GEAR_ENCHANT_FIELD_DUST==='1'&&this.env.GEAR_ENCHANT_PLAIN_DROPS==='1'}))
    return reply({error:'native party or boss changed since the encounter began'},409);
   nextEnvelope=JSON.parse(encodeSave(state,at));
  }
  const stock=nextEnvelope.state.inventory.cards;
  if(won){
   if(stock[kind]!==undefined&&(!Number.isSafeInteger(stock[kind])||stock[kind]<0))return reply({error:'invalid inventory'},409);
   stock[kind]=(stock[kind]||0)+1;
   (nextEnvelope.state.collection??={}).cards??={};
   nextEnvelope.state.collection.cards[kind]=true;
  }
  if(dustReward){
   const materials=nextEnvelope.state.inventory.materials??={};
   const available=materials[ENCHANT_MATERIAL]??0;
   if(!Number.isSafeInteger(available)||available<0||available>1e12-dustReward)return reply({error:'invalid material balance'},409);
   materials[ENCHANT_MATERIAL]=available+dustReward;
  }
  nextEnvelope.savedAt=at;
  const newGear=needsForgeGearReader(nextEnvelope.state)||needsArmoryReader(nextEnvelope.state);
  if(newGear&&input.gearEnchantProtocol!==1)return reply({error:'Reload the game before saving this gear.'},428);
  const generation=retainFieldCardGeneration(save.envelope,dustReward||newGear||hasGearEnchantPrefix(save.envelope)?GEAR_ENCHANT_ROW_PREFIX:hasSkillRankPrefix(save.envelope)?SKILL_RANK_ROW_PREFIX:unwrapTavernRow(save.envelope).startsWith(TRAVEL_PACK_PREFIX)?TRAVEL_PACK_PREFIX:hasPotionCarryPrefix(save.envelope)?POTION_CARRY_PREFIX:won||unwrapTavernRow(save.envelope).startsWith('rt-card-v2:')?'rt-card-v2:':
    unwrapTavernRow(save.envelope).startsWith('rt-card-v1:')?'rt-card-v1:':'');
  const protectedRank=generation===FIELD_CARD_ROW_PREFIX||generation===GEAR_ENCHANT_ROW_PREFIX||generation===SKILL_RANK_ROW_PREFIX;
  const catchUp=hasJobCatchUp(nextEnvelope.state);
  if(!protectedRank&&(catchUp||needsExpandedSkillReader(nextEnvelope.state)))return reply({error:'new save data requires a compatible checkpoint'},428);
  const prefix=tavernRowMarker(save.envelope,nextEnvelope.state)+(!catchUp?generation:generation===FIELD_CARD_ROW_PREFIX?CATCH_UP_FIELD_PREFIX:
    generation===GEAR_ENCHANT_ROW_PREFIX?CATCH_UP_GEAR_PREFIX:CATCH_UP_RANK_PREFIX);
  let next=prefix+JSON.stringify(nextEnvelope);
  if(textEncoder.encode(next).byteLength>MAX_ENVELOPE_BYTES)return reply({error:'save too large'},413);
  if(save.envelope.includes('rt-gzip-v1:')){
   const compressed=await encodeCloudEnvelope(nextEnvelope);
   if(compressed)next=prefix+'rt-gzip-v1:'+compressed.data;
  }
  const nonce=crypto.randomUUID();
  const [log,update]=await db.batch([
   db.prepare(`UPDATE solo_mvp_attempts SET result=?,roster=?,nonce=?,respawn_seconds=?,finished_at=? WHERE owner=? AND kind=? AND id=? AND result IS NULL
    AND EXISTS(SELECT 1 FROM saves WHERE user_id=? AND slot=1 AND updated_at=? AND envelope=?) RETURNING id`)
    .bind(JSON.stringify(receipt),spawnOnly,nonce,respawnSeconds,Date.now(),owner,kind,row.id,owner,save.updated_at,save.envelope),
   db.prepare(`UPDATE saves SET envelope=?,saved_at=?,updated_at=updated_at+1
    WHERE user_id=? AND slot=1 AND updated_at=?
    AND EXISTS(SELECT 1 FROM solo_mvp_attempts WHERE owner=? AND kind=? AND nonce=?) RETURNING updated_at`)
    .bind(next,at,owner,save.updated_at,owner,kind,nonce)
  ]);
  if(log.results.length!==update.results.length)throw Error('settlement invariant');
  return log.results.length?reply(receipt):reply({error:'save changed'},409);
 }
}
