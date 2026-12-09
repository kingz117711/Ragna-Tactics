import test from 'node:test';
import assert from 'node:assert/strict';
import {skillPointsFor} from '../src/data.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {availablePoints,command,createGame,statResetQuote} from '../src/sim.js';
import {setExpandedSkillTrainingAdmission} from '../src/skill-training.js';
import {orderedSkillRebuildQuote,orderedSkillRebuildStep} from '../src/earlier-job-retraining.js';

function fixture(){
 const state=createGame(42),c=state.characters[0];
 Object.assign(c,{job:'sniper',level:90,jobLevel:20,skillPointCarry:10,attributes:{dex:10},
  skills:{double_strafe:4,improve_concentration:3,beast_bane:3,true_sight:4,wind_walk:2},
  manualHotbar:['double_strafe','true_sight',null,null,null,null,null,null],
  activeSkill:'double_strafe',activeSkills:['double_strafe','true_sight'],autoBuffs:['true_sight','wind_walk'],
  autoSkillTraining:{job:'sniper',buildId:'hunter-falcon'}});
 const issue=(stages,expected)=>command(state,{type:'ordered-skill-rebuild',ids:[c.id],stages,expected});
 return {state,c,issue};
}
const archer={owls_eye:10,vultures_eye:10,double_strafe:10,arrow_shower:10,improve_concentration:10};
const hunter={beast_bane:10,falconry_mastery:1,blitz_beat:10,steel_crow:10,ankle_snare:5,skid_trap:5,land_mine:5,claymore_trap:4};

test('Archer is completed before Hunter, all inherited ranks stay in their job, and Sniper gets exactly 50 Archer + 50 Hunter + 20 Sniper',()=>{
 const {state,c,issue}=fixture();
 const before=structuredClone(c);
 const quote=orderedSkillRebuildQuote(c);
 assert.deepEqual(quote.stages.map(q=>[q.stage,q.budget]),[['archer',50],['hunter',50]]);
 assert.equal(quote.total,120);
 assert.equal(quote.available,20);
 assert.equal(orderedSkillRebuildStep(c,[]).stage.stage,'archer');
 assert.equal(orderedSkillRebuildStep(c,[]).remaining,120);
 assert.equal(orderedSkillRebuildStep(c,[hunter]),null);
 assert.equal(orderedSkillRebuildStep(c,[{...archer,double_strafe:9},hunter]),null);
 assert.equal(orderedSkillRebuildStep(c,[archer,{...hunter,beast_bane:9}]),null);
 const partial=orderedSkillRebuildStep(c,[archer]);
 assert.equal(partial.stage.stage,'hunter');
 assert.equal(partial.remaining,70);
 assert.match(issue([archer],partial.key),/all earlier job points/);
 assert.deepEqual(c,before);
 const plan=orderedSkillRebuildStep(c,[archer,hunter]);
 assert.ok(plan.ready);
 assert.equal(plan.remaining,20);
 assert.equal(issue([archer,hunter],plan.key),null);
 assert.deepEqual(c.skills,{...archer,...hunter});
 assert.deepEqual(c.activeSkills,['double_strafe']);
 assert.deepEqual(c.autoBuffs,[]);
 assert.equal(c.manualHotbar[0],'double_strafe');
 assert.equal(c.manualHotbar[1],null);
 assert.equal(c.autoSkillTraining,undefined);
 assert.equal(c.job,before.job);
 assert.equal(c.level,before.level);
 assert.equal(c.jobLevel,before.jobLevel);
 assert.equal(c.skillPointCarry,100);
 assert.deepEqual(c.attributes,before.attributes);
 assert.deepEqual(c.gear,before.gear);
 assert.equal(skillPointsFor(c),20);
 const saved=decodeSave(encodeSave(state)).state.characters[0];
 assert.equal(skillPointsFor(saved),20);
 assert.deepEqual(saved.skills,c.skills);
 assert.equal(availablePoints(saved),availablePoints(before));
 assert.match(command(state,{type:'skill-learn',ids:[c.id],skillId:'ac_owl'}),/earlier job is fully assigned/i);
 assert.equal(command(state,{type:'skill-learn',ids:[c.id],skillId:'true_sight'}),null);
 assert.equal(skillPointsFor(c),19);
 const again=orderedSkillRebuildStep(c,[archer,hunter]);
 assert.equal(issue([archer,hunter],again.key),null);
 assert.equal(skillPointsFor(c),20);
 assert.equal(c.skillPointCarry,100);
});

test('full earlier pools do not depend on previously trained ranks; stale confirmation changes nothing',()=>{
 const {c,issue}=fixture();
 const stages=[archer,hunter];
 const valid=orderedSkillRebuildStep(c,stages);
 c.jobLevel++;
 const newer=structuredClone(c);
 assert.match(issue(stages,valid.key),/Review|review/);
 assert.deepEqual(c,newer);
 c.skillPointCarry--;
 assert.equal(orderedSkillRebuildQuote(c).total,121);
 delete c.skills.beast_bane;
 c.skillPointCarry=7;
 assert.equal(orderedSkillRebuildQuote(c).total,121);
});

test('status reset restores all Base Level points without changing the skills or their Job Level balance',()=>{
 const {state,c}=fixture();
 const old=structuredClone(c.skills), before=skillPointsFor(c),quote=statResetQuote(c);
 assert.equal(command(state,{type:'stat-reset',ids:[c.id],expected:quote.key}),null);
 assert.equal(availablePoints(c),quote.available);
 assert.deepEqual(c.skills,old);
 assert.equal(skillPointsFor(c),before);
});

test('a restricted new expanded rank rejects the whole rebuild without changing either job',()=>{
 const state=createGame(12),c=state.characters[0];
 Object.assign(c,{job:'starGladiator',level:90,jobLevel:35,skillPointCarry:3,skills:{tk_kick:3,sg_nova:1}});
 const quote=orderedSkillRebuildQuote(c);
 const skills=Object.fromEntries(quote.stages[0].choices.map(({id,maxRank})=>[id,maxRank]));
 const amend=Object.keys(skills).find(id=>id==='tk_kick');
 skills[amend]--;
 const stages=[skills], plan=orderedSkillRebuildStep(c,stages);
 assert.ok(plan?.ready);
 const before=structuredClone(c),issue=()=>command(state,{type:'ordered-skill-rebuild',ids:[c.id],stages,expected:plan.key});
 setExpandedSkillTrainingAdmission(false);
 try{assert.match(issue(),/compatible cloud/);assert.deepEqual(c,before);}
 finally{setExpandedSkillTrainingAdmission(true);}
 assert.equal(issue(),null);
 assert.equal(skillPointsFor(c),35);
});

test('a natural full earlier pool retains existing training behavior until the player confirms a reset',()=>{
 const {state,c,issue}=fixture();
 c.skills={...archer,...hunter};
 c.skillPointCarry=100;
 assert.equal(command(state,{type:'skill-learn',ids:[c.id],skillId:'ac_owl'}),null);
 const next=orderedSkillRebuildStep(c,[archer,hunter]);
 assert.equal(issue([archer,hunter],next.key),null);
 const reopened=decodeSave(encodeSave(state)).state;
 const after=reopened.characters[0];
 assert.equal(after.skillResetJob,'sniper');
 assert.match(command(reopened,{type:'skill-learn',ids:[c.id],skillId:'ac_owl'}),/earlier job is fully assigned/i);
});
