import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,tick,stats,gainExp} from '../src/sim.js';
import {promotionRequirement,selectedBuild,jobNeed,skillUnlockLevel,JOBS,skillPointsFor} from '../src/data.js';
import {autoSkillPlan,trainingError} from '../src/skill-training.js';
import {learnedBuildPreset,playerBuildGuide} from '../src/build-guides.js';
import {buildsFor} from '../src/skills-ui.js';

function fixture(job,jobLevel=70,seed=41){
 const parents=job==='warlock'?['mage','wizard','highWizard','warlock']:['acolyte','monk','champion','sura'];
 const buildId=job==='warlock'?'wl-tetra':'sura-tank';
 const g=createGame(seed),c=g.characters[0],run=(x)=>{let e=command(g,{...x,ids:[c.id]});assert.equal(e,null,x.type);};
 c.level=120;for(const parent of parents){c.jobLevel=promotionRequirement(c.job).jobLevel;run({type:'promote',job:parent});}
 c.jobLevel=jobLevel;
 run({type:'build',buildId});
 const p=autoSkillPlan(c);
 if(p.steps.length)run({type:'skill-auto-apply',expected:p.key});
 return {g,c,run,buildId,p};
}
function battle(f, reapply=true,mapId='magma-2f'){
 const {g,c,run,buildId}=f;
 if(reapply){
   const preset=learnedBuildPreset(c,buildsFor(c.job).find(build=>build.id===buildId));
   run({type:'skill-preset',skills:preset.active});
   run({type:'skill-buff-preset',buffs:preset.buffs});
   if(preset.buffs.length)run({type:'skill-buff-toggle',value:true});
 }
 c.hp=stats(c).hp;c.sp=stats(c).sp;
 run({type:'deploy',mapId});run({type:'tactic-config',key:'autoSkill',value:true});
 const cast={};const seen=new Set();
 for(let i=0;i<440;i++){
  tick(g,.2);
  for(const e of g.effects)if(e.castName?.casterId===c.id&&!seen.has(e.id)){seen.add(e.id);const n=e.castName.label;cast[n]=(cast[n]||0)+1;}
 }
 return {cast,kills:Object.values(g.collection.monsters).reduce((a,b)=>a+Number(b),0),hp:c.hp,sp:c.sp,slots:c.activeSkills,buffs:c.autoBuffs};
}

for(const job of ['warlock','sura']){
 for(const level of [1,5,15,30,50,60,70]){
  test(job+' legal checkpoint '+level,()=>{
   const f=fixture(job,level);
   assert.ok(skillPointsFor(f.c)>=0);
   for(const {id,before,after} of f.p.rows){
    assert.equal(f.c.skills[id],after);
    for(let r=before+1;r<=after;r++)assert.ok(skillUnlockLevel(id,r)<=level,id+':'+r);
   }
   if(job==='warlock'&&level===70){
    assert.equal(f.p.build.setup.length,4);
    assert.ok(f.c.skills.wl_tetra_vortex>=1);
    assert.ok(f.c.skills.wl_crimson_rock>=1);
    assert.ok(f.c.skills.wl_soul_expansion>=1);
    assert.equal(skillPointsFor(f.c),0);
    assert.ok(!f.c.activeSkills.includes('wl_tetra_vortex'),'do not replace curated slots without explicit reselect');
   }else if(job==='sura'&&level===70){
    assert.deepEqual(f.p.build.unavailable,[]);
    assert.equal(f.c.skills.sr_rising_dragon,5);
    assert.equal(f.c.skills.gate_of_hell,7);
    assert.equal(f.c.skills.tiger_knuckle,5);
    assert.equal(skillPointsFor(f.c),0);
    assert.ok(f.c.activeSkills.includes('gate_of_hell'));
   }
  });
 }
 test(job+' auto training enabled through actual Job EXP to cap',()=>{
  const f=fixture(job,1);
  f.run({type:'skill-auto-enable',expected:autoSkillPlan(f.c).key});
  for(let i=1;i<JOBS[job].jobLevelCap;i++)gainExp(f.g,f.c,0,jobNeed(f.c.jobLevel,f.c.job));
  const goals=autoSkillPlan(f.c).build.goals;
  assert.equal(skillPointsFor(f.c),0);
  if(job==='warlock')assert.ok(f.c.skills.wl_tetra_vortex>0);
  else assert.ok(goals.filter(g=>g.rank<=1).every(({id,rank})=>f.c.skills[id]>=rank));
 });
 for(const seed of [41,5095])test(job+' casts the real selected preset in Nogg 2F seed '+seed,()=>{
  const result=battle(fixture(job,70,seed),true);
  const expected=job==='warlock'?['Summon Fire Ball','Summon Water Ball','Summon Lightning Ball','Summon Stone','Tetra Vortex','Crimson Rock','Soul Expansion']:['Rising Dragon','Gate of Hell','Tiger Knuckle Fist'];
  assert.ok(result.kills>0,JSON.stringify(result));
  assert.ok(expected.every(k=>result.cast[k]>0),JSON.stringify(result));
 });
}
test('inherited prerequisites allow a trained Tetra 10 and fully spend the Warlock budget',()=>{
 const g=createGame(41),c=g.characters[0];
 const run=x=>assert.equal(command(g,{...x,ids:[c.id]}),null,x.type+' '+(x.skillId??''));
 const guide=playerBuildGuide('warlock',selectedBuild('warlock','wl-tetra'));
 c.level=120;
 for(const job of ['mage','wizard','highWizard','warlock']){
  c.jobLevel=promotionRequirement(c.job).jobLevel;
  run({type:'promote',job});
  if(job==='warlock'){c.jobLevel=70;break;}
  c.jobLevel=JOBS[job].jobLevelCap;
  for(const {id,rank} of guide.training){
   for(let r=c.skills[id]??0;r<rank && !trainingError(c,id);r++)run({type:'skill-learn',skillId:id});
  }
 }
 run({type:'build',buildId:'wl-tetra'});
 run({type:'skill-auto-apply',expected:autoSkillPlan(c).key});
 assert.equal(c.skills.wl_tetra_vortex,10);
 assert.equal(skillPointsFor(c),0);
});
