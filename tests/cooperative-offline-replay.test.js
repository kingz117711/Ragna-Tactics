import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS} from '../src/data.js';
import {advance,advanceCooperatively,command,createGame,settleOffline,settleOfflineCooperatively} from '../src/sim.js';
for(const [kind,length] of [['offline',53.3],['active tab',41.7]]){
 test(kind+' fallback exactly matches the same uninterrupted replay and rewards',async()=>{
  const start=createGame(186);
  for(const c of start.characters){
   c.job='swordsman';c.level=40;c.jobLevel=Math.min(JOBS[c.job].jobLevelCap,20);
   c.skills={bash:5};c.activeSkills=['bash'];c.activeSkill='bash';
  }
  assert.equal(command(start,{type:'deploy',ids:[start.characters[0].id],mapId:'meadow'}),null);
  const a=structuredClone(start),b=structuredClone(start),progressA=[],progressB=[];
  if(kind==='offline'){
   assert.deepEqual(await settleOfflineCooperatively(b,length,{onProgress:x=>progressB.push(x)}),settleOffline(a,length,{onProgress:x=>progressA.push(x)}));
  }else{
   const opts={activeTabCatchup:true,effects:false};
   advance(a,length,{...opts,onProgress:x=>progressA.push(x)});
   await advanceCooperatively(b,length,{...opts,onProgress:x=>progressB.push(x)});
  }
  assert.deepEqual(b,a);
  assert.deepEqual(progressB,progressA);
  assert.ok(progressB.length>10);
  assert.equal(start.time,0,'the original checkpoint is unchanged');
 });
}
