import {skillRefundProgress} from './skill-refund.js';
import {requiresExpandedSkillRank} from './skill-rank-save-protocol.js';
import {presetTrainingPolicy} from './build-training-policy.js';
import {legacyTrainingPreset} from './skill-build-cards.js';
import {JOBS,SKILLS,canLearnSkill,skillCatalog,skillUnlockLevel,learnedRank,skillPointsFor,
  missingPrereqs,prereqMet,selectedBuild,inheritedSkillPointCredit,promotionRequirement} from './data.js';

// Headless balance fixtures evaluate the full catalog; player-facing runtimes
// install a session gate before accepting commands or running catch-up.
let allowExpandedSkillTraining=()=>true;
export function setExpandedSkillTrainingAdmission(readiness){
  allowExpandedSkillTraining=typeof readiness==='function'?readiness:()=>readiness===true;
}
export const mayTrainSkillRank = (id,rank)=>!requiresExpandedSkillRank(id,rank)||allowExpandedSkillTraining();
export const FIRST_JOB_TRAINING=5;
const isFirst = job => ['first','expanded'].includes(JOBS[job]?.tier);
const isSecond = job => ['second','expandedSecond'].includes(JOBS[job]?.tier);
const ownerMatches = (job,def) => def.job===job || def.sharedJobs?.includes(job);
export function firstJobFor(job){
  for(let cursor=job;cursor;cursor=JOBS[cursor]?.parent)if(isFirst(cursor))return cursor;
  return null;
}
export function firstJobTraining(c){
  const job=firstJobFor(c.job);
  return job?skillCatalog(c.job).reduce((n,[id,def])=>n+(ownerMatches(job,def)?learnedRank(c,id):0),0):0;
}
export function firstJobTrainingGate(c,id){
  const def=SKILLS[id],root=firstJobFor(c.job);
  if(!def||!root||learnedRank(c,id)>0||!isSecond(def.job))return null;
  const learned=firstJobTraining(c);
  return learned<FIRST_JOB_TRAINING?{job:root,learned,need:FIRST_JOB_TRAINING,label:JOBS[root].name}:null;
}
function refundsNextStageError(c,id,rank,refund){
  const stage=refund?.stage;
  if(!stage||stage.remaining!==1||stage.job===c.job)return null;
  const next=refund.stages[refund.stages.indexOf(stage)+1];
  if(!next||next.job===c.job&&c.jobLevel<JOBS[c.job].jobLevelCap)return null;
  const reachable={...c.skills,[id]:rank+1};
  const defs=skillCatalog(c.job).filter(([key])=>refund.ownerOf(key)===next.job);
  let changed;
  do{
    changed=false;
    for(const [key,def] of defs){
      if(c.job!=='champion'&&['champion_steel_body','champion_asura_mastery'].includes(key))continue;
      const max=def.unlock.filter((level,i)=>level<=next.budget&&mayTrainSkillRank(key,i+1)).length;
      if((reachable[key]??0)<max&&prereqMet(reachable,def)){reachable[key]=max;changed=true;}
    }
  }while(changed);
  if(defs.reduce((sum,[key])=>sum+(reachable[key]??0),0)>=next.budget)return null;
  const hints=[...new Set(defs.filter(([,def])=>!prereqMet(reachable,def))
    .flatMap(([,def])=>[...def.prereq,...(def.prereqAny??[])])
    .filter(([key,n])=>refund.ownerOf(key)===stage.job&&(reachable[key]??0)<n)
    .map(([key,n])=>SKILLS[key].name+' Lv. '+n))];
  return 'This would leave '+JOBS[next.job].name+' unable to spend its points.'+
    (hints.length?' Check '+hints.join(' or ')+' before finishing '+JOBS[stage.job].name+'.':' Review your '+JOBS[stage.job].name+' prerequisites.');
}
export function trainingError(c,id){
  const def=SKILLS[id];
  if(!def||!canLearnSkill(c.job,id))return 'Choose a skill from this class line.';
  if(c.job!=='champion'&&['champion_steel_body','champion_asura_mastery'].includes(id))return 'Train this specialization while you are a Champion.';
  if(!ownerMatches(c.job,def)&&c.skillResetJob===c.job)return 'This earlier job is fully assigned. These points are for '+JOBS[c.job].name+' skills.';
  const refund=skillRefundProgress(c),stage=refund?.stage;
  if(refund&&(!stage||refund.ownerOf(id)!==stage.job))
    return stage?'Spend the remaining '+stage.remaining+' '+JOBS[stage.job].name+' skill points first.':'No skill points left: earn more job levels.';
  const rank=learnedRank(c,id);
  if(c.status==='down')return 'Recover this adventurer before training skills.';
  if(rank>=def.maxRank)return def.name+' is already at its highest rank.';
  if(!mayTrainSkillRank(id,rank+1))return 'Connect to a compatible cloud save to train this skill rank.';
  const first=firstJobTrainingGate(c,id);
  if(first)return def.name+' needs '+first.need+' trained '+first.label+' ranks first ('+first.learned+'/'+first.need+').';
  const missing=missingPrereqs(c.skills,def);
  if(missing.length)return def.name+' needs '+missing.join(', ')+' first.';
  const level=skillUnlockLevel(id,rank+1);
  if((stage?.budget??c.jobLevel)<level)return def.name+' rank '+(rank+1)+' unlocks at Job Lv. '+level+'.';
  if(skillPointsFor(c)<1)return 'No skill points left: earn more job levels.';
  return refundsNextStageError(c,id,rank,refund);
}

// Check whether a real character can finish the current budget without
// prescribing their build. Ranks and prerequisite satisfaction only increase,
// so a closure over legal steps is enough; this never spends real points.
export function promotionTrainingReadiness(c){
  const points=skillPointsFor(c);
  if(!points)return {points:0,spendable:0,unspendable:0,status:'ready'};
  if(c.status==='down')return {points,spendable:0,unspendable:points,status:'down'};
  const draft={...c,skills:{...c.skills},skillPointCarry:Number.isInteger(c.skillPointCarry)?c.skillPointCarry:inheritedSkillPointCredit(c)};
  const ids=skillCatalog(c.job).map(([id])=>id);
  let spendable=0;
  while(spendable<points){
    const id=ids.find(id=>!trainingError(draft,id));
    if(!id)break;
    draft.skills[id]=learnedRank(draft,id)+1;
    spendable++;
  }
  const unspendable=points-spendable;
  return {points,spendable,unspendable,status:unspendable?'capacity':'needs-training'};
}

export function buildTrainingTargets(c){
  const legacy=legacyTrainingPreset(c.job,c.skillTrainingPreset);
  if(legacy){
    const policy=presetTrainingPolicy(c.job,legacy);
    // Novice cards advertise opposite priorities, not the generic three-rank
    // starter cap. They both use only Basic Skill and First Aid.
    const goals=c.job==='novice'?legacy.skillIds.map(id=>({
      id,rank:SKILLS[id].maxRank,priority:id===legacy.skillIds[0],core:true,
    })):policy.goals;
    return {id:legacy.id,name:legacy.name,trainingOnly:true,...policy,goals,targets:goals.map(x=>x.id)};
  }
  if(c.job==='novice')return {id:'novice-training',name:'Novice basics',targets:['basic_skill'],
    goals:[{id:'basic_skill',rank:9,core:true}],optional:[],unavailable:[]};
  const build=selectedBuild(c.job,c.buildId);
  if(!build)return null;
  const policy=presetTrainingPolicy(c.job,build);
  return {id:build.id,name:build.name,...policy,targets:policy.goals.map(x=>x.id)};
}

function planAllocation(c,reserved=[],ceilings=null){
  const build=buildTrainingTargets(c);
  if(!build?.targets.length||c.status==='down')return null;
  const draft={...c,skills:{...c.skills},skillPointCarry:Number.isInteger(c.skillPointCarry)?c.skillPointCarry:inheritedSkillPointCredit(c)};
  const start=skillPointsFor(c);
  const steps=[],rows=new Map(),byJob=new Map();
  const refund=skillRefundProgress(c);
  let pool=refund?.stage;
  const withinTarget=id=>!ceilings || learnedRank(draft,id)<(ceilings[id]??0);
  const legal=id=>withinTarget(id)&&!trainingError(draft,id);
  const root=firstJobFor(c.job);
  const basics=root?skillCatalog(c.job).filter(([,d])=>ownerMatches(root,d)).map(([id])=>id):[];
  const foundation=[...new Set([...build.targets.filter(id=>basics.includes(id)),
    ...basics.filter(id=>learnedRank(c,id)>0),...basics])];
  function nextAction(id,trail=new Set()){
    if(trail.has(id)||!canLearnSkill(c.job,id))return null;
    const def=SKILLS[id],rank=learnedRank(draft,id);
    const budget=refund?.stages.find(row=>row.job===refund.ownerOf(id))?.budget??draft.jobLevel;
    if(rank>=def.maxRank||!withinTarget(id)||budget<skillUnlockLevel(id,rank+1))return null;
    trail=new Set(trail).add(id);
    if(firstJobTrainingGate(draft,id)){
      for(const first of foundation){const action=nextAction(first,trail);if(action)return action;}
      return null;
    }
    for(const [pre,required] of def.prereq)if(learnedRank(draft,pre)<required)return nextAction(pre,trail);
    if(def.prereqAny&&!def.prereqAny.some(([pre,required])=>learnedRank(draft,pre)>=required)){
      const priority=id=>build.targets.includes(id)?build.targets.indexOf(id):9999;
      const ranked=[...def.prereqAny].sort(([a,ar],[b,br])=>
        (ar-learnedRank(draft,a))-(br-learnedRank(draft,b)) || priority(a)-priority(b));
      for(const [pre] of ranked){const action=nextAction(pre,trail);if(action)return action;}
      return null;
    }
    return legal(id)?id:null;
  }
  while(steps.length<start){
    pool=refund?skillRefundProgress(draft).stage:null;
    // Set up required mechanics, then train the authored practical ranks.
    // Fully authored stages can finish with remaining legal current-job ranks.
    // Unreviewed stages must not auto-spend into unrelated skills.
    const outstanding=build.goals.filter(g=>learnedRank(draft,g.id)<g.rank);
    const ordered=outstanding.sort((a,b)=>(Number(b.setup)||0)-(Number(a.setup)||0)||
      (Number(b.priority)||0)-(Number(a.priority)||0)||
      Math.min(1,learnedRank(draft,a.id))-Math.min(1,learnedRank(draft,b.id)));
    let choice=null;
    if(pool&&pool.job!==c.job){
      for(const [id,rank] of reserved){
        if(refund.ownerOf(id)!==pool.job||learnedRank(draft,id)>=rank)continue;
        choice=nextAction(id);if(choice)break;
      }
    }
    if(!choice)for(const {id} of ordered){choice=nextAction(id);if(choice)break;}
    if(!choice&&pool&&pool.job!==c.job){
      // Use the verified earlier-job guide before filling its remaining legal
      // ranks. The normal training gate still limits this to this exact pool.
      const earlier=buildTrainingTargets({...draft,job:pool.job,buildId:null,skillTrainingPreset:null});
      for(const {id,rank} of earlier?.goals??[]){
        if(learnedRank(draft,id)<rank){choice=nextAction(id);if(choice)break;}
      }
      if(!choice)choice=skillCatalog(c.job).find(([id])=>refund.ownerOf(id)===pool.job&&legal(id))?.[0]??null;
    }
    if(!choice&&build.fullBudget&&c.jobLevel>=promotionRequirement(c.job).jobLevel){
      // Preserve manual investments. A player can still finish with the
      // current job's other useful ranks if a recommended lane is already full.
      choice=build.targets.find(id=>ownerMatches(c.job,SKILLS[id])&&legal(id))??null;
      if(!choice&&build.ancestralFallback){
        const available=skillCatalog(c.job).map(([id])=>id);
        choice=[...new Set([...build.targets,...available])].find(legal)??null;
      }
    }
    if(!choice)break;
    const before=learnedRank(draft,choice);
    draft.skills[choice]=before+1;
    const previous=rows.get(choice);
    rows.set(choice,{id:choice,name:SKILLS[choice].name,before:previous?.before??before,after:before+1,prerequisite:!pool&&!build.targets.includes(choice)});
    if(pool)byJob.set(pool.job,(byJob.get(pool.job)??0)+1);
    steps.push(choice);
  }
  const key=JSON.stringify([c.id,c.job,build.id,c.jobLevel,start,c.skillPointCarry??null,c.skillRefundJob??null,
    Object.entries(c.skills??{}).sort(([a],[b])=>a.localeCompare(b)),steps]);
  return {build,steps,rows:[...rows.values()],byJob:[...byJob].map(([job,points])=>({job,points})),
    blockedEarlier:refund&&pool&&pool.job!==c.job&&steps.length<start?pool:null,start,remaining:start-steps.length,key};
}

// A rotation-focused card can omit prerequisites for spending a later pool
// (for example an elemental Ninja card doesn't list Kunai). Before spending
// refunded earlier points, use the ordinary build as a legal reference for
// only those cross-job prerequisites. The selected card still supplies the
// actual training goals; never spend its current pool on a different build.
function earlierTrainingPrerequisites(c,reference,refund){
  const ranks={...c.skills,...Object.fromEntries(reference.rows.map(row=>[row.id,row.after]))};
  const jobs=refund.stages.map(row=>row.job), needed=new Map();
  const prior=(id,job)=>jobs.includes(refund.ownerOf(id))&&jobs.indexOf(refund.ownerOf(id))<jobs.indexOf(job);
  for(const {id} of reference.rows){
    const job=refund.ownerOf(id),def=SKILLS[id];
    const required=[...def.prereq];
    const alternative=(def.prereqAny??[]).filter(([k,n])=>(ranks[k]??0)>=n)
      .sort(([a,an],[b,bn])=>Number(prior(a,job))-Number(prior(b,job))||
        Math.max(0,an-learnedRank(c,a))-Math.max(0,bn-learnedRank(c,b)))[0];
    if(alternative)required.push(alternative);
    for(const [key,n] of required){
      if(prior(key,job)&&(ranks[key]??0)>=n&&learnedRank(c,key)<n)needed.set(key,Math.max(n,needed.get(key)??0));
    }
  }
  return [...needed];
}
export function autoSkillPlan(c){
  let plan=planAllocation(c),refund=skillRefundProgress(c);
  if(plan&&!plan.build.trainingOnly&&!refund&&c.jobLevel<JOBS[c.job].jobLevelCap){
    // Preview the allocation this existing planner would choose at the
    // job cap, preserving all ranks already invested. Do not spend a point on
    // another rank if the cap plan needs it for a later unlock. This reserves
    // points only within the current job; it is not a promise that the authored
    // goals themselves are affordable or that another job's plan is complete.
    const future=planAllocation({...c,jobLevel:JOBS[c.job].jobLevelCap});
    if(future){
      const ceilings={...c.skills};
      for(const id of future.steps)ceilings[id]=(ceilings[id]||0)+1;
      const current=plan,limited=planAllocation(c,[],ceilings);
      if(limited){
        limited.futureReserved=Math.max(0,current.steps.length-limited.steps.length);
        plan=limited;
      }
    }
  }
  if(!plan?.build.trainingOnly||!refund?.stage||refund.stage.job===c.job)return plan;
  const cap=JOBS[c.job].jobLevelCap;
  // Test the same earlier choices at the current job's cap, even if the
  // character still has low current Job Lv. A legal point spent now should
  // not block skills that unlock later.
  const later=c.jobLevel===cap?c:{...c,jobLevel:cap};
  const checkpoint=later===c?plan:planAllocation(later);
  if(!checkpoint?.blockedEarlier)return plan;
  const reference=planAllocation({...later,skillTrainingPreset:null});
  if(!reference||reference.blockedEarlier)return plan;
  const reserved=earlierTrainingPrerequisites(c,reference,refund);
  if(!reserved.length)return plan;
  const retry=planAllocation(c,reserved);
  return retry&&!retry.blockedEarlier?retry:plan;
}

export function autoSkillEnabled(c){
  const current=buildTrainingTargets(c);
  return Boolean(current?.targets.length&&!current.trainingOnly&&c.autoSkillTraining?.job===c.job&&c.autoSkillTraining.buildId===current.id);
}
