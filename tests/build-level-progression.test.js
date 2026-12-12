import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,SKILLS,classBuilds,canLearnSkill,promotionRequirement,skillPointsFor,jobNeed,jobChoices} from '../src/data.js';
import {createGame,command,gainExp} from '../src/sim.js';
import {autoSkillPlan,trainingError,autoSkillEnabled,setExpandedSkillTrainingAdmission} from '../src/skill-training.js';
import {requiresExpandedSkillRank} from '../src/skill-rank-save-protocol.js';
import {stageBuildRoute} from '../src/class-stage-routes.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

const root=createGame(18);
function atStage(job){
  const s={...root,characters:structuredClone(root.characters),maps:{},journal:[],inventory:structuredClone(root.inventory)};
  const c=s.characters[0],path=[];
  for(let id=job;id&&id!=='novice';id=JOBS[id].parent)path.unshift(id);
  c.level=99;
  for(const id of path){
    c.jobLevel=promotionRequirement(c.job).jobLevel;
    const plan=autoSkillPlan(c);
    if(plan?.steps.length)assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
    assert.equal(command(s,{type:'promote',ids:[c.id],job:id}),null);
  }
  return {s,c};
}

for(const job of Object.keys(JOBS).filter(id=>classBuilds(id).length))test(job+' progresses each build without losing ranks or overspending',()=>{
  for(const build of classBuilds(job)){
    assert.ok(stageBuildRoute(job,build.id),`${job}/${build.id} lacks a stage plan`);
    const {s,c}=atStage(job);
    c.buildId=build.id;
    for(let level=1;level<=JOBS[job].jobLevelCap;level++){
      c.jobLevel=level;
      const before={...c.skills},points=skillPointsFor(c),plan=autoSkillPlan(c);
      assert.ok(plan,`${job}/${build.id} level ${level} has no plan`);
      assert.deepEqual(c.skills,before,'preview must not mutate skills');
      assert.ok(plan.steps.length<=points,`${job}/${build.id} level ${level} overspends`);
      const again=autoSkillPlan(c);
      assert.equal(plan.key,again.key,'unchanged state must produce same plan');
      for(const id of plan.steps){
        assert.ok(SKILLS[id]&&canLearnSkill(job,id),`${job}/${build.id}: ${id}`);
        const err=trainingError(c,id);
        assert.equal(err,null,`${job}/${build.id} level ${level}: ${id}: ${err}`);
        assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:id}),null);
      }
      assert.equal(skillPointsFor(c),points-plan.steps.length,`${job}/${build.id} level ${level} budget`);
      for(const [id,rank] of Object.entries(before))assert.ok(c.skills[id]>=rank,`${job}/${build.id} lost ${id}`);
      for(const [id,rank] of Object.entries(c.skills))assert.ok(rank<=SKILLS[id].maxRank,`${job}/${build.id} over-max ${id}`);
      if(level>=promotionRequirement(job).jobLevel&&skillPointsFor(c)>0)
        assert.ok(autoSkillPlan(c).futureReserved>0,`${job}/${build.id} unexplained unspent points at level ${level}`);
    }
    assert.equal(skillPointsFor(c),0,`${job}/${build.id} cannot spend all points at cap`);
    const save=createGame(18);save.characters[0]=structuredClone(c);
    const loaded=decodeSave(encodeSave(save)).state.characters[0];
    assert.deepEqual(loaded.skills,c.skills,`${job}/${build.id} save changed skills`);
    assert.equal(skillPointsFor(loaded),0,`${job}/${build.id} save changed budget`);
  }
});

for(const job of Object.keys(JOBS).filter(id=>classBuilds(id).length))test(job+' auto-training follows its build on real job level gains',()=>{
  for(const build of classBuilds(job)){
    const {s,c}=atStage(job);c.buildId=build.id;
    const initial=autoSkillPlan(c);
    assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:initial.key}),null);
    assert.ok(autoSkillEnabled(c));
    while(c.jobLevel<JOBS[job].jobLevelCap){
      const before={...c.skills},next=c.jobLevel+1;
      const predicted=autoSkillPlan({...c,jobLevel:next});
      const expected={...before};
      for(const id of predicted.steps)expected[id]=(expected[id]||0)+1;
      gainExp(s,c,0,Math.max(0,jobNeed(c.jobLevel,c.job)-c.jobExp));
      assert.equal(c.jobLevel,next,`${job}/${build.id} failed to advance`);
      assert.deepEqual(c.skills,expected,`${job}/${build.id} level ${next} differed from preview`);
      assert.ok(autoSkillEnabled(c));
    }
    assert.equal(skillPointsFor(c),0,`${job}/${build.id} left points at cap`);
  }
});

test('all authored skill caps, mandatory prerequisites and build goals remain internally consistent',()=>{
  for(const [id,def] of Object.entries(SKILLS)){
    assert.equal(def.unlock.length,def.maxRank,`${id} unlock ladder`);
    assert.ok(def.unlock.every((level,i)=>Number.isInteger(level)&&level>=1&&(!i||level>=def.unlock[i-1])),`${id} unlock order`);
    for(const [pre,rank] of [...def.prereq,...(def.prereqAny??[])]){
      assert.ok(SKILLS[pre]&&Number.isInteger(rank)&&rank>0&&rank<=SKILLS[pre].maxRank,`${id} prerequisite ${pre}`);
    }
    for(const job of [def.job,...def.sharedJobs])for(const [pre] of def.prereq)
      assert.ok(canLearnSkill(job,pre),`${job} cannot learn ${pre} required by ${id}`);
  }
  const visit=(id,path)=>{
    assert.ok(!path.includes(id),`prerequisite cycle: ${[...path,id].join(' -> ')}`);
    for(const [pre] of SKILLS[id].prereq)visit(pre,[...path,id]);
  };
  for(const id of Object.keys(SKILLS))visit(id,[]);
  for(const job of Object.keys(JOBS))for(const build of classBuilds(job)){
    const route=stageBuildRoute(job,build.id);
    assert.ok(route,`${job}/${build.id} missing route`);
    for(const [id,rank] of route.goals??[])
      assert.ok(SKILLS[id]&&canLearnSkill(job,id)&&Number.isInteger(rank)&&rank>0&&rank<=SKILLS[id].maxRank,`${job}/${build.id} goal ${id} ${rank}`);
    for(const id of route.rotationSkills??[])
      assert.ok(SKILLS[id]&&canLearnSkill(job,id),`${job}/${build.id} rotation ${id}`);
  }
});

test('all builds respect a cloud reader that has not admitted expanded ranks',()=>{
  for(const job of Object.keys(JOBS).filter(id=>classBuilds(id).length))for(const build of classBuilds(job)){
    // Promote using the normal reader, then disable new-rank admission for
    // this character's current job. Existing ranks are grandfathered.
    const {s,c}=atStage(job);c.buildId=build.id;
    setExpandedSkillTrainingAdmission(false);
    try{
      for(let level=1;level<=JOBS[job].jobLevelCap;level++){
        c.jobLevel=level;
        const before={...c.skills},plan=autoSkillPlan(c);
        for(const id of plan.steps){
          const next=(c.skills[id]||0)+1;
          assert.equal(requiresExpandedSkillRank(id,next),false,`${job}/${build.id} ${id} ${next}`);
          assert.equal(trainingError(c,id),null);
          assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:id}),null);
        }
        for(const [id,rank] of Object.entries(before))assert.ok(c.skills[id]>=rank,`${job}/${build.id} lost ${id}`);
      }
    }finally{setExpandedSkillTrainingAdmission(true);}
  }
});

test('bulk job XP and individual job levels train the same build for every class preset',()=>{
  for(const job of Object.keys(JOBS).filter(id=>classBuilds(id).length))for(const build of classBuilds(job)){
    const first=atStage(job),second=atStage(job);
    for(const {s,c} of [first,second]){
      c.buildId=build.id;
      const plan=autoSkillPlan(c);
      assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:plan.key}),null);
    }
    let total=0;
    for(let level=1;level<JOBS[job].jobLevelCap;level++)total+=jobNeed(level,job);
    gainExp(first.s,first.c,0,total);
    while(second.c.jobLevel<JOBS[job].jobLevelCap)
      gainExp(second.s,second.c,0,jobNeed(second.c.jobLevel,job)-second.c.jobExp);
    assert.equal(first.c.jobLevel,second.c.jobLevel,`${job}/${build.id} level`);
    assert.deepEqual(first.c.skills,second.c.skills,`${job}/${build.id} batch training`);
    assert.equal(skillPointsFor(first.c),skillPointsFor(second.c),`${job}/${build.id} budget`);
  }
});


test('authored matching presets and auto opt-in survive promotion across the roster',()=>{
  let checked=0;
  for(const job of Object.keys(JOBS))for(const [next] of jobChoices(job))for(const build of classBuilds(job)){
    if(!classBuilds(next).some(b=>b.id===build.id))continue;
    checked++;
    const {s,c}=atStage(job);c.level=99;c.jobLevel=promotionRequirement(job).jobLevel;
    assert.equal(command(s,{type:'build',ids:[c.id],buildId:build.id}),null);
    assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:autoSkillPlan(c).key}),null);
    const before={...c.skills};
    assert.equal(command(s,{type:'promote',ids:[c.id],job:next}),null,`${job}->${next}/${build.id}`);
    assert.equal(c.buildId,build.id,`${job}->${next}/${build.id} build`);
    assert.ok(autoSkillEnabled(c),`${job}->${next}/${build.id} training`);
    for(const [id,rank] of Object.entries(before))if(canLearnSkill(next,id))
      assert.ok((c.skills[id]||0)>=rank,`${job}->${next}/${build.id} lost ${id}`);
    const prior={...c.skills},predicted=autoSkillPlan({...c,jobLevel:2});
    gainExp(s,c,0,jobNeed(c.jobLevel,c.job)-c.jobExp);
    const expected={...prior};for(const id of predicted.steps)expected[id]=(expected[id]||0)+1;
    assert.deepEqual(c.skills,expected,`${job}->${next}/${build.id} next level`);
  }
  assert.ok(checked>0,'no matching promotion routes tested');
});

test('auto-training visibly holds points for a later build rank and spends them after unlock',()=>{
  const {s,c}=atStage('warlock');c.buildId='wizard-storm';
  assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:autoSkillPlan(c).key}),null);
  while(c.jobLevel<JOBS[c.job].jobLevelCap&&!autoSkillPlan(c).futureReserved)
    gainExp(s,c,0,jobNeed(c.jobLevel,c.job)-c.jobExp);
  const held=autoSkillPlan(c);
  assert.ok(held.futureReserved>0,'fixture should encounter a reserved point');
  assert.ok(skillPointsFor(c)>0);
  const before={...c.skills},heldAt=c.jobLevel;
  while(c.jobLevel<JOBS[c.job].jobLevelCap&&skillPointsFor(c)>0)
    gainExp(s,c,0,jobNeed(c.jobLevel,c.job)-c.jobExp);
  assert.ok(c.jobLevel>heldAt);assert.equal(skillPointsFor(c),0);
  for(const [id,rank] of Object.entries(before))assert.ok((c.skills[id]||0)>=rank);
});
