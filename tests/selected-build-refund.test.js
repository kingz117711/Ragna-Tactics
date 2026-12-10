import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,SKILLS,jobIsSelectable,classBuilds,skillCatalog,skillPointsFor} from '../src/data.js';
import {buildsFor,trainingSelectionForCard} from '../src/skill-build-cards.js';
import {autoSkillEnabled,autoSkillPlan,trainingError} from '../src/skill-training.js';
import {skillRefundProgress,skillRefundQuote,validSkillRefund} from '../src/skill-refund.js';
import {command,createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

const playable=Object.keys(JOBS).filter(jobIsSelectable);
function select(s,c,selection){
 const order=selection.skillTrainingPreset?{type:'skill-training-preset',presetId:selection.skillTrainingPreset}:
  {type:'build',buildId:selection.buildId};
 return command(s,{...order,ids:[c.id]});
}
function seed(job,jobLevel){
 const s=createGame(19),c=s.characters[0];
 const first=skillCatalog(job).find(([id,def])=>def.job!=='novice'||job==='novice');
 assert.ok(first,job);
 Object.assign(c,{job,level:99,jobLevel,buildId:classBuilds(job)[0]?.id??null,
  skills:{...(job!=='novice'?{basic_skill:9,first_aid:1}:{}),[first[0]]:1},activeSkills:[],activeSkill:null});
 return {s,c};
}
function preview(c,expected,label){
 const first=structuredClone(c), refund=skillRefundProgress(c);
 assert.ok(refund);
 const plan=autoSkillPlan(c);
 assert.ok(plan,label+' missing plan');
 assert.equal(plan.build.id,expected,label+' switched to a different training build');
 assert.deepEqual(c,first,label+' preview spent points');
 const draft=structuredClone(c);
 for(const id of plan.steps){
  const step=skillRefundProgress(draft).stage;
  assert.equal(refund.ownerOf(id),step?.job,label+'/'+id+' spent the wrong pool');
  assert.equal(trainingError(draft,id),null,label+'/'+id);
  draft.skills[id]=(draft.skills[id]??0)+1;
 }
 const progress=skillRefundProgress(draft);
 assert.equal(progress.total,plan.remaining,label);
 assert.equal(progress.total,skillPointsFor(draft),label);
 assert.ok(progress.stages.filter(row=>row.job!==c.job).every(row=>row.remaining===0),label+' left earlier pools unfinished');
 assert.ok(validSkillRefund(draft),label);
 return {plan,draft};
}
test('all selectable combat builds and visible cards can allocate immediately after reset at low and high job levels',()=>{
 let checks=0,cards=0,full=0;
 // Reuse a detached world: these commands only touch c1, logging and skill budgets.
 const s=createGame(19);
 for(const job of playable){
  const cat=skillCatalog(job).find(([,def])=>def.job!=='novice'||job==='novice');
  const options=[];
  for(const b of classBuilds(job))options.push({label:b.id,selection:{buildId:b.id},expected:b.id});
  for(const card of buildsFor(job)){
   const selection=trainingSelectionForCard(job,card);
   assert.ok(selection,job+'/'+card.id+' has no selectable training mode');
   options.push({label:'card:'+card.id,selection,expected:selection.skillTrainingPreset||selection.buildId});cards++;
  }
  if(job==='novice')options.push({label:'Novice basics',selection:null,expected:'novice-training'});
  const cap=JOBS[job].jobLevelCap;
  for(const {label,selection,expected} of options)for(const jobLevel of new Set([1,5,20,cap].map(n=>Math.min(n,cap)))){
   const c={...s.characters.at(-1),id:'c1',job,level:99,jobLevel,buildId:classBuilds(job)[0]?.id??null,
    skills:{...(job!=='novice'?{basic_skill:9,first_aid:1}:{}),[cat[0]]:1},activeSkills:[],activeSkill:null};
   s.characters[0]=c;
   if(selection)assert.equal(select(s,c,selection),null,job+'/'+label);
   const quote=skillRefundQuote(c);
   assert.ok(quote,job+'/'+label);
   assert.equal(command(s,{type:'full-skill-refund',expected:quote.key,ids:[c.id]}),null,job+'/'+label);
   const {plan,draft}=preview(c,expected,job+'/'+label+'@'+jobLevel);
   if(jobLevel===cap&&plan.steps.length){
    assert.equal(command(s,{type:'skill-auto-apply',expected:plan.key,ids:[c.id]}),null,job+'/'+label);
    assert.deepEqual(c.skills,draft.skills,job+'/'+label);
    assert.equal(skillPointsFor(c),plan.remaining,job+'/'+label);full++;
   }
   checks++;
  }
 }
 assert.equal(playable.length,57);
 assert.ok(cards>=218);
 assert.ok(checks>1500);
 assert.ok(full>=390);
});
test('old rotation card replaces the stale training target and survives reset and save without changing the combat ID',()=>{
 const {s,c}=seed('assassinCross',20),startCombat=c.buildId;
 const card=buildsFor(c.job).find(v=>v.id==='ac-soul'),other=buildsFor(c.job).find(v=>v.id==='ac-meteor');
 assert.equal(select(s,c,trainingSelectionForCard(c.job,card)),null);
 assert.equal(c.buildId,startCombat);
 assert.equal(command(s,{type:'full-skill-refund',ids:[c.id],expected:skillRefundQuote(c).key}),null);
 const plan=autoSkillPlan(c);
 assert.equal(plan.build.name,'Soul Destroyer');
 assert.equal(c.skillTrainingPreset,'ac-soul');
 assert.equal(autoSkillEnabled(c),false);
 assert.match(command(s,{type:'skill-auto-enable',expected:plan.key,ids:[c.id]}),/Apply once/);
 assert.equal(select(s,c,trainingSelectionForCard(c.job,other)),null);
 const snapshot=structuredClone(c);
 assert.match(command(s,{type:'skill-auto-apply',expected:plan.key,ids:[c.id]}),/changed/);
 assert.deepEqual(c,snapshot);
 const next=autoSkillPlan(c);
 assert.equal(next.build.name,'Meteor Cross');
 assert.notDeepEqual(plan.rows,next.rows);
 assert.equal(command(s,{type:'skill-auto-apply',expected:next.key,ids:[c.id]}),null);
 const restored=decodeSave(encodeSave(s)).state.characters[0];
 assert.equal(restored.buildId,startCombat);
 assert.equal(restored.skillTrainingPreset,'ac-meteor');
 assert.deepEqual(restored.skills,c.skills);
 assert.equal(select(s,c,{buildId:startCombat}),null);
 assert.equal(c.skillTrainingPreset,undefined);
});
test('a newly unlocked class cannot retain an old skill-only preset',()=>{
 const {s,c}=seed('swordsman',50);
 assert.equal(select(s,c,{skillTrainingPreset:'sword-guard'}),null);
 assert.equal(command(s,{type:'promote',ids:[c.id],job:'knight'}),null);
 assert.equal(c.skillTrainingPreset,undefined);
 assert.equal(select(s,c,{skillTrainingPreset:'ac-soul'}),'Choose a training preset for this job.');
});
test('early allocations reserve cross-job prerequisites needed at job cap',()=>{
 for(const [job,id] of [
  ['kagerou','ninja-shuriken'],['kagerou','ninja-element'],
  ['oboro','ninja-shuriken'],['oboro','ninja-element'],
  ['rebellion','gun-shotgun']
 ]){
  const {s,c}=seed(job,5);
  assert.equal(select(s,c,{skillTrainingPreset:id}),null);
  assert.equal(command(s,{type:'full-skill-refund',ids:[c.id],expected:skillRefundQuote(c).key}),null);
  const {draft}=preview(c,id,job+'/'+id+'@5');
  if(job==='rebellion')assert.ok(draft.skills.gunslinger_desperado>=1,id);
  else assert.ok(draft.skills.ninja_kunai>=5||draft.skills.nj_huuma>=5,id);
  const later={...draft,jobLevel:JOBS[job].jobLevelCap};
  assert.ok(validSkillRefund(later),job+'/'+id+' after reaching cap');
 }
});
test('Mage Frost Control and Sage Field Enchanter budget points for their advertised tools',()=>{
 for(const [job,buildId,id,rank] of [['mage','mage-control','fire_wall',10],['sage','sage-enchanter','cast_cancel',5]]){
  const {s,c}=seed(job,50);
  assert.equal(select(s,c,{buildId}),null);
  assert.equal(command(s,{type:'full-skill-refund',expected:skillRefundQuote(c).key,ids:[c.id]}),null);
  const {plan}=preview(c,buildId,job);
  assert.equal(command(s,{type:'skill-auto-apply',expected:plan.key,ids:[c.id]}),null);
  assert.equal(c.skills[id],rank);
  assert.equal(skillPointsFor(c),0);
 }
});
