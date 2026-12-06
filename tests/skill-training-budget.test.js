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
       assert.ok(c.skills[g.id]>=g.rank,job+' '+preset.id+' '+g.id);
     }
     assert.equal(before-skillPointsFor(c),plan.steps.length);
     assert.equal(autoSkillPlan(c).steps.length,0,'no automatic spending beyond the goal');
   }
 }
 assert.equal(found,185);
 assert.equal(jobs.length,57);
 assert.equal(covered,155);
 assert.equal(stageOnly,30);
});
test('Tetra preserves all four setup spheres and leaves final-stage points; premature Dragon Breath is not fabricated',()=>{
 const root=createGame(42),preset=classBuilds('warlock').find(x=>x.id==='wl-tetra');
 const {s,c}=pathTo(root,'warlock',preset,true);
 const quote=autoSkillPlan(c);apply(s,c,quote);
 assert.equal(c.skills.wl_tetra_vortex,5);
 for(const id of ['wl_summon_fire_ball','wl_summon_water_ball','wl_summon_lightning_ball','wl_summon_stone'])
   assert.ok(c.skills[id]>=1);
 assert.ok(skillPointsFor(c)>0);
 const knight={...c,job:'knight',buildId:'knight-dragon'};
 assert.equal(autoSkillPlan(knight),null);
 assert.ok(buildTrainingTargets(knight).unavailable.some(x=>x.name==='Dragon Breath'&&x.stage==='Rune Knight'));
});
