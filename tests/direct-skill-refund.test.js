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
