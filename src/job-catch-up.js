// Accounting for optional earlier-job catch-up. Simulation integration is
// experimental and disabled by default until save/cloud/UI admission is ready.
import {JOBS,SKILLS,jobNeed,promotionRequirement,canLearnSkill,learnedRank,skillUnlockLevel,missingPrereqs,inheritedSkillPointCredit,selectedBuild} from './data.js';
import {skillRefundProgress} from './skill-refund.js';
import {firstJobTrainingGate,mayTrainSkillRank} from './skill-training.js';
import {presetTrainingPolicy} from './build-training-policy.js';

export const validJobCatchUpState=state=>Array.isArray(state?.characters)&&state.characters.every(c=>
  !Object.hasOwn(c??{},'jobCatchUp')||validCatchUpLedger(c.job,c.jobCatchUp)&&!Object.hasOwn(c,'skillRefundJob'));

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
    if(row.buildId!==undefined&&(typeof row.buildId!=='string'||selectedBuild(id,row.buildId)?.id!==row.buildId))return false;
    if(row.auto!==undefined&&(typeof row.auto!=='boolean'||row.auto&&!row.buildId))return false;
    if(!Number.isSafeInteger(row.start)||row.start<minimum||row.start>=cap||
       !Number.isSafeInteger(row.level)||row.level<row.start||row.level>cap||
       !Number.isSafeInteger(row.points)||row.points<0||row.points>row.level-row.start||
       !Number.isFinite(row.exp)||row.exp<0||(row.level===cap?row.exp!==0:row.exp>=jobNeed(row.level,id)))return false;
  }
  return true;
}
export function recordEarlyPromotion(ledger,fromJob,toJob,level,training=null){
  if(!JOBS[fromJob]||JOBS[toJob]?.parent!==fromJob||!Number.isSafeInteger(level)||
     level<promotionRequirement(fromJob).jobLevel||level>JOBS[fromJob].jobLevelCap)throw new Error('Invalid promotion');
  const source=ledger??{version:1,selected:null,stages:{}};
  if(!validCatchUpLedger(fromJob,source))throw new Error('Invalid catch-up ledger');
  const result=structuredClone(source);
  if(level<JOBS[fromJob].jobLevelCap){
    if(own(result.stages,fromJob))throw new Error('Catch-up stage already exists');
    result.stages[fromJob]={start:level,level,exp:0,points:0};
    if(training?.buildId&&selectedBuild(fromJob,training.buildId)?.id===training.buildId){
      result.stages[fromJob].buildId=training.buildId;
      result.stages[fromJob].auto=training.auto===true;
    }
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

// Check an earned earlier-job point independently from the current-job pool.
// Shared-owner skills are intentionally excluded until their ownership is
// explicitly represented by the live skill/refund model.
export function catchUpTrainingError(c,stage,id){
  const ledger=c?.jobCatchUp,def=SKILLS[id];
  if(!validCatchUpLedger(c?.job,ledger)||!own(ledger.stages,stage))return 'No earlier-job training for this class.';
  if(skillRefundProgress(c))return 'Finish rebuilding refunded skill points first.';
  if(c.status==='down')return 'Recover this adventurer before training skills.';
  if(!def||def.job!==stage||!canLearnSkill(c.job,id)||def.sharedJobs?.length)return 'Choose a skill owned by this earlier job.';
  const rank=learnedRank(c,id);
  if(rank>=def.maxRank)return def.name+' is already at its highest rank.';
  if(!mayTrainSkillRank(id,rank+1))return 'Connect to a compatible cloud save to train this skill rank.';
  const first=firstJobTrainingGate(c,id);
  if(first)return def.name+' needs '+first.need+' trained '+first.label+' ranks first ('+first.learned+'/'+first.need+').';
  const missing=missingPrereqs(c.skills,def);
  if(missing.length)return def.name+' needs '+missing.join(', ')+' first.';
  if(ledger.stages[stage].level<skillUnlockLevel(id,rank+1))return def.name+' rank '+(rank+1)+' unlocks at '+JOBS[stage].name+' Job Lv. '+skillUnlockLevel(id,rank+1)+'.';
  if(ledger.stages[stage].points<1)return 'No '+JOBS[stage].name+' catch-up points left.';
  return null;
}
// Returns a draft character and does not mutate input. The inherited credit
// increases alongside exactly one earlier-job rank so the current pool stays
// unchanged. Live integration must use the normal presentation/slot updates.
export function applyCatchUpRank(c,stage,id){
  const error=catchUpTrainingError(c,stage,id);
  if(error)throw new Error(error);
  const carry=Number.isInteger(c.skillPointCarry)?c.skillPointCarry:inheritedSkillPointCredit(c);
  return {...c,skills:{...c.skills,[id]:learnedRank(c,id)+1},skillPointCarry:carry+1,
    jobCatchUp:spendCatchUpPoint(c.job,c.jobCatchUp,stage)};
}

// Preview a former job's selected build without spending unrelated points.
// This is independent from the live auto-trainer and is not yet wired to it.
export function planCatchUpRanks(c,stage,buildId){
  if(!validCatchUpLedger(c?.job,c?.jobCatchUp)||!own(c.jobCatchUp.stages,stage))return null;
  const build=selectedBuild(stage,buildId);
  if(!build||build.id!==buildId)return null;
  const goals=presetTrainingPolicy(stage,build).goals;
  let draft={...c,skills:{...c.skills},jobCatchUp:structuredClone(c.jobCatchUp)};
  const steps=[];
  function nextAction(id,trail=new Set()){
    if(trail.has(id)||!SKILLS[id]||SKILLS[id].job!==stage)return null;
    const def=SKILLS[id],rank=learnedRank(draft,id);
    if(rank>=def.maxRank||skillUnlockLevel(id,rank+1)>draft.jobCatchUp.stages[stage].level)return null;
    const visited=new Set(trail).add(id);
    for(const [pre,required] of def.prereq)if(learnedRank(draft,pre)<required)return nextAction(pre,visited);
    if(def.prereqAny?.length&&!def.prereqAny.some(([pre,rank])=>learnedRank(draft,pre)>=rank)){
      for(const [pre] of def.prereqAny){const choice=nextAction(pre,visited);if(choice)return choice;}
      return null;
    }
    return catchUpTrainingError(draft,stage,id)?null:id;
  }
  while(draft.jobCatchUp.stages[stage].points>0){
    const ordered=goals.filter(g=>learnedRank(draft,g.id)<g.rank).sort((a,b)=>
      (Number(b.setup)||0)-(Number(a.setup)||0)||(Number(b.priority)||0)-(Number(a.priority)||0)||
      Math.min(1,learnedRank(draft,a.id))-Math.min(1,learnedRank(draft,b.id)));
    let choice=null;
    for(const goal of ordered){choice=nextAction(goal.id);if(choice)break;}
    if(!choice)break;
    draft=applyCatchUpRank(draft,stage,choice);steps.push(choice);
  }
  const key=JSON.stringify([c.id,c.job,c.jobLevel,stage,buildId,c.skillPointCarry??null,c.jobCatchUp,
    Object.entries(c.skills??{}).sort(([a],[b])=>a.localeCompare(b)),steps]);
  return {stage,buildId,steps,remaining:draft.jobCatchUp.stages[stage].points,key};
}
