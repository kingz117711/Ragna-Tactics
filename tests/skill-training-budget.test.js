import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,SKILLS,skillPointsFor,canLearnSkill,classBuilds,jobChoices,promotionRequirement} from '../src/data.js';
import {createGame,command} from '../src/sim.js';
import {autoSkillPlan,buildTrainingTargets} from '../src/skill-training.js';

const jobs=['novice'];
for(const job of jobs)for(const [id] of jobChoices(job))if(!jobs.includes(id))jobs.push(id);
const pathFor=job=>{
  const path=[];
  for(let current=job;current;current=JOBS[current]?.parent)path.unshift(current);
  if(path[0]!=='novice')path.unshift('novice');
  return path;
};
function apply(s,c,plan){
  if(!plan?.steps.length)return;
  assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
}
function pathTo(root,job,preset,early){
  const s={...root,characters:structuredClone(root.characters),maps:{},journal:[],inventory:structuredClone(root.inventory)};
  const c=s.characters[0];c.level=99;
  for(const stage of pathFor(job)){
    if(c.job!==stage)assert.equal(command(s,{type:'promote',ids:[c.id],job:stage}),null);
    c.jobLevel=stage===job||!early?JOBS[stage].jobLevelCap:promotionRequirement(stage).jobLevel;
    if(stage===job||classBuilds(stage).some(p=>p.id===preset.id))c.buildId=preset.id;
    if(stage===job)return {s,c};
    apply(s,c,autoSkillPlan(c));
  }
}
test('all actual selectable core routes fit the existing points on earliest and cap promotion chains',()=>{
 const root=createGame(42);
 let found=0,covered=0,stageOnly=0;
 for(const job of jobs)for(const preset of classBuilds(job)){
   found++;
   for(const early of [true,false]){
     const {s,c}=pathTo(root,job,preset,early),before=skillPointsFor(c);
     const info=buildTrainingTargets(c),plan=autoSkillPlan(c);
     assert.ok(info,job+' '+preset.id);
     if(!plan){assert.equal(info.goals.length,0);assert.ok(info.unavailable.length);if(early)stageOnly++;continue;}
     if(early)covered++;
     apply(s,c,plan);
     for(const g of info.goals){
       assert.ok(canLearnSkill(job,g.id));assert.ok(g.rank>=1&&g.rank<=SKILLS[g.id].maxRank);
       if(!info.fullBudget)assert.ok(c.skills[g.id]>=g.rank,job+' '+preset.id+' '+g.id);
     }
     if(info.fullBudget){
       assert.equal(skillPointsFor(c),0,job+' '+preset.id+' exhausts the exact available budget');
       const knownStage=Object.keys(c.skills).filter(id=>SKILLS[id]?.job===job||SKILLS[id]?.sharedJobs?.includes(job));
       assert.ok(knownStage.length>=2,job+' trains a current-stage kit');
     }
     assert.equal(before-skillPointsFor(c),plan.steps.length);
     assert.equal(autoSkillPlan(c).steps.length,0,'no automatic spending beyond the goal');
   }
 }
 assert.equal(found,185);
 assert.equal(jobs.length,57);
 assert.equal(covered+stageOnly,found,'every preset must be classified');
 assert.ok(covered>=155,'do not regress the baseline authored coverage');
});
test('Tetra preserves all four setup spheres and spends the tested endgame budget; Knight gets no premature Dragon Breath',()=>{
 const root=createGame(42),preset=classBuilds('warlock').find(x=>x.id==='wl-tetra');
 const {s,c}=pathTo(root,'warlock',preset,true);
 const quote=autoSkillPlan(c);apply(s,c,quote);
 assert.equal(c.skills.wl_tetra_vortex,10,'the endgame Tetra path maxes its core spell');
 for(const id of ['wl_summon_fire_ball','wl_summon_water_ball','wl_summon_lightning_ball','wl_summon_stone'])
   assert.ok(c.skills[id]>=1);
 assert.equal(skillPointsFor(c),0);
 const knightPreset=classBuilds('knight').find(x=>x.id==='knight-dragon');
 const {c:knight}=pathTo(root,'knight',knightPreset,true);
 assert.ok(autoSkillPlan(knight).steps.includes('bowling_bash'));
 assert.ok(!buildTrainingTargets(knight).targets.includes('dragon_breath'));
 assert.ok(!autoSkillPlan(knight).steps.includes('dragon_breath'));
});
