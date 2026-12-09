import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command} from '../src/sim.js';
import {JOBS,SKILLS,canLearnSkill,prereqMet,skillPointsFor} from '../src/data.js';
import {earlierJobRetrainingQuote,orderedSkillRebuildQuote,orderedSkillRebuildStep,planEarlierJobRetraining} from '../src/earlier-job-retraining.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {setExpandedSkillTrainingAdmission} from '../src/skill-training.js';

function archer(){
 const s=createGame(12),c=s.characters[0];
 Object.assign(c,{job:'sniper',level:90,jobLevel:45,buildId:null,skillPointCarry:7,
  skills:{double_strafe:4,improve_concentration:3},activeSkills:['double_strafe'],activeSkill:'double_strafe'});
 return {s,c};
}
test('an earlier class can preview a same-budget swap without transferring any points',()=>{
 const {s,c}=archer(), before=structuredClone(c);
 assert.equal(earlierJobRetrainingQuote(c,'archer')?.budget,7);
 const plan=planEarlierJobRetraining(c,'archer',{double_strafe:5,improve_concentration:2});
 assert.ok(plan);
 assert.deepEqual(c,before);
 assert.equal(skillPointsFor({...c,skills:plan.draft}),skillPointsFor(c));
 c.skills=plan.draft;
 const loaded=decodeSave(encodeSave(s)).state.characters[0];
 assert.equal(loaded.skillPointCarry,7);
 assert.deepEqual(loaded.skills,{double_strafe:5,improve_concentration:2});
 assert.equal(loaded.job,'sniper');
});
test('ambiguous legacy credit, in-field edits, foreign classes and bonus ranks are refused',()=>{
 const {c}=archer();
 assert.equal(planEarlierJobRetraining(c,'archer',{double_strafe:6,improve_concentration:2}),null);
 assert.equal(planEarlierJobRetraining(c,'archer',{double_strafe:6,bash:1}),null);
 assert.equal(earlierJobRetrainingQuote(c,'assassin'),null);
 c.skillPointCarry=6;
 assert.equal(earlierJobRetrainingQuote(c,'archer'),null);
 c.skillPointCarry=7;c.mapId='meadow';
 assert.equal(earlierJobRetrainingQuote(c,'archer'),null);
});
test('a swap cannot break a valid later-job prerequisite',()=>{
 const {c}=archer();
 Object.assign(c,{skillPointCarry:15,skills:{double_strafe:5,improve_concentration:10,focused_arrow_strike:1}});
 const before=structuredClone(c);
 assert.ok(earlierJobRetrainingQuote(c,'archer'));
 // Moving five ranks into Double Strafe would break Focused Arrow Strike.
 assert.equal(planEarlierJobRetraining(c,'archer',{double_strafe:10,improve_concentration:5}),null);
 assert.deepEqual(c,before);
});
test('confirmation is atomic, refuses stale requests, and cleans only removed skill slots',()=>{
 const {s,c}=archer();
 const ranks={double_strafe:7};
 c.autoBuffs=['improve_concentration'];
 c.skillTimers={improve_concentration:2,double_strafe:1};
 c.autoSkillTraining={job:'sniper',buildId:'hunter-falcon'};
 const plan=planEarlierJobRetraining(c,'archer',ranks), before=structuredClone(c);
 const issue=expected=>command(s,{type:'earlier-job-retrain',ids:[c.id],stage:'archer',ranks,expected});
 assert.ok(plan);
 assert.match(issue('forged'),/Review/);
 assert.deepEqual(c,before);
 assert.equal(issue(plan.key),null);
 assert.deepEqual(c.skills,ranks);
 assert.deepEqual(c.activeSkills,['double_strafe']);
 assert.deepEqual(c.autoBuffs,[]);
 assert.deepEqual(c.skillTimers,{double_strafe:1});
 assert.equal(c.autoSkillTraining,undefined);
 assert.equal(c.job,before.job);
 assert.equal(skillPointsFor(c),skillPointsFor(before));
 assert.match(issue(plan.key),/Review/);
});
test('the compatibility gate rejects a new extended rank before changing any older skill',()=>{
 const s=createGame(12),c=s.characters[0];
 Object.assign(c,{job:'starGladiator',level:90,jobLevel:35,buildId:null,skillPointCarry:3,
  skills:{tk_kick:3},activeSkills:['tk_kick'],activeSkill:'tk_kick'});
 const ranks={tk_kick:2,tk_kihop:1}, plan=planEarlierJobRetraining(c,'taekwon',ranks), before=structuredClone(c);
 assert.ok(plan);
 const issue=()=>command(s,{type:'earlier-job-retrain',ids:[c.id],stage:'taekwon',ranks,expected:plan.key});
 setExpandedSkillTrainingAdmission(false);
 try{ assert.match(issue(),/compatible cloud/);assert.deepEqual(c,before); }
 finally{setExpandedSkillTrainingAdmission(true);}
 assert.equal(issue(),null);
 assert.deepEqual(c.skills,ranks);
});
test('retraining cannot increase a retained legacy skill’s prerequisite gap',()=>{
 const {c}=archer();
 Object.assign(c,{skillPointCarry:14,skills:{double_strafe:5,improve_concentration:9,focused_arrow_strike:1}});
 assert.ok(earlierJobRetrainingQuote(c,'archer'));
 assert.equal(planEarlierJobRetraining(c,'archer',{double_strafe:6,improve_concentration:8}),null);
});

test('ordered rebuild exposes missing cross-job requirements without changing the saved build',()=>{
 const c={...createGame(123).characters[0],job:'highWizard',level:90,jobLevel:20,skills:{},skillPointCarry:0};
 const before=structuredClone(c);
 const mage={increase_sp_recovery:10,fire_bolt:10,cold_bolt:10,lightning_bolt:10,napalm_beat:10};
 const short=orderedSkillRebuildStep(c,[mage]);
 assert.equal(short.stage.stage,'wizard');
 assert.equal(short.capacity,40);
 assert.deepEqual(short.missingEarlier,{frost_diver:1,fire_ball:5});
 const wizard=orderedSkillRebuildStep({...c,job:'wizard',jobLevel:50},[mage]);
 assert.equal(wizard.ready,true);
 assert.equal(wizard.current.capacity,40);
 assert.deepEqual(wizard.current.missingEarlier,{frost_diver:1,fire_ball:5});
 const legal=orderedSkillRebuildStep(c,[{...mage,napalm_beat:9,frost_diver:1}]);
 assert.equal(legal.capacity,50);
 assert.deepEqual(legal.missingEarlier,{});
 assert.deepEqual(c,before);
});

test('every promoted lineage has a legal rebuild spending each earlier job budget',()=>{
 const seed=createGame(41).characters[0];
 for(const [job,def] of Object.entries(JOBS)){
  const c={...seed,job,level:150,jobLevel:def.jobLevelCap,skills:{},skillPointCarry:0};
  const quote=orderedSkillRebuildQuote(c);
  if(!quote)continue;
  const owner=new Map(quote.stages.flatMap(stage=>stage.choices.map(({id})=>[id,stage.stage])));
  const required={};
  const reserve=(id,rank)=>{
   if(!owner.has(id)||(required[id]??0)>=rank)return;
   required[id]=rank;
   for(const [key,need] of SKILLS[id].prereq)reserve(key,need);
  };
  for(const [id,skill] of Object.entries(SKILLS)){
   if((skill.job===job||skill.sharedJobs?.includes(job))&&canLearnSkill(job,id))
    for(const [key,need] of skill.prereq)reserve(key,need);
  }
  for(const stage of quote.stages)for(const {id} of stage.choices)for(const [key,need] of SKILLS[id].prereq){
   if(owner.get(key)!==stage.stage)reserve(key,need);
  }
  const choices=[];
  for(const stage of quote.stages){
   const plan=orderedSkillRebuildStep(c,choices);
   assert.ok(plan?.capacity>=stage.budget,`${job}: ${stage.stage} cannot spend its full budget`);
   const ranks={};
   for(let spent=0;spent<stage.budget;spent++){
    const legal=stage.choices.filter(x=>(ranks[x.id]??0)<x.maxRank&&prereqMet({...plan.draft,...ranks},SKILLS[x.id]));
    const row=legal.find(x=>(ranks[x.id]??0)<(required[x.id]??0))??legal[0];
    assert.ok(row,`${job}: ${stage.stage} got stuck at ${spent}`);
    ranks[row.id]=(ranks[row.id]??0)+1;
   }
   choices.push(ranks);
  }
  const done=orderedSkillRebuildStep(c,choices);
  assert.ok(done?.ready,job);
  assert.ok(done.current.capacity>=c.jobLevel,`${job}: cannot spend all its current job points`);
  assert.equal(skillPointsFor({...c,skills:done.draft,skillPointCarry:done.quote.carry}),c.jobLevel,job);
 }
});
