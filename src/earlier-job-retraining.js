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
 if(!c||c.mapId||c.hp<=0||c.status==='down'||c.cast||stage===c.job||stage==='novice'||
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
