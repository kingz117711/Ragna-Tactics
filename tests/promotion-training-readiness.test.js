import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,stats} from '../src/sim.js';
import {skillCatalog,skillPointsFor} from '../src/data.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {promotionTrainingReadiness,setExpandedSkillTrainingAdmission,trainingError} from '../src/skill-training.js';

test('a real cap Acolyte with a legacy save can exhaust only the old catalog',()=>{
 try{
  setExpandedSkillTrainingAdmission(false);
  const s=createGame(31),c=s.characters[0];
  Object.assign(c,{level:60,jobLevel:10});
  c.hp=stats(c).hp;
  while(!trainingError(c,'basic_skill'))
   assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:'basic_skill'}),null);
  assert.equal(command(s,{type:'promote',job:'acolyte',ids:[c.id]}),null);
  c.jobLevel=50;
  for(;;){
   const legal=skillCatalog(c.job).find(([id])=>!trainingError(c,id));
   if(!legal)break;
   assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:legal[0]}),null);
  }
  const saved=decodeSave(encodeSave(s)).state.characters[0];
  assert.equal(skillPointsFor(saved),7);
  assert.deepEqual(promotionTrainingReadiness(saved),{points:7,spendable:0,unspendable:7,status:'capacity'});
  const before=structuredClone(saved);
  setExpandedSkillTrainingAdmission(true);
  assert.deepEqual(promotionTrainingReadiness(saved),{points:7,spendable:7,unspendable:0,status:'needs-training'});
  assert.deepEqual(saved,before,'the preview never spends or writes points');
  const restored=decodeSave(encodeSave(s)).state;
  const acolyte=restored.characters[0];
  for(let point=0;point<7;point++){
   const legal=skillCatalog(acolyte.job).find(([id])=>!trainingError(acolyte,id));
   assert.ok(legal,'Acolyte must be able to spend point '+(point+1));
   assert.equal(command(restored,{type:'skill-learn',ids:[acolyte.id],skillId:legal[0]}),null);
  }
  const trained=decodeSave(encodeSave(restored)).state.characters[0];
  assert.equal(skillPointsFor(trained),0);
  assert.equal(promotionTrainingReadiness(trained).status,'ready');
 }finally{setExpandedSkillTrainingAdmission(true);}
});

test('an empty budget is ready and a downed adventurer does not train by preview',()=>{
 const c=createGame(7).characters[0];
 Object.assign(c,{jobLevel:10,status:'down'});
 assert.equal(promotionTrainingReadiness(c).status,'down');
 c.status='ready';c.skills.basic_skill=9;
 assert.deepEqual(promotionTrainingReadiness(c),{points:0,spendable:0,unspendable:0,status:'ready'});
});
