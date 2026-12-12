import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,jobNeed,promotionRequirement,skillPointsFor} from '../src/data.js';
import {setExpandedSkillTrainingAdmission} from '../src/skill-training.js';
import {validCatchUpLedger,recordEarlyPromotion,selectCatchUp,applyCatchUpExperience,spendCatchUpPoint,catchUpTrainingError,applyCatchUpRank} from '../src/job-catch-up.js';

const empty=()=>({version:1,selected:null,stages:{}});
function early(){return recordEarlyPromotion(empty(),'gunslinger','rebellion',40);}
test('every early-promotable class records its own bounded deficit, without inventing points',()=>{
  const found=[];
  for(const [from,job] of Object.entries(JOBS)){
    const next=Object.entries(JOBS).find(([,j])=>j.parent===from)?.[0];
    if(!next||promotionRequirement(from).jobLevel>=job.jobLevelCap)continue;
    found.push(from);
    const level=promotionRequirement(from).jobLevel;
    const ledger=recordEarlyPromotion(empty(),from,next,level);
    assert.deepEqual(ledger.stages[from],{start:level,level,exp:0,points:0});
    assert.ok(validCatchUpLedger(next,ledger));
    assert.deepEqual(recordEarlyPromotion(empty(),from,next,job.jobLevelCap).stages,{});
  }
  assert.deepEqual(found.sort(),['swordsman','mage','archer','acolyte','merchant','thief','gunslinger','ninja','taekwon'].sort());
});
test('catch-up consumes XP once, earns bounded earlier-job points and returns cap overflow',()=>{
  const chosen=selectCatchUp('rebellion',early(),'gunslinger');
  const total=Array.from({length:10},(_,n)=>jobNeed(40+n,'gunslinger')).reduce((a,b)=>a+b,0);
  const result=applyCatchUpExperience('rebellion',chosen,total+123);
  assert.equal(result.earned,10);assert.equal(result.overflow,123);assert.equal(result.ledger.selected,null);
  assert.deepEqual(result.ledger.stages.gunslinger,{start:40,level:50,exp:0,points:10});
  assert.deepEqual(chosen.stages.gunslinger,{start:40,level:40,exp:0,points:0});
  assert.equal(spendCatchUpPoint('rebellion',result.ledger,'gunslinger').stages.gunslinger.points,9);
});
test('split awards match bulk and selection can pause without losing progress',()=>{
  const chosen=selectCatchUp('rebellion',early(),'gunslinger');
  const amounts=[12,jobNeed(40,'gunslinger')-1,50,jobNeed(41,'gunslinger')];
  let ledger=chosen,overflow=0;
  for(const amount of amounts){let next=applyCatchUpExperience('rebellion',ledger,amount);ledger=next.ledger;overflow+=next.overflow;}
  const bulk=applyCatchUpExperience('rebellion',chosen,amounts.reduce((a,b)=>a+b,0));
  assert.deepEqual(ledger,bulk.ledger);assert.equal(overflow,bulk.overflow);
  let paused=selectCatchUp('rebellion',ledger,null);
  let next=applyCatchUpExperience('rebellion',paused,987);
  assert.equal(next.overflow,987);assert.deepEqual(next.ledger,paused);
});
test('rejects invented points, invalid ancestors, capped selected stages and illegal promotions',()=>{
  const x=early();x.stages.gunslinger.points=1;
  assert.equal(validCatchUpLedger('rebellion',x),false);
  assert.equal(validCatchUpLedger('knight',early()),false);
  assert.equal(validCatchUpLedger('rebellion',{version:1,selected:'gunslinger',stages:{gunslinger:null}}),false);
  assert.throws(()=>selectCatchUp('rebellion',early(),'swordsman'));
  assert.throws(()=>recordEarlyPromotion(empty(),'gunslinger','rebellion',39));
  assert.throws(()=>recordEarlyPromotion(empty(),'gunslinger','knight',40));
  assert.throws(()=>spendCatchUpPoint('rebellion',early(),'gunslinger'));
  assert.throws(()=>applyCatchUpExperience('rebellion',early(),-1));
});


test('earlier-job ranks consume only earned earlier points and preserve the current-job pool',()=>{
  let ledger=selectCatchUp('rebellion',early(),'gunslinger');
  ledger=applyCatchUpExperience('rebellion',ledger,jobNeed(40,'gunslinger')+jobNeed(41,'gunslinger')).ledger;
  const c={job:'rebellion',jobLevel:3,status:'idle',skills:{gunslinger_pistol:1,gun_chain_action:3,gunslinger_rapid:5,gunslinger_desperado:7},skillPointCarry:16,jobCatchUp:ledger};
  const before=skillPointsFor(c);
  assert.equal(catchUpTrainingError(c,'gunslinger','gunslinger_desperado'),null);
  const trained=applyCatchUpRank(c,'gunslinger','gunslinger_desperado');
  assert.equal(trained.skills.gunslinger_desperado,8);
  assert.equal(trained.jobCatchUp.stages.gunslinger.points,1);
  assert.equal(skillPointsFor(trained),before);
  assert.equal(c.skills.gunslinger_desperado,7);assert.equal(c.jobCatchUp.stages.gunslinger.points,2);
  const legacy={...c};delete legacy.skillPointCarry;
  assert.equal(skillPointsFor(applyCatchUpRank(legacy,'gunslinger','gunslinger_desperado')),skillPointsFor(legacy));
  assert.match(catchUpTrainingError(trained,'gunslinger','gunslinger_desperado'),/Job Lv. 46/);
  assert.match(catchUpTrainingError(c,'gunslinger','rl_fire_dance'),/owned/);
  assert.match(catchUpTrainingError({...c,skills:{...c.skills,gunslinger_rapid:4}},'gunslinger','gunslinger_desperado'),/needs/);
  assert.throws(()=>applyCatchUpRank({...c,status:'down'},'gunslinger','gun_coin'),/Recover/);
});

test('catch-up ranks cannot bypass cloud admission or an active refund',()=>{
  let ledger=selectCatchUp('rebellion',early(),'gunslinger');
  ledger=applyCatchUpExperience('rebellion',ledger,jobNeed(40,'gunslinger')).ledger;
  const c={job:'rebellion',jobLevel:1,status:'idle',skills:{},skillPointCarry:0,jobCatchUp:ledger};
  assert.match(catchUpTrainingError({...c,skillRefundJob:'rebellion'},'gunslinger','gun_coin'),/refunded/);
  let merchant=recordEarlyPromotion(empty(),'merchant','blacksmith',40);
  merchant=selectCatchUp('blacksmith',merchant,'merchant');
  merchant=applyCatchUpExperience('blacksmith',merchant,jobNeed(40,'merchant')).ledger;
  const blacksmith={job:'blacksmith',jobLevel:1,status:'idle',skills:{pushcart:1},skillPointCarry:1,jobCatchUp:merchant};
  try{
    setExpandedSkillTrainingAdmission(false);
    assert.match(catchUpTrainingError(blacksmith,'merchant','pushcart'),/compatible cloud/);
  }finally{setExpandedSkillTrainingAdmission(true);}
});

test('prototype recovers a real early-promoted revolver build without resetting or spending Rebellion points',async()=>{
  const {createGame,command,gainExp}=await import('../src/sim.js');
  const {autoSkillPlan}=await import('../src/skill-training.js');
  const {planCatchUpRanks}=await import('../src/job-catch-up.js');
  const s=createGame(18),c=s.characters[0];c.level=99;c.jobLevel=10;
  assert.equal(command(s,{type:'promote',ids:[c.id],job:'gunslinger'}),null);
  assert.equal(command(s,{type:'build',ids:[c.id],buildId:'gun-pistol'}),null);
  assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:autoSkillPlan(c).key}),null);
  while(c.jobLevel<40)gainExp(s,c,0,jobNeed(c.jobLevel,c.job)-c.jobExp);
  const promotedSkills={...c.skills};
  let ledger=recordEarlyPromotion(null,'gunslinger','rebellion',c.jobLevel);
  assert.equal(command(s,{type:'promote',ids:[c.id],job:'rebellion'}),null);
  c.jobCatchUp=selectCatchUp(c.job,ledger,'gunslinger');
  const currentPoints=skillPointsFor(c),initial=structuredClone(c);
  for(let level=40;level<50;level++){
    const earned=applyCatchUpExperience(c.job,c.jobCatchUp,jobNeed(level,'gunslinger'));
    c.jobCatchUp=earned.ledger;assert.equal(earned.overflow,0);
    const quote=planCatchUpRanks(c,'gunslinger','gun-pistol');
    for(const id of quote.steps)Object.assign(c,applyCatchUpRank(c,'gunslinger',id));
    assert.equal(skillPointsFor(c),currentPoints);
  }
  for(const [id,rank] of Object.entries(promotedSkills))assert.ok(c.skills[id]>=rank,id);
  assert.equal(c.skills.gunslinger_desperado,10);assert.equal(c.skills.gunslinger_rapid,10);
  assert.equal(c.jobCatchUp.stages.gunslinger.points,0);
  // For this one build, a single bulk award planned at cap reaches the same
  // ranks; this does not prove bulk equivalence for every other build.
  const total=Array.from({length:10},(_,i)=>jobNeed(40+i,'gunslinger')).reduce((a,b)=>a+b,0);
  initial.jobCatchUp=applyCatchUpExperience(initial.job,initial.jobCatchUp,total).ledger;
  const quote=planCatchUpRanks(initial,'gunslinger','gun-pistol');
  for(const id of quote.steps)Object.assign(initial,applyCatchUpRank(initial,'gunslinger',id));
  assert.deepEqual(initial.skills,c.skills);
});

test('prototype stage planners preserve current points and match bulk for all early foundation presets in this fixture',async()=>{
  const {createGame,command,gainExp}=await import('../src/sim.js');
  const {classBuilds}=await import('../src/data.js');
  const {autoSkillPlan}=await import('../src/skill-training.js');
  const {planCatchUpRanks}=await import('../src/job-catch-up.js');
  let count=0;
  for(const job of ['swordsman','mage','archer','acolyte','merchant','thief','gunslinger','ninja','taekwon']){
    for(const build of classBuilds(job)){
      count++;
      const s=createGame(18),c=s.characters[0];c.level=99;c.jobLevel=10;
      assert.equal(command(s,{type:'promote',ids:[c.id],job}),null);
      assert.equal(command(s,{type:'build',ids:[c.id],buildId:build.id}),null);
      assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:autoSkillPlan(c).key}),null);
      while(c.jobLevel<40)gainExp(s,c,0,jobNeed(c.jobLevel,job)-c.jobExp);
      const next=Object.keys(JOBS).find(id=>JOBS[id].parent===job);
      const ledger=recordEarlyPromotion(null,job,next,c.jobLevel);
      assert.equal(command(s,{type:'promote',ids:[c.id],job:next}),null,`${job}/${build.id}`);
      c.jobCatchUp=selectCatchUp(next,ledger,job);
      const bulk=structuredClone(c),points=skillPointsFor(c),before={...c.skills};
      for(let level=40;level<50;level++){
        c.jobCatchUp=applyCatchUpExperience(next,c.jobCatchUp,jobNeed(level,job)).ledger;
        const quote=planCatchUpRanks(c,job,build.id);
        assert.equal(quote.key,planCatchUpRanks(c,job,build.id).key);
        for(const id of quote.steps)Object.assign(c,applyCatchUpRank(c,job,id));
        assert.equal(skillPointsFor(c),points,`${job}/${build.id} spent current points`);
      }
      const total=Array.from({length:10},(_,i)=>jobNeed(40+i,job)).reduce((a,b)=>a+b,0);
      bulk.jobCatchUp=applyCatchUpExperience(next,bulk.jobCatchUp,total).ledger;
      const quote=planCatchUpRanks(bulk,job,build.id);
      for(const id of quote.steps)Object.assign(bulk,applyCatchUpRank(bulk,job,id));
      assert.deepEqual(c.skills,bulk.skills,`${job}/${build.id} incremental/bulk`);
      for(const [id,rank] of Object.entries(before))assert.ok(c.skills[id]>=rank,`${job}/${build.id} lost ${id}`);
      assert.equal(c.jobCatchUp.stages[job].points,0,`${job}/${build.id} left a catch-up point`);
    }
  }
  assert.equal(count,25);
});
