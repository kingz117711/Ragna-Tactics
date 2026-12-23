import test from 'node:test';
import assert from 'node:assert/strict';
import {skillPointsFor} from '../src/data.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {command,createGame} from '../src/sim.js';
import {skillRefundQuote,skillRefundProgress,validSkillRefund} from '../src/skill-refund.js';
import {skillGate,skillRow} from '../src/skills-ui.js';

const archer={owls_eye:10,vultures_eye:10,double_strafe:10,arrow_shower:10,improve_concentration:10};
const hunter={beast_bane:10,falconry_mastery:1,blitz_beat:10,steel_crow:10,ankle_snare:5,skid_trap:5,land_mine:5,claymore_trap:4};
function fixture(){
  const state=createGame(83),c=state.characters[0];
  Object.assign(c,{job:'sniper',level:90,jobLevel:20,skillPointCarry:10,attributes:{dex:10},
    skills:{double_strafe:4,improve_concentration:3,beast_bane:3,true_sight:4,wind_walk:2},
    activeSkills:['double_strafe','true_sight'],activeSkill:'double_strafe',manualHotbar:['double_strafe',null,null,'true_sight',null,null,null,null],
    autoBuffs:['true_sight','wind_walk'],autoSkillTraining:{job:'sniper',buildId:'hunter-falcon'}});
  return {state,c,issue:(cmd)=>command(state,{ids:[c.id],...cmd})};
}
test('one confirmation refunds 120 at once; normal skill buttons spend 50 Archer, 50 Hunter, then 20 Sniper',()=>{
  const {state,c,issue}=fixture(),before=structuredClone(c);
  const q=skillRefundQuote(c);
  assert.deepEqual(q.stages.map(r=>r.budget),[50,50,20]);
  assert.deepEqual(c,before);
  assert.equal(issue({type:'full-skill-refund',expected:q.key}),null);
  assert.deepEqual(c.skills,{});
  assert.equal(skillPointsFor(c),120);
  assert.equal(c.job,before.job);
  assert.deepEqual(c.gear,before.gear);
  assert.deepEqual(c.attributes,before.attributes);
  assert.deepEqual(c.activeSkills,[]);
  assert.deepEqual(c.autoBuffs,[]);
  assert.ok(c.manualHotbar.every(x=>x===null));
  assert.ok(!c.autoSkillTraining);
  const learn=id=>issue({type:'skill-learn',skillId:id});
  assert.match(learn('beast_bane'),/50 Archer/);
  assert.match(learn('true_sight'),/50 Archer/);
  assert.equal(skillGate(c,'true_sight').canLearn,false);
  assert.match(skillRow(c,'true_sight'),/50 Archer/);
  for(const [id,n] of Object.entries(archer))for(let i=0;i<n;i++)assert.equal(learn(id),null,id);
  assert.equal(skillPointsFor(c),70);
  assert.equal(skillRefundProgress(c).stage.job,'hunter');
  assert.match(learn('true_sight'),/50 Hunter/);
  const loaded=decodeSave(encodeSave(state));assert.ok(loaded?.state);
  const resumed=loaded.state.characters[0];
  assert.equal(skillRefundProgress(resumed).stage.job,'hunter');
  assert.equal(skillPointsFor(resumed),70);
  const reLearn=id=>command(loaded.state,{type:'skill-learn',ids:[resumed.id],skillId:id});
  for(const [id,n] of Object.entries(hunter))for(let i=0;i<n;i++)assert.equal(reLearn(id),null,id);
  assert.equal(skillPointsFor(resumed),20);
  assert.equal(skillRefundProgress(resumed).stage.job,'sniper');
  assert.equal(reLearn('true_sight'),null);
  assert.equal(skillPointsFor(resumed),19);
  assert.equal(validSkillRefund(resumed),true);
});
test('stale, deployed and cross-stage saves do not mutate a working build',()=>{
  const {c,issue}=fixture(),q=skillRefundQuote(c);
  c.jobLevel++;
  const before=structuredClone(c);
  assert.match(issue({type:'full-skill-refund',expected:q.key}),/Review/);
  assert.deepEqual(c,before);
  c.mapId='prontera_field';
  assert.equal(skillRefundQuote(c),null);
  assert.equal(validSkillRefund({...c,skillRefundJob:'sniper',skills:{true_sight:1}}),false);
});

test('normal tree prevents a last Mage point from locking an earlier Wizard budget',()=>{
  const {state,c,issue}=fixture();
  Object.assign(c,{job:'highWizard',jobLevel:20,skills:{fire_bolt:4}});
  assert.equal(issue({type:'full-skill-refund',expected:skillRefundQuote(c).key}),null);
  const learn=skillId=>issue({type:'skill-learn',skillId});
  for(const [id,n] of Object.entries({increase_sp_recovery:10,fire_bolt:10,cold_bolt:10,lightning_bolt:10,napalm_beat:9}))
    for(let i=0;i<n;i++)assert.equal(learn(id),null,id);
  assert.match(learn('napalm_beat'),/Wizard unable.*Frost Diver/);
  assert.equal(skillRefundProgress(c).stage.remaining,1);
  assert.equal(learn('frost_diver'),null);
  assert.equal(skillRefundProgress(c).stage.job,'wizard');
});

test('Assassin Cross Katar Sweep can preview and apply refunded points through every job in order',async()=>{
  const {autoSkillPlan,trainingError}=await import('../src/skill-training.js');
  const {state,c,issue}=fixture();
  Object.assign(c,{job:'assassinCross',jobLevel:20,buildId:null,skills:{sonic_blow:6},activeSkills:['sonic_blow'],activeSkill:'sonic_blow'});
  assert.equal(issue({type:'full-skill-refund',expected:skillRefundQuote(c).key}),null);
  const before=structuredClone(c),plan=autoSkillPlan(c);
  assert.match(plan.build.name,/Assassin Cross Katar Sweep/);
  assert.deepEqual(plan.byJob.map(({job,points})=>[job,points]),[['thief',50],['assassin',50],['assassinCross',19]]);
  assert.deepEqual(c,before);
  const draft=structuredClone(before);
  for(const id of plan.steps){
    assert.equal(trainingError(draft,id),null,id);
    draft.skills[id]=(draft.skills[id]??0)+1;
  }
  assert.equal(issue({type:'skill-auto-apply',expected:plan.key}),null);
  assert.deepEqual(c.skills,draft.skills);
  assert.equal(skillPointsFor(c),1);
  assert.equal(c.autoSkillTraining,undefined);
  const reloaded=decodeSave(encodeSave(state)).state.characters[0];
  assert.equal(skillPointsFor(reloaded),1);
  assert.equal(skillRefundProgress(reloaded).stage.job,'assassinCross');
});

test('auto preview fills earlier Wizard pools and preserves locked current points until cap',async()=>{
  const {autoSkillPlan}=await import('../src/skill-training.js');
  const {state,c,issue}=fixture();
  Object.assign(c,{job:'highWizard',jobLevel:20,buildId:null,skills:{fire_bolt:4}});
  assert.equal(issue({type:'full-skill-refund',expected:skillRefundQuote(c).key}),null);
  const plan=autoSkillPlan(c);
  assert.deepEqual(plan.byJob.map(x=>[x.job,x.points]),[['mage',50],['wizard',50],['highWizard',16]]);
  assert.equal(plan.remaining,4,'later ranks are not unlocked at Job 20');
  assert.equal(issue({type:'skill-auto-apply',expected:plan.key}),null);
  assert.equal(validSkillRefund(c),true);
  assert.equal(skillPointsFor(c),4);
  const restored=decodeSave(encodeSave(state)).state, saved=restored.characters[0];
  assert.equal(skillPointsFor(saved),4,'unspent points survive a save');
  saved.jobLevel=50;
  const atCap=autoSkillPlan(saved);
  assert.deepEqual(atCap.byJob.map(x=>[x.job,x.points]),[['highWizard',34]]);
  assert.equal(command(restored,{type:'skill-auto-apply',ids:[saved.id],expected:atCap.key}),null);
  assert.equal(skillPointsFor(saved),0);
});

test('every selectable preset can finish its refunded earlier pools without skipping stages',async()=>{
  const {JOBS,classBuilds}=await import('../src/data.js');
  const {autoSkillPlan}=await import('../src/skill-training.js');
  let checked=0;
  for(const [job,def] of Object.entries(JOBS)){
    if(def.retired)continue;
    for(const preset of classBuilds(job)){
      const c={id:'refund-audit',job,jobLevel:Math.min(20,def.jobLevelCap),skillRefundJob:job,skills:{},hp:1,buildId:preset.id};
      const q=skillRefundProgress(c),p=autoSkillPlan(c);
      assert.ok(p,preset.id);
      const stages=q.stages.filter(r=>r.job!==job);
      assert.deepEqual(p.byJob.filter(r=>r.job!==job).map(r=>[r.job,r.points]),stages.map(r=>[r.job,r.budget]),preset.id);
      assert.ok(p.steps.length<=q.total,preset.id);
      checked++;
    }
  }
  assert.ok(checked>=180);
});
