import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,currentJobSkillResetQuote} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {JOBS,SKILLS,canLearnSkill,skillPointsFor} from '../src/data.js';
const empty=()=>Array(8).fill(null);
function fixture(){
 const s=createGame(),[c]=s.characters;
 const manual=empty();manual[0]='double_strafe';manual[5]='true_sight';
 Object.assign(c,{job:'sniper',level:90,jobLevel:50,skills:{double_strafe:4,improve_concentration:3,true_sight:4,wind_walk:2},
  buildId:null,skillPointCarry:7,activeSkills:['double_strafe','true_sight'],activeSkill:'double_strafe',manualHotbar:manual,
  autoBuffs:['improve_concentration','true_sight','wind_walk']});
 return {s,c,reset:(expected)=>command(s,{type:'current-job-skill-reset',ids:[c.id],expected})};
}
test('a reset refunds the paid current-job ranks and round-trips without touching inherited skill points',()=>{
 const {s,c,reset}=fixture();
 const quote=currentJobSkillResetQuote(c), points=skillPointsFor(c);
 assert.equal(quote.refunded,6);
 assert.equal(reset(quote.key),null);
 assert.equal(skillPointsFor(c),points+6);
 assert.equal(c.skillPointCarry,7);
 assert.deepEqual(c.skills,{double_strafe:4,improve_concentration:3});
 assert.deepEqual(c.autoBuffs,['improve_concentration']);
 assert.deepEqual(c.activeSkills,['double_strafe']);
 assert.equal(c.manualHotbar[0],'double_strafe');
 assert.equal(c.manualHotbar[5],null);
 const saved=decodeSave(encodeSave(s)).state.characters[0];
 assert.equal(skillPointsFor(saved),points+6);
 assert.deepEqual(saved.skills,c.skills);
});
test('mixed legacy credits cannot be silently deleted, and stale quotes cannot alter ranks',()=>{
 const {s,c,reset}=fixture(), original=currentJobSkillResetQuote(c);
 c.skillPointCarry=8;
 assert.equal(currentJobSkillResetQuote(c),null);
 assert.match(reset(original.key),/Review/);
 assert.equal(c.skills.true_sight,4);
 c.skillPointCarry=7;c.skills.true_sight=3;
 assert.match(reset(original.key),/Review/);
 const valid=currentJobSkillResetQuote(c);
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
 assert.match(reset(valid.key),/camp/);
});
test('all playable jobs preserve the exact spendable balance after a safe catalog-rank reset',()=>{
 const checked=[];
 for(const job of Object.keys(JOBS)){
  const id=Object.keys(SKILLS).find(id=>SKILLS[id].job===job&&canLearnSkill(job,id));
  if(!id)continue;
  const s=createGame(),[c]=s.characters;
  Object.assign(c,{job,level:150,jobLevel:20,skills:{[id]:1},buildId:null,activeSkills:[],activeSkill:null});
  const q=currentJobSkillResetQuote(c), before=skillPointsFor(c);
  assert.equal(q?.refunded,1,job);
  assert.equal(command(s,{type:'current-job-skill-reset',ids:[c.id],expected:q.key}),null,job);
  assert.equal(skillPointsFor(c),before+1,job);checked.push(job);
 }
 assert.equal(checked.length,Object.keys(JOBS).length);
});
