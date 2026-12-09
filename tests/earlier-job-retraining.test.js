import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command} from '../src/sim.js';
import {skillPointsFor} from '../src/data.js';
import {earlierJobRetrainingQuote,planEarlierJobRetraining} from '../src/earlier-job-retraining.js';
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
