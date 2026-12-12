import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,gainExp,setJobCatchUpAdmission} from '../src/sim.js';
import {autoSkillPlan,autoSkillEnabled} from '../src/skill-training.js';
import {skillRefundQuote,skillRefundProgress} from '../src/skill-refund.js';
import {jobNeed,skillPointsFor} from '../src/data.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

function prepare({auto=true,buildId='gun-pistol'}={}){
 const s=createGame(18),c=s.characters[0];c.level=99;c.jobLevel=10;
 assert.equal(command(s,{type:'promote',ids:[c.id],job:'gunslinger'}),null);
 assert.equal(command(s,{type:'build',ids:[c.id],buildId}),null);
 if(auto)assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:autoSkillPlan(c).key}),null);
 while(c.jobLevel<40)gainExp(s,c,0,jobNeed(c.jobLevel,c.job)-c.jobExp);
 assert.equal(command(s,{type:'promote',ids:[c.id],job:'rebellion'}),null);
 return {s,c};
}
function withAdmission(fn){setJobCatchUpAdmission(true);try{return fn();}finally{setJobCatchUpAdmission(false);}}

test('catch-up runtime is unavailable by default',()=>{
 const s=createGame(),c=s.characters[0];
 assert.match(command(s,{type:'job-catch-up-select',ids:[c.id],stage:'gunslinger'}),/not available/);
});

test('rifle promotion keeps the explicit successor and the original training opt-in',()=>withAdmission(()=>{
 for(const auto of [true,false]){
  const {c}=prepare({auto,buildId:'gun-rifle'});
  assert.equal(c.buildId,'reb-rifle');
  assert.equal(autoSkillEnabled(c),auto);
  assert.equal(c.jobCatchUp.stages.gunslinger.buildId,'gun-rifle');
  assert.equal(c.jobCatchUp.stages.gunslinger.auto,auto);
 }
}));

test('experimental live promotion and XP preserve pools, gain skills per level, and handle overflow',()=>withAdmission(()=>{
 const {s,c}=prepare(),before={...c.skills},current=skillPointsFor(c);
 assert.equal(c.buildId,'reb-desperado');
 assert.deepEqual(c.jobCatchUp.stages.gunslinger,{start:40,level:40,exp:0,points:0,buildId:'gun-pistol',auto:true});
 assert.equal(command(s,{type:'job-catch-up-select',ids:[c.id],stage:'gunslinger'}),null);
 const total=Array.from({length:10},(_,i)=>jobNeed(40+i,'gunslinger')).reduce((a,b)=>a+b,0);
 const currentNeed=jobNeed(c.jobLevel,c.job);
 gainExp(s,c,0,total+currentNeed/2);
 assert.equal(c.jobCatchUp.selected,null);assert.equal(c.jobCatchUp.stages.gunslinger.level,50);
 assert.equal(c.jobCatchUp.stages.gunslinger.points,0);
 assert.equal(c.skills.gunslinger_desperado,10);assert.equal(c.skills.gunslinger_rapid,10);
 assert.equal(c.jobLevel,1);assert.equal(c.jobExp,currentNeed/2);assert.equal(skillPointsFor(c),current);
 gainExp(s,c,0,currentNeed/2);assert.equal(c.jobLevel,2);
 for(const [id,rank] of Object.entries(before))assert.ok(c.skills[id]>=rank,id);
 const loaded=decodeSave(encodeSave(s)).state.characters[0];
 assert.deepEqual(loaded.jobCatchUp,c.jobCatchUp);assert.deepEqual(loaded.skills,c.skills);
}));

test('experimental selected catch-up pauses current EXP and supports manual owned-point spending',()=>withAdmission(()=>{
 const {s,c}=prepare({auto:false});const current=skillPointsFor(c),oldExp=c.jobExp;
 assert.equal(c.jobCatchUp.stages.gunslinger.auto,false);
 assert.equal(command(s,{type:'job-catch-up-select',ids:[c.id],stage:'gunslinger'}),null);
 const need=jobNeed(40,'gunslinger');gainExp(s,c,0,need/2);
 assert.equal(c.jobExp,oldExp);assert.equal(c.jobCatchUp.stages.gunslinger.exp,need/2);
 assert.equal(command(s,{type:'job-catch-up-select',ids:[c.id],stage:null}),null);
 gainExp(s,c,0,1);assert.equal(c.jobExp,oldExp+1);
 assert.equal(command(s,{type:'job-catch-up-select',ids:[c.id],stage:'gunslinger'}),null);
 gainExp(s,c,0,need/2);assert.equal(c.jobCatchUp.stages.gunslinger.points,1);
 assert.match(command(s,{type:'job-catch-up-learn',ids:[c.id],stage:'gunslinger',skillId:'rl_fire_dance'}),/owned/);
 assert.equal(command(s,{type:'job-catch-up-learn',ids:[c.id],stage:'gunslinger',skillId:'gun_coin'}),null);
 assert.equal(c.jobCatchUp.stages.gunslinger.points,0);assert.equal(skillPointsFor(c),current);
 assert.match(command(s,{type:'full-skill-refund',ids:[c.id]}),/Finish earlier-job catch-up/);
}));

test('experimental invalid ledgers are rejected on load, not silently trusted',()=>withAdmission(()=>{
 const {s,c}=prepare();c.jobCatchUp.stages.gunslinger.points=99;
 assert.throws(()=>decodeSave(encodeSave(s)));
}));

test('experimental live XP gives the same training for bulk and incremental awards and survives mid-track reload',()=>withAdmission(()=>{
 const one=prepare(),many=prepare();
 for(const x of [one,many])assert.equal(command(x.s,{type:'job-catch-up-select',ids:[x.c.id],stage:'gunslinger'}),null);
 const total=Array.from({length:10},(_,i)=>jobNeed(40+i,'gunslinger')).reduce((a,b)=>a+b,0);
 gainExp(one.s,one.c,0,total);
 for(let level=40;level<45;level++)gainExp(many.s,many.c,0,jobNeed(level,'gunslinger'));
 const reloaded=decodeSave(encodeSave(many.s)).state,hero=reloaded.characters[0];
 assert.equal(hero.jobCatchUp.stages.gunslinger.level,45);
 for(let level=45;level<50;level++)gainExp(reloaded,hero,0,jobNeed(level,'gunslinger'));
 assert.deepEqual(hero.skills,one.c.skills);assert.deepEqual(hero.jobCatchUp,one.c.jobCatchUp);
 assert.equal(skillPointsFor(hero),skillPointsFor(one.c));
}));

test('experimental earlier-job progress survives a further promotion',()=>withAdmission(()=>{
 const s=createGame(18),c=s.characters[0];c.level=99;c.jobLevel=10;
 assert.equal(command(s,{type:'promote',ids:[c.id],job:'swordsman'}),null);
 c.jobLevel=40;
 assert.equal(command(s,{type:'promote',ids:[c.id],job:'knight'}),null);
 assert.equal(command(s,{type:'job-catch-up-select',ids:[c.id],stage:'swordsman'}),null);
 const need=jobNeed(40,'swordsman');gainExp(s,c,0,need/2);
 c.jobLevel=50;
 assert.equal(command(s,{type:'promote',ids:[c.id],job:'lordKnight'}),null);
 assert.equal(c.jobCatchUp.selected,'swordsman');assert.equal(c.jobCatchUp.stages.swordsman.exp,need/2);
 gainExp(s,c,0,need/2);assert.equal(c.jobCatchUp.stages.swordsman.points,1);
 const loaded=decodeSave(encodeSave(s)).state.characters[0];
 assert.deepEqual(loaded.jobCatchUp,c.jobCatchUp);
}));

test('reset policy blocks unfinished catch-up but allows it after earned points are fully spent',()=>withAdmission(()=>{
 const {s,c}=prepare();
 assert.equal(skillRefundQuote(c),null);
 assert.equal(command(s,{type:'job-catch-up-select',ids:[c.id],stage:'gunslinger'}),null);
 const total=Array.from({length:10},(_,i)=>jobNeed(40+i,'gunslinger')).reduce((a,b)=>a+b,0);
 gainExp(s,c,0,total);
 const quote=skillRefundQuote(c);assert.ok(quote);
 assert.equal(command(s,{type:'full-skill-refund',ids:[c.id],expected:quote.key}),null);
 assert.equal(c.jobCatchUp,undefined);assert.ok(skillRefundProgress(c));
}));

test('turning on former-job auto-training spends existing eligible earlier points, not current points',()=>withAdmission(()=>{
 const {s,c}=prepare({auto:false});
 assert.equal(command(s,{type:'job-catch-up-select',ids:[c.id],stage:'gunslinger'}),null);
 gainExp(s,c,0,jobNeed(40,'gunslinger'));
 assert.equal(c.jobCatchUp.stages.gunslinger.points,1);const current=skillPointsFor(c);
 assert.equal(command(s,{type:'job-catch-up-auto',ids:[c.id],stage:'gunslinger',enabled:true}),null);
 assert.equal(c.jobCatchUp.stages.gunslinger.points,0);assert.equal(skillPointsFor(c),current);
}));

test('authoritative MVP payout honors saved catch-up selection even without a browser admission flag',async()=>{
 const {soloTestPartySave}=await import('./fixtures/mvp-native-replay.mjs');
 const {applySoloMvpOutcome}=await import('../src/sim.js');
 const {recordEarlyPromotion,selectCatchUp}=await import('../src/job-catch-up.js');
 const s=soloTestPartySave('baphomet'),c=s.characters[0];
 c.job='rebellion';c.jobLevel=1;c.jobExp=0;
 c.jobCatchUp=selectCatchUp(c.job,recordEarlyPromotion(null,'gunslinger','rebellion',40),'gunslinger');
 c.jobCatchUp.stages.gunslinger.exp=jobNeed(40,'gunslinger')-1;
 const boss=s.maps.arena.monsters.find(m=>m.kind==='baphomet');
 setJobCatchUpAdmission(false);
 assert.equal(applySoloMvpOutcome(s,{mapId:'arena',bossKind:'baphomet',field:false,expectedDefeats:0,respawnSeconds:1800,
  hit:{kind:boss.kind,killer:'c1',contributors:{c1:150}},party:structuredClone(s.characters)}),true);
 assert.ok(c.jobCatchUp.stages.gunslinger.level>40);
});
