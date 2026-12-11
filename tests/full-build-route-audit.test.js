import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {JOBS,classBuilds,promotionRequirement} from '../src/data.js';

for(const mode of ['cap','early'])test(`full-route diagnostic runs every preset with ${mode} promotion`,()=>{
  const args=['scripts/audit-full-build-routes.mjs',...(mode==='early'?['--early']:[])];
  const report=JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8',maxBuffer:8*1024*1024}));
  const expected=Object.keys(JOBS).flatMap(job=>classBuilds(job).map(build=>`${job}/${build.id}`));
  assert.equal(report.mode,mode);
  assert.deepEqual(report.routes.map(r=>`${r.job}/${r.build}`).sort(),expected.sort());
  for(const route of report.routes){
    assert.equal(route.stages[0].job,'novice');
    assert.equal(route.stages.at(-1).job,route.job);
    assert.equal(route.stages.at(-1).build,route.build);
    assert.equal(route.stages.at(-1).matched,true);
    for(const [index,stage] of route.stages.entries()){
      const isFinal=index===route.stages.length-1;
      assert.equal(stage.level,isFinal||mode==='cap'?JOBS[stage.job].jobLevelCap:promotionRequirement(stage.job).jobLevel);
      assert.ok(stage.unspent>=0);
      if(index>0)assert.equal(JOBS[stage.job].parent??'novice',route.stages[index-1].job);
      for(const goal of stage.missing)assert.ok(goal.rank<goal.target);
    }
  }
});
