// Diagnostic only: run an end-game preset from Novice through every promotion.
// Stage IDs are matched, or use an explicit foundation mapping; otherwise the
// stage default is used.
// This is an explicit approximation, not evidence of a designed full route.
import {JOBS,classBuilds,promotionRequirement,skillPointsFor,jobNeed} from '../src/data.js';
import {createGame,command,gainExp,setJobCatchUpAdmission} from '../src/sim.js';
import {autoSkillPlan,autoSkillEnabled,buildTrainingTargets} from '../src/skill-training.js';
import {foundationBuildId,stageBuildRoute} from '../src/class-stage-routes.js';

const mode=process.argv.includes('--catch-up')?'catch-up':process.argv.includes('--early')?'early':'cap';
setJobCatchUpAdmission(mode==='catch-up');
const root=createGame(18);
function run(job,build){
  const s={...root,characters:structuredClone(root.characters),maps:{},journal:[],inventory:structuredClone(root.inventory)};
  const c=s.characters[0],path=[];
  c.level=99;
  for(let id=job;id&&id!=='novice';id=JOBS[id].parent)path.unshift(id);
  const stages=[];
  function apply(type){
    const plan=autoSkillPlan(c);
    if(!plan)return;
    if(type==='skill-auto-apply'&&!plan.steps.length)return;
    const error=command(s,{type,ids:[c.id],expected:plan.key});
    if(error)throw new Error(`${job}/${build.id} ${c.job} ${type}: ${error}`);
  }
  function advance(target){
    while(c.jobLevel<target){
      const next=c.jobLevel+1;
      gainExp(s,c,0,Math.max(0,jobNeed(c.jobLevel,c.job)-c.jobExp));
      if(c.jobLevel!==next)throw new Error(`${job}/${build.id} ${c.job} failed to reach ${next}`);
    }
  }
  for(const next of [...path,null]){
    const stage=c.job;
    const stageId=foundationBuildId(job,stage,build.id);
    const requested=classBuilds(stage).find(b=>b.id===stageId);
    // Same-ID promotion may already preserve the build and opt-in; unmatched
    // promotion resets to the destination default and stops auto-training.
    // Select the matching or explicitly mapped preset and opt in at each stage.
    if(requested){
      const error=command(s,{type:'build',ids:[c.id],buildId:requested.id});
      if(error)throw new Error(`${stage}/${requested.id}: ${error}`);
    }
    const selected=c.buildId;
    const plan=autoSkillPlan(c);
    if(plan?.build.trainingOnly)apply('skill-auto-apply');
    else if(plan)apply('skill-auto-enable');
    const stop=next?(mode!=='cap'?promotionRequirement(stage).jobLevel:JOBS[stage].jobLevelCap):JOBS[stage].jobLevelCap;
    advance(stop);
    // Novice does not have persistent auto-training; handle its points once.
    if(!autoSkillEnabled(c))apply('skill-auto-apply');
    const goals=buildTrainingTargets(c)?.goals??[];
    const achieved=goals.map(g=>({id:g.id,target:g.rank,rank:c.skills[g.id]||0}));
    const missing=achieved.filter(g=>g.rank<g.target);
    stages.push({job:stage,build:selected,matched:!!requested,level:c.jobLevel,unspent:skillPointsFor(c),achieved,missing});
    if(next){
      const error=command(s,{type:'promote',ids:[c.id],job:next});
      if(error)throw new Error(`${stage}->${next}: ${error}`);
      // Complete the recorded track immediately after promotion, before
      // earning any XP on the new job. Never grant ranks or edit the ledger.
      if(mode==='catch-up'&&stop<JOBS[stage].jobLevelCap){
        const currentPoints=skillPointsFor(c);
        const selectError=command(s,{type:'job-catch-up-select',ids:[c.id],stage});
        if(selectError)throw new Error(`${job}/${build.id} ${stage}: ${selectError}`);
        for(let level=stop;level<JOBS[stage].jobLevelCap;level++){
          gainExp(s,c,0,jobNeed(level,stage));
          if(c.jobCatchUp.stages[stage].level!==level+1||c.jobLevel!==1||c.jobExp!==0||skillPointsFor(c)!==currentPoints)
            throw new Error(`${job}/${build.id} ${stage}: incorrect XP or point pool at ${level}`);
        }
        if(c.jobCatchUp.selected!==null)throw new Error(`${stage}: track still selected at cap`);
        stages.at(-1).catchUp=c.jobCatchUp.stages[stage];
      }
    }
  }
  const rotation=stageBuildRoute(job,build.id).rotationSkills??[];
  const missingRotation=rotation.filter(id=>!c.skills[id]);
  return {job,build:build.id,stages,missingRotation};
}
const routes=[];
for(const job of Object.keys(JOBS))for(const build of classBuilds(job))routes.push(run(job,build));
console.log(JSON.stringify({mode,routes},null,2));
