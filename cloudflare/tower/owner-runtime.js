// Owner-scoped server runtime, still unmounted. Instantiate only after the
// Worker verifies the owner; do not pass client-supplied source/ids as account
// identity. A durable host must persist/replay bounded order history and
// reconcile an interrupted account lock before making this route available.
import {towerWeek} from '../../src/challenger-tower/plan.js';
import {createTowerBattleAuthority} from './battle-authority.js';
import {admitTowerReceiptAttempt,closeTowerReceiptAttempt,getTowerReceiptProgress,readTowerAdmissionSnapshot} from './receipt.js';
import {settleTowerExit} from './exit.js';
import {settleProvenTowerFloor} from './settle-authority.js';

const conflict=(reason,status=409)=>({ok:false,status,reason});
const publicError=reason=>conflict(reason,400);
const checkpointOk=n=>Number.isSafeInteger(n)&&n>=1&&n<Number.MAX_SAFE_INTEGER;

export function createOwnerTowerRuntime({db,owner,saveAdapter,rewardSecret,clock=Date.now,persistExit=settleTowerExit,restored=null,writeCheckpoint=null}){
  if(!Number.isSafeInteger(owner)||owner<=0||typeof clock!=='function'||
     !saveAdapter?.readCompatibleSave||!saveAdapter?.buildCompatibleSave)throw TypeError('Invalid Tower owner runtime');
  let active=null,tail=Promise.resolve(),dirty=false;
  if(restored){
    const {attemptId,mode,admittedRevision,receipt,settledFloor,begun,lastFloorCheckpoint,battle:checkpoint}=restored;
    const battle=createTowerBattleAuthority({ownerId:owner,attemptId,mode,admittedRevision,now:clock(),checkpoint});
    active={battle,attemptId,mode,admittedRevision,receipt,settledFloor,begun,lastFloorCheckpoint};
  }
  async function persist(){
    if(!writeCheckpoint||!dirty)return;
    const record=active&&{version:1,owner,attemptId:active.attemptId,mode:active.mode,admittedRevision:active.admittedRevision,
      receipt:active.receipt,lastFloorCheckpoint:active.lastFloorCheckpoint,settledFloor:active.settledFloor,begun:active.begun,battle:active.battle.durableCheckpoint()};
    await writeCheckpoint(record);
    dirty=false;
  }
  const sequential=fn=>{const next=tail.then(fn);tail=next.catch(()=>{});return next;};
  async function start(payload,at){
    if(active)return {ok:true,clockProtocol:1,alreadyActive:true,frame:active.battle.snapshot()};
    const {mode,floor,party,expectedCheckpoint}=payload;
    if(!['regular','endless'].includes(mode)||!Number.isSafeInteger(floor)||floor<1||
       !Array.isArray(party)||!party.length||party.length>5||
       party.some(id=>typeof id!=='string'||!id||id.length>120)||new Set(party).size!==party.length||
       !checkpointOk(expectedCheckpoint))return publicError('bad-admission');
    const {save:row,progress}=await readTowerAdmissionSnapshot(db,owner);
    if(!row||row.updated_at!==expectedCheckpoint)return conflict('save-changed');
    const decoded=await saveAdapter.readCompatibleSave({envelope:row.envelope,savedAt:row.saved_at,checkpoint:row.updated_at});
    if(!decoded)return conflict('save-incompatible',428);
    const best=mode==='regular'?progress.regularBest:progress.endlessBest;
    const attemptId=crypto.randomUUID(),seed=crypto.getRandomValues(new Uint32Array(1))[0]||1;
    let battle;
    try{
      battle=createTowerBattleAuthority({ownerId:owner,attemptId,admittedRevision:row.updated_at,
        source:decoded.state,mode,floor,best,party,seed,now:at});
    }catch{return conflict('crew-unavailable-or-checkpoint-locked');}
    const admission=await admitTowerReceiptAttempt(db,{owner,attemptId,mode,runWeek:towerWeek(at),
      startFloor:floor,expectedCheckpoint},row);
    if(!admission.ok)return admission;
    active={battle,attemptId,mode,admittedRevision:row.updated_at,receipt:null,settledFloor:0,begun:false};
    dirty=true;
    return {ok:true,clockProtocol:1,frame:battle.snapshot()};
  }
  async function handle(action,payload){
    const at=clock();
    if(action==='progress'){
      const frame=active?.battle.snapshot()??null;
      const receipt=frame?.phase==='cleared'&&active.settledFloor===frame.floor?active.receipt:null;
      return {ok:true,clockProtocol:1,progress:await getTowerReceiptProgress(db,owner),frame,...(receipt?{receipt}:{})};
    }
    if(action==='start')return start(payload,at);
    if(!active||active.attemptId!==payload.attemptId)return conflict('no-active-tower');
    const {battle}=active,now=battle.snapshot();
    if(action==='ready'){
      if(active.begun&&['countdown','warning','combat'].includes(now.phase))
        return {ok:true,replayed:true,frame:now};
      if(now.phase!=='ready')return conflict('not-ready');
      active.begun=true;
      return {ok:true,frame:battle.ready(at)};
    }
    if(action==='frame'){
      try{
        const result=battle.frame({previousRev:payload.previousRev,orders:payload.orders,clockMode:payload.clockMode},at);
        if(!result.conflict&&result.frame.phase==='cleared'&&now.phase!=='cleared')dirty=true;
        return {ok:!result.conflict,...result};
      }catch{return publicError('bad-frame');}
    }
    if(action==='settle'){
      if(!checkpointOk(payload.expectedCheckpoint)||payload.floor!==now.floor)return publicError('bad-settlement');
      const result=await settleProvenTowerFloor(db,{battle,authenticatedOwner:owner,
        expectedCheckpoint:payload.expectedCheckpoint,rewardSecret,...saveAdapter});
      if(result.ok){active.receipt=result.receipt;active.settledFloor=now.floor;dirty=true;}
      return result;
    }
    if(action==='next'){
      if(now.phase==='ready'&&active.lastFloorCheckpoint===payload.settledCheckpoint)
        return {ok:true,replayed:true,frame:now};
      if(!active.receipt||active.settledFloor!==now.floor||active.receipt.checkpoint!==payload.settledCheckpoint)
        return conflict('floor-not-settled');
      const frame=battle.nextAfterSettlement({floor:active.receipt.floor},at);
      active.lastFloorCheckpoint=payload.settledCheckpoint;
      active.receipt=null;active.begun=false;dirty=true;
      if(frame.phase==='complete')active=null;
      return {ok:true,frame};
    }
    if(action==='leave'){
      if(now.phase==='cleared'&&active.settledFloor!==now.floor)return conflict('settle-clear-before-leaving');
      if((active.begun&&active.settledFloor!==now.floor)||now.phase==='wipe'){
        const result=await persistExit(db,{owner,attemptId:active.attemptId,battle,expectedCheckpoint:payload.expectedCheckpoint,at,saveAdapter});
        if(!result.ok)return result;
        active=null;dirty=true;return result;
      }
      const result=await closeTowerReceiptAttempt(db,{owner,attemptId:active.attemptId});
      if(result.ok){battle.leave(at);active=null;dirty=true;}
      return result;
    }
    return publicError('unknown-action');
  }
  return Object.freeze({call(action,payload={}){
    if(!payload||typeof payload!=='object'||Array.isArray(payload))return Promise.resolve(publicError('bad-input'));
    return sequential(async()=>{
      await persist(); // A transient storage failure must retry before another mutation.
      const out=await handle(action,payload);
      await persist(); // Never acknowledge a clear which only exists in actor memory.
      return out;
    });
  }});
}
