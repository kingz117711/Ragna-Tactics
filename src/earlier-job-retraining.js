import {catchUpFullyCompleted} from './skill-refund.js';
// A full earlier-job reset cannot infer a new pool from older saves.
// Preview a same-budget retraining plan rather than minting transferable ranks.
import {JOBS,SKILLS,canLearnSkill,learnedRank,prereqMet,skillPointsFor,skillUnlockLevel,promotionRequirement} from './data.js';
import {chainOf} from './skills.js';

const entries=r=>Object.entries(r).sort(([a],[b])=>a.localeCompare(b));
const sum=r=>Object.values(r).reduce((n,v)=>n+v,0);
const gap=(skills,id,min)=>Math.max(0,min-(skills[id]??0));
const weakensPrereqs=(old,draft,def)=>
  def.prereq.some(([id,min])=>gap(draft,id,min)>gap(old,id,min))||
  (def.prereqAny?.length&&Math.min(...def.prereqAny.map(([id,min])=>gap(draft,id,min)))>
    Math.min(...def.prereqAny.map(([id,min])=>gap(old,id,min))));
function partition(c,stage){
 if(!c||!catchUpFullyCompleted(c)||c.mapId||c.hp<=0||c.status==='down'||c.cast||stage===c.job||stage==='novice'||
    !Object.hasOwn(JOBS,stage)||!chainOf(c.job).includes(stage)||!Number.isInteger(c.skillPointCarry))return null;
 const ids=Object.keys(c.skills??{});
 const isEarlier=id=>SKILLS[id]&&SKILLS[id].job!==c.job&&canLearnSkill(c.job,id);
 const previous={},kept={};
 for(const id of ids){
   const def=SKILLS[id],rank=learnedRank(c,id);
   if(!def||rank!==c.skills[id]||!rank||!canLearnSkill(c.job,id))return null;
   if(def.job===stage&&!def.sharedJobs?.length)previous[id]=rank;
   else kept[id]=rank;
 }
 // Older saves with mixed aggregate credit cannot prove this is a separate
 // stage investment. Preserve the working build in those cases.
 if(!Object.keys(previous).length||sum(Object.fromEntries(ids.filter(isEarlier).map(id=>[id,c.skills[id]])))!==c.skillPointCarry)return null;
 const level=Math.max(promotionRequirement(stage).jobLevel,...entries(previous).map(([id,rank])=>skillUnlockLevel(id,rank)));
 return {previous,kept,level,budget:sum(previous)};
}
export function earlierJobRetrainingQuote(c,stage){
 const p=partition(c,stage);
 if(!p)return null;
 const {previous,level,budget}=p;
 const choices=Object.entries(SKILLS).filter(([id,def])=>def.job===stage&&!def.sharedJobs?.length&&canLearnSkill(c.job,id))
  .map(([id,def])=>({id,name:def.name,maxRank:def.unlock.filter(v=>v<=level).length}))
  .filter(x=>x.maxRank>0);
 return {stage,previous,choices,budget,level};
}
export function planEarlierJobRetraining(c,stage,next){
 const p=partition(c,stage);
 if(!p||!next||typeof next!=='object'||Array.isArray(next))return null;
 const {previous,kept,level,budget}=p;
 if(sum(next)!==budget)return null;
 const draft={...kept};
 for(const [id,rank] of entries(next)){
   const def=SKILLS[id];
   if(!Object.hasOwn(SKILLS,id)||def.job!==stage||def.sharedJobs?.length||!canLearnSkill(c.job,id)
      ||!Number.isSafeInteger(rank)||rank<1||rank>def.maxRank||skillUnlockLevel(id,rank)>level) return null;
   draft[id]=rank;
 }
 const old=c.skills;
 // Retained ranks must keep every already satisfied prerequisite.
 // Existing legacy gaps do not become a license to create new broken ranks.
 if(Object.keys(next).some(id=>!prereqMet(draft,SKILLS[id]))||
    Object.keys(kept).some(id=>weakensPrereqs(old,draft,SKILLS[id])))return null;
 if(skillPointsFor({...c,skills:draft})!==skillPointsFor(c))return null;
 const changes=[...new Set([...Object.keys(previous),...Object.keys(next)])].sort()
  .filter(id=>(previous[id]??0)!==(next[id]??0)).map(id=>({id,from:previous[id]??0,to:next[id]??0}));
 if(!changes.length)return null;
 return {draft,stage,changes,budget,key:JSON.stringify([c.id,c.job,c.jobLevel,c.skillPointCarry,stage,entries(old),entries(next)])};
}

export const earlierJobRetrainingStages = c => c ? chainOf(c.job).map(id=>earlierJobRetrainingQuote(c,id)).filter(Boolean) : [];

// Full reset budgets follow completed job caps, not ranks previously saved.
const belongs=(id,def)=>def.job===id||def.sharedJobs?.includes(id);
const earlierLine=job=>chainOf(job).reverse().filter(id=>id!=='novice'&&id!==job);
function rebuildStage(job,stage,budget){
 return {stage,budget,choices:Object.entries(SKILLS).filter(([id,def])=>belongs(stage,def)&&canLearnSkill(job,id))
  .map(([id,def])=>({id,name:def.name,maxRank:def.unlock.filter(v=>v<=budget).length}))
  .filter(choice=>choice.maxRank>0)};
}
export function orderedSkillRebuildQuote(c){
 if(!c||!catchUpFullyCompleted(c)||c.mapId||c.hp<=0||c.status==='down'||c.cast)return null;
 const previous=earlierLine(c.job);
 if(!previous.length)return null;
 const fixed={};
 for(const [id,rank] of entries(c.skills??{})){
  const def=SKILLS[id];
  if(!def||!canLearnSkill(c.job,id)||rank!==learnedRank(c,id))return null;
  if(def.job==='novice')fixed[id]=rank;
 }
 const stages=previous.map(stage=>rebuildStage(c.job,stage,JOBS[stage].jobLevelCap));
 const inherited=stages.reduce((n,q)=>n+q.budget,0);
 return {stages,fixed,carry:inherited+sum(fixed),available:c.jobLevel,total:inherited+c.jobLevel,
  key:JSON.stringify([c.id,c.level,c.job,c.jobLevel,c.skillPointCarry??null,entries(c.skills??{})])};
}

function reachableStage(stage,skills){
 const possible={...skills};
 let changed;
 do {
  changed=false;
  for(const {id,maxRank} of stage.choices){
   if((possible[id]??0)<maxRank&&prereqMet(possible,SKILLS[id])){
    possible[id]=maxRank;changed=true;
   }
  }
 }while(changed);
 return possible;
}

function rebuildStageReadiness(stage,draft){
 const possible=reachableStage(stage,draft);
 const capacity=stage.choices.reduce((n,{id})=>n+Math.max(0,(possible[id]??0)-(draft[id]??0)),0);
 const missingEarlier={};
 if(capacity<stage.budget){
  const sameStage=new Set(stage.choices.map(({id})=>id));
  for(const {id,maxRank} of stage.choices){
   if((possible[id]??0)>=maxRank)continue;
   const skill=SKILLS[id];
   const needed=[...skill.prereq,...(skill.prereqAny?.length&&!skill.prereqAny.some(([key,rank])=>(possible[key]??0)>=rank)?skill.prereqAny:[])];
   for(const [key,rank] of needed){
    if(!sameStage.has(key)&&(possible[key]??0)<rank)missingEarlier[key]=Math.max(missingEarlier[key]??0,rank);
   }
  }
 }
 return {capacity,missingEarlier};
}

export function orderedSkillRebuildStep(c,choices){
 const quote=orderedSkillRebuildQuote(c);
 if(!quote||!Array.isArray(choices)||choices.length>quote.stages.length)return null;
 const draft={...quote.fixed};
 for(const [i,next] of choices.entries()){
  const stage=quote.stages[i];
  if(!next||typeof next!=='object'||Array.isArray(next))return null;
  const ranks=entries(next);
  if(ranks.some(([,rank])=>!Number.isSafeInteger(rank)||rank<1)||sum(next)!==stage.budget)return null;
  for(const [id,rank] of ranks){
   const rule=stage.choices.find(x=>x.id===id);
   if(!rule||rank>rule.maxRank||Object.hasOwn(draft,id))return null;
   draft[id]=rank;
  }
  if(Object.keys(next).some(id=>!prereqMet(draft,SKILLS[id])))return null;
 }
 const stage=quote.stages[choices.length]??null;
 const ready=!stage;
 const {capacity,missingEarlier}=stage?rebuildStageReadiness(stage,draft):{capacity:0,missingEarlier:{}};
 const current=ready?rebuildStageReadiness(rebuildStage(c.job,c.job,quote.available),draft):null;
 if(ready&&skillPointsFor({...c,skills:draft,skillPointCarry:quote.carry})!==quote.available)return null;
 return {quote,ready,draft,stage,capacity,missingEarlier,current,
  remaining:quote.total-choices.reduce((n,_,i)=>n+quote.stages[i].budget,0),
  key:JSON.stringify([quote.key,choices.map(entries)])};
}
