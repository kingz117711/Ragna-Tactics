// Compare the same build trained incrementally versus applying all points at
// the job cap. This is a diagnostic, not permission to rewrite player ranks.
import {JOBS,classBuilds,promotionRequirement} from '../src/data.js';
import {createGame,command} from '../src/sim.js';
import {autoSkillPlan,buildTrainingTargets} from '../src/skill-training.js';
const root=createGame(18);
function stage(job){
  const s={...root,characters:structuredClone(root.characters),maps:{},journal:[],inventory:structuredClone(root.inventory)};
  const c=s.characters[0],path=[];
  for(let id=job;id&&id!=='novice';id=JOBS[id].parent)path.unshift(id);
  c.level=99;
  for(const id of path){
    c.jobLevel=promotionRequirement(c.job).jobLevel;
    const plan=autoSkillPlan(c);
    if(plan?.steps.length){
      const error=command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key});
      if(error)throw new Error(`${c.job}: ${error}`);
    }
    const error=command(s,{type:'promote',ids:[c.id],job:id});
    if(error)throw new Error(`${id}: ${error}`);
  }
  return {s,c};
}
function apply({s,c}){
  const plan=autoSkillPlan(c);
  if(plan?.steps.length){
    const error=command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key});
    if(error)throw new Error(`${c.job}/${c.buildId}: ${error}`);
  }
}
const differences=[], goalShortfalls=[];
let builds=0;
for(const job of Object.keys(JOBS))for(const build of classBuilds(job)){
  builds++;
  const incremental=stage(job),bulk=stage(job);
  incremental.c.buildId=bulk.c.buildId=build.id;
  for(let level=1;level<=JOBS[job].jobLevelCap;level++){
    incremental.c.jobLevel=level;apply(incremental);
  }
  bulk.c.jobLevel=JOBS[job].jobLevelCap;apply(bulk);
  const ids=[...new Set([...Object.keys(incremental.c.skills),...Object.keys(bulk.c.skills)])].sort();
  const changes=ids.filter(id=>(incremental.c.skills[id]||0)!==(bulk.c.skills[id]||0))
    .map(id=>({id,incremental:incremental.c.skills[id]||0,bulk:bulk.c.skills[id]||0}));
  if(changes.length)differences.push({job,build:build.id,changes});
  const goals=buildTrainingTargets(incremental.c)?.goals??[];
  const missing=goals.filter(g=>(incremental.c.skills[g.id]||0)<g.rank)
    .map(g=>({id:g.id,target:g.rank,incremental:incremental.c.skills[g.id]||0,bulk:bulk.c.skills[g.id]||0}));
  if(missing.length)goalShortfalls.push({job,build:build.id,missing});
}
console.log(JSON.stringify({jobs:Object.keys(JOBS).filter(job=>classBuilds(job).length).length,builds,differences,goalShortfalls},null,2));
