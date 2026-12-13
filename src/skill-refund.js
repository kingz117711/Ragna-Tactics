import {ownedRoster} from './tavern-save-protocol.js';
// Earned job pools stay separate after a full refund. Novice training is
// retained on promoted characters; a Novice can reset their own job.
import {JOBS} from './data.js';
import {SKILLS} from './skills-catalog.js';
import {jobChain} from './skillcore.js';
export const SKILL_REFUND_READER='skillRefundReader';
export const SKILL_REFUND_RELOAD='Reload the game before opening or syncing refunded skill points.';
const lineage=job=>jobChain(job,JOBS).slice().reverse().filter(id=>id!=='novice'||id===job);
const owner=(line,def)=>line.includes(def?.job)?def.job:line.find(id=>def?.sharedJobs?.includes(id));
export function catchUpFullyCompleted(c){
 const ledger=c?.jobCatchUp;
 if(!ledger)return true;
 return !!ledger.stages&&Object.entries(ledger.stages).every(([job,row])=>
   JOBS[job]&&row?.level===JOBS[job].jobLevelCap&&row.points===0);
}
export function skillRefundProgress(c){
  if(!c||c.skillRefundJob!==c.job||!Object.hasOwn(JOBS,c.job))return null;
  const line=lineage(c.job), staged=line.map(job=>({job,budget:job===c.job?c.jobLevel:JOBS[job].jobLevelCap,spent:0}));
  const byJob=new Map(staged.map(x=>[x.job,x]));
  for(const [id,rank] of Object.entries(c.skills??{})){
    const row=byJob.get(owner(line,SKILLS[id]));
    if(row)row.spent+=rank;
  }
  for(const row of staged)row.remaining=Math.max(0,row.budget-row.spent);
  return {stages:staged,stage:staged.find(row=>row.remaining>0)??null,
    total:staged.reduce((sum,row)=>sum+row.remaining,0),
    ownerOf:id=>owner(line,SKILLS[id])};
}
export function skillRefundQuote(c){
  if(!c||!catchUpFullyCompleted(c)||!Object.hasOwn(JOBS,c.job)||c.mapId||c.hp<=0||c.status==='down'||c.cast)return null;
  const previous=Object.entries(c.skills??{}).sort(([a],[b])=>a.localeCompare(b));
  if(!previous.some(([id])=>c.job==='novice'||SKILLS[id]?.job!=='novice'))return null;
  const kept=Object.fromEntries(previous.filter(([id])=>c.job!=='novice'&&SKILLS[id]?.job==='novice'));
  const refund=skillRefundProgress({...c,skills:kept,skillRefundJob:c.job});
  return {...refund,kept,key:JSON.stringify([c.id,c.job,c.jobLevel,c.skillPointCarry??null,c.skillRefundJob??null,previous])};
}
export const hasSkillRefund=state=>ownedRoster(state).some(c=>Object.hasOwn(c??{},'skillRefundJob'));
export function validSkillRefund(c){
  if(!Object.hasOwn(c??{},'skillRefundJob'))return true;
  if(c.skillRefundJob!==c.job||!Object.hasOwn(JOBS,c.job)||!Number.isSafeInteger(c.jobLevel)||c.jobLevel<1||c.jobLevel>JOBS[c.job].jobLevelCap)return false;
  const refund=skillRefundProgress(c);
  if(!refund?.stages.length)return false;
  let waiting=false;
  for(const row of refund.stages){
    if(!Number.isSafeInteger(row.spent)||row.spent<0||row.spent>row.budget||waiting&&row.spent>0)return false;
    if(row.remaining)waiting=true;
  }
  return true;
}
