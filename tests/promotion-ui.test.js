import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,jobChoices,promotionRequirement} from '../src/data.js';
import {createGame,command} from '../src/sim.js';
import {skillRefundQuote} from '../src/skill-refund.js';
import {promotionUiGate} from '../src/promotion-ui.js';
import {promotionTrainingReadiness,setExpandedSkillTrainingAdmission} from '../src/skill-training.js';
test('full-refund promotion blocker is identical to command, leaves state unchanged',()=>{
 const s=createGame(83),c=s.characters[0];Object.assign(c,{job:'sniper',level:110,jobLevel:JOBS.sniper.jobLevelCap,skills:{double_strafe:4,true_sight:4},skillPointCarry:4});
 assert.equal(command(s,{type:'full-skill-refund',ids:[c.id],expected:skillRefundQuote(c).key}),null);
 const before=structuredClone(c),gate=promotionUiGate(c,true);
 assert.equal(gate.eligible,false);assert.equal(gate.blocker,'refund');assert.match(gate.hint,/refunded skill points/);
 assert.match(command(s,{type:'promote',ids:[c.id],job:'ranger'}),/refund/);
 assert.deepEqual(c,before);
});
test('all reachable advancement options still allow ordinary unspent points, while lower level, down, retreat, and incompatible early sessions are handled',()=>{
 let routes=0;
 for(const [id,data] of Object.entries(JOBS)){
  if(!jobChoices(id).length)continue;
  const req=promotionRequirement(id);
  const c={job:id,level:150,jobLevel:data.jobLevelCap,hp:100,status:'ready',skills:{}};
  assert.equal(promotionUiGate(c,true).eligible,true,id);
  assert.equal(promotionUiGate(c,false).eligible,true,id);
  assert.equal(promotionUiGate({...c,jobLevel:req.jobLevel-1},true).blocker,'levels',id);
  assert.equal(promotionUiGate({...c,hp:0},true).blocker,'down',id);
  assert.equal(promotionUiGate({...c,status:'down'},true).blocker,'down',id);
  assert.equal(promotionUiGate({...c,cast:{kind:'retreat'}},true).blocker,'retreat',id);
  if(id!=='novice'&&req.jobLevel<data.jobLevelCap){
    assert.equal(promotionUiGate({...c,jobLevel:req.jobLevel},false).blocker,'session',id);
    assert.equal(promotionUiGate({...c,jobLevel:req.jobLevel},true).eligible,true,id);
  }
  routes+=jobChoices(id).length;
 }
 assert.ok(routes>=40);
});
test('legacy catalog capacity is not an extra promotion restriction',()=>{
 try{
  setExpandedSkillTrainingAdmission(false);
  const c={job:'acolyte',level:60,jobLevel:50,hp:100,status:'ready',skills:{},skillPointCarry:0};
  assert.equal(promotionUiGate(c,true).eligible,true);
  assert.ok(['capacity','needs-training'].includes(promotionTrainingReadiness(c).status));
 }finally{setExpandedSkillTrainingAdmission(true);}
});
