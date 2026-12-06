import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,jobNeed,checkpointJobNeed,baseNeed,previousTempoBaseNeed,BASE_TEMPO_REVISION} from '../src/data.js';
import {createGame,gainExp} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

test('first jobs keep Job 1–20 thresholds, then increase toward an overall Job 40 budget',()=>{
  for(const [job,def] of Object.entries(JOBS)){
    if(def.tier==='first'){
      for(let l=1;l<20;l++)assert.equal(jobNeed(l,job),checkpointJobNeed(l,job));
      assert.equal(Array.from({length:39},(_,i)=>jobNeed(i+1,job)).reduce((a,b)=>a+b,0),880000);
      for(let l=20;l<50;l++)assert.ok(jobNeed(l,job)>jobNeed(l-1,job)*.98);
    }else{
      for(let l=1;l<50;l++)assert.equal(jobNeed(l,job),checkpointJobNeed(l,job));
    }
  }
  assert.ok(BASE_TEMPO_REVISION>0);
  assert.equal(baseNeed(50),previousTempoBaseNeed(50));
});

test('old saves keep Job progress percent and existing Base levels, early skills and promoted jobs',()=>{
  const state=createGame(41),[c,a]=state.characters;
  Object.assign(c,{job:'thief',level:38,jobLevel:32,exp:1000,jobExp:jobNeed(32,'thief')*.41});
  Object.assign(a,{job:'assassin',level:50,jobLevel:37,jobExp:jobNeed(37,'assassin')*.71});
  const first=JSON.parse(encodeSave(state,1000));
  assert.ok(Math.abs(first.state.characters[0].jobExp/checkpointJobNeed(32,'thief')-.41)<1e-10);
  const restored=decodeSave(JSON.stringify(first),1000).state;
  assert.deepEqual(restored.characters.map(x=>[x.job,x.level,x.jobLevel,x.exp,x.skills]),state.characters.map(x=>[x.job,x.level,x.jobLevel,x.exp,x.skills]));
  assert.deepEqual(restored.inventory,state.inventory);
  assert.ok(Math.abs(restored.characters[0].jobExp/jobNeed(32,'thief')-.41)<1e-10);
  assert.equal(restored.characters[1].jobExp,a.jobExp);
  const before=restored.characters[0].exp;
  gainExp(restored,restored.characters[0],0,jobNeed(32,'thief')*.60);
  assert.equal(restored.characters[0].jobLevel,33);
  assert.equal(restored.characters[0].exp,before);
});
