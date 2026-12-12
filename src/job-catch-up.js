// Pure accounting for optional earlier-job catch-up. This module is not yet
// connected to live XP, the skill trainer or saves: all three must use the
// same ledger before it is safe to enable the feature for players.
import {JOBS, jobNeed, promotionRequirement} from './data.js';

const own=(obj,key)=>Object.hasOwn(obj,key);
const parents=job=>{
  const result=[];
  for(let cursor=JOBS[job]?.parent;cursor;cursor=JOBS[cursor]?.parent)result.push(cursor);
  return result;
};
export function validCatchUpLedger(job,ledger){
  if(!JOBS[job]||!ledger||ledger.version!==1||!ledger.stages||typeof ledger.stages!=='object'||Array.isArray(ledger.stages))return false;
  const ancestors=parents(job),stages=ledger.stages;
  if(ledger.selected!==null&&(typeof ledger.selected!=='string'||!own(stages,ledger.selected)||!stages[ledger.selected]||stages[ledger.selected].level>=JOBS[ledger.selected]?.jobLevelCap))return false;
  for(const [id,row] of Object.entries(stages)){
    if(!ancestors.includes(id)||!row||typeof row!=='object'||Array.isArray(row))return false;
    const cap=JOBS[id].jobLevelCap,minimum=promotionRequirement(id).jobLevel;
    if(!Number.isSafeInteger(row.start)||row.start<minimum||row.start>=cap||
       !Number.isSafeInteger(row.level)||row.level<row.start||row.level>cap||
       !Number.isSafeInteger(row.points)||row.points<0||row.points>row.level-row.start||
       !Number.isFinite(row.exp)||row.exp<0||(row.level===cap?row.exp!==0:row.exp>=jobNeed(row.level,id)))return false;
  }
  return true;
}
export function recordEarlyPromotion(ledger,fromJob,toJob,level){
  if(!JOBS[fromJob]||JOBS[toJob]?.parent!==fromJob||!Number.isSafeInteger(level)||
     level<promotionRequirement(fromJob).jobLevel||level>JOBS[fromJob].jobLevelCap)throw new Error('Invalid promotion');
  const source=ledger??{version:1,selected:null,stages:{}};
  if(!validCatchUpLedger(fromJob,source))throw new Error('Invalid catch-up ledger');
  const result=structuredClone(source);
  if(level<JOBS[fromJob].jobLevelCap){
    if(own(result.stages,fromJob))throw new Error('Catch-up stage already exists');
    result.stages[fromJob]={start:level,level,exp:0,points:0};
  }
  return result;
}
export function selectCatchUp(job,ledger,stage){
  if(!validCatchUpLedger(job,ledger))throw new Error('Invalid catch-up ledger');
  if(stage!==null&&(!own(ledger.stages,stage)||ledger.stages[stage].level>=JOBS[stage].jobLevelCap))throw new Error('Catch-up stage unavailable');
  return {...ledger,selected:stage};
}
// Only selected earlier-job XP is consumed. At the cap, return overflow to
// the caller so the same award can resume the current job without duplication.
export function applyCatchUpExperience(job,ledger,amount){
  if(!validCatchUpLedger(job,ledger)||!Number.isFinite(amount)||amount<0)throw new Error('Invalid catch-up experience');
  if(!ledger.selected)return {ledger:structuredClone(ledger),overflow:amount,earned:0};
  const result=structuredClone(ledger),id=result.selected,row=result.stages[id],cap=JOBS[id].jobLevelCap;
  let remaining=amount,earned=0;
  while(row.level<cap){
    const needed=jobNeed(row.level,id)-row.exp;
    if(remaining<needed){row.exp+=remaining;remaining=0;break;}
    remaining-=needed;row.exp=0;row.level++;row.points++;earned++;
  }
  if(row.level===cap)result.selected=null;
  return {ledger:result,overflow:remaining,earned};
}
// Only the stage's own pool can pay for its ranks; integration must enforce
// skill ownership, prerequisites, unlock levels and reader admission separately.
export function spendCatchUpPoint(job,ledger,stage){
  if(!validCatchUpLedger(job,ledger)||!own(ledger.stages,stage)||ledger.stages[stage].points<1)throw new Error('No catch-up point for this stage');
  const result=structuredClone(ledger);result.stages[stage].points--;return result;
}
