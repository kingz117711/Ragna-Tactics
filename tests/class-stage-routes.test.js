import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,SKILLS,classBuilds,canLearnSkill,promotionRequirement,skillPointsFor} from '../src/data.js';
import {createGame,command} from '../src/sim.js';
import {autoSkillPlan,trainingError} from '../src/skill-training.js';
import {learnedBuildPreset,playerBuildGuide} from '../src/build-guides.js';
import {stageBuildRoute} from '../src/class-stage-routes.js';
import {buildsFor} from '../src/skills-ui.js';

const root=createGame(18);
const jobs=['acolyte','merchant','taekwon','clown','gypsy','assassinCross','champion','creator','stalker','whitesmith','shadowChaser','minstrel','wanderer','guillotineCross','soulReaper','superNovice','sura','sorcerer','starEmperor','genetic','rebellion','ranger','royalGuard','archBishop','swordsman','thief','archer','priest','knight','assassin','hunter','alchemist','mage','wizard','highWizard','blacksmith','highPriest','lordKnight','crusader','monk','sage','professor','rogue','bard','dancer','soulLinker','sniper','ninja','gunslinger','kagerou','oboro','mechanic','runeKnight','warlock','paladin','starGladiator'];
function atStage(job){
 const s={...root,characters:structuredClone(root.characters),maps:{},journal:[],inventory:structuredClone(root.inventory)};
 const c=s.characters[0],path=[];
 for(let id=job;id&&id!=='novice';id=JOBS[id].parent)path.unshift(id);
 c.level=99;
 for(const id of path){
  c.jobLevel=promotionRequirement(c.job).jobLevel;
  const plan=autoSkillPlan(c);
  if(plan?.steps.length)assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
  assert.equal(command(s,{type:'promote',ids:[c.id],job:id}),null);
 }
 c.jobLevel=promotionRequirement(job).jobLevel;
 return {s,c};
}
for(const job of jobs)test(job+' guides train current-stage ranks and agree with the suggested rotation',()=>{
 const routes=classBuilds(job).filter(build=>stageBuildRoute(job,build.id));
 assert.equal(routes.length,job==='sura'?8:['ranger','hunter','sniper','gunslinger'].includes(job)?6:['champion','shadowChaser','guillotineCross','genetic','rebellion','archBishop','monk'].includes(job)?5:['starGladiator','soulReaper','sorcerer','starEmperor','royalGuard','soulLinker','ninja','kagerou','oboro','mechanic','warlock'].includes(job)?4:['taekwon','stalker','minstrel','wanderer','superNovice','priest','rogue','runeKnight'].includes(job)?3:2);
 for(const build of routes){
  const {s,c}=atStage(job);c.buildId=build.id;
  const plan=autoSkillPlan(c),guide=playerBuildGuide(job,build),route=stageBuildRoute(job,build.id);
  if(job==='starGladiator')assert.deepEqual(build.skills,route.rotationSkills.map(id=>SKILLS[id].name));
  assert.ok(guide?.training.some(x=>SKILLS[x.id].job===job));
  assert.ok(plan?.steps.some(id=>SKILLS[id].job===job));
  assert.ok(plan.steps.every(id=>canLearnSkill(job,id)));
  for(const [id,rank] of route.goals)assert.ok(guide.training.some(x=>x.id===id&&x.rank>=rank));
  const prior=skillPointsFor(c);
  for(const id of plan.steps){
   assert.equal(trainingError(c,id),null);
   assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:id}),null);
  }
  assert.equal(skillPointsFor(c),prior-plan.steps.length);
  const suggested=learnedBuildPreset(c,build);
  assert.ok([...suggested.active,...suggested.buffs].some(id=>SKILLS[id].job===job||SKILLS[id].sharedJobs?.includes(job)));
  assert.equal(new Set(suggested.active.map(id=>SKILLS[id].name)).size,suggested.active.length);
 }
});

for(const job of ['acolyte','merchant','taekwon','starGladiator','paladin','champion','creator','stalker','whitesmith','clown','gypsy','shadowChaser','minstrel','wanderer','guillotineCross','soulReaper','superNovice','sura','sorcerer','starEmperor','genetic','rebellion','ranger','royalGuard','archBishop','swordsman','thief','archer','priest','knight','assassin','hunter','alchemist','mage','wizard','highWizard','blacksmith','highPriest','lordKnight','crusader','monk','sage','professor','rogue','assassinCross','bard','dancer','soulLinker','sniper','ninja','gunslinger','kagerou','oboro','mechanic','runeKnight','warlock'])test(job+' fully spends each build at earliest promotion and cap, including manual ranks',()=>{
 for(const build of classBuilds(job))for(const jobLevel of [promotionRequirement(job).jobLevel,JOBS[job].jobLevelCap]){
  const {s,c}=atStage(job);Object.assign(c,{buildId:build.id,jobLevel});
  const other=classBuilds(job).find(p=>p.id!==build.id);
  const mixed=stageBuildRoute(job,other.id).goals[0][0];
  if(!trainingError(c,mixed))assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:mixed}),null);
  const plan=autoSkillPlan(c);
  assert.equal(plan.steps.length,skillPointsFor(c),job+' '+build.id+' Job '+jobLevel);
  assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
  assert.equal(skillPointsFor(c),0);
 }
});

test('new job skills survive actual promotion and reload in all four branch pairs',async()=>{
 const {encodeSave,decodeSave}=await import('../src/persistence.js');
 for(const [job,next,root,rank] of [
  ['champion','sura','glacier_fist',4],['creator','genetic','slim_potion_pitcher',4],
  ['stalker','shadowChaser','stalker_chase_walk',4],['whitesmith','mechanic','whitesmith_cart_boost',4],
 ]){
  const s=createGame(44),c=s.characters[0],path=[];
  for(let id=job;id&&id!=='novice';id=JOBS[id].parent)path.unshift(id);
  c.level=110;
  for(const target of [...path,next]){
   c.jobLevel=promotionRequirement(c.job).jobLevel;
   const plan=autoSkillPlan(c);
   if(plan?.steps.length)assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null,c.job);
   if(c.job===job)assert.ok((c.skills[root]??0)>=rank,job+' learns '+root+' before promotion');
   assert.equal(command(s,{type:'promote',ids:[c.id],job:target}),null,target);
  }
  const after=decodeSave(encodeSave(s)).state.characters[0];
  assert.equal(after.job,next);
  assert.equal(after.skills[root],c.skills[root],root);
 }
});

test('Champion Guard keeps Asura and prioritizes survival over Asura Mastery',()=>{
 const {s,c}=atStage('champion');
 c.buildId='sura-tank';
 const plan=autoSkillPlan(c);
 assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
 const build=classBuilds('champion').find(b=>b.id==='sura-tank');
 const recipe=learnedBuildPreset(c,build);
 assert.equal(skillPointsFor(c),0);
 assert.ok(recipe.active.includes('heal'));
 assert.ok(recipe.active.includes('raging_palm_strike'));
 assert.ok(recipe.buffs.includes('champion_zen'));
 assert.ok(recipe.active.includes('asura_strike'));
 assert.equal(c.skills.champion_steel_body,10);
 assert.equal(c.skills.champion_asura_mastery??0,0);
});

test('Champion builds share Asura, but cannot max both specializations',()=>{
 const expected={'sura-tank':[10,0],'monk-combo':[6,6],'monk-asura':[0,10]};
 for(const [buildId,[steel,mastery]] of Object.entries(expected)){
  const {s,c}=atStage('champion');
  c.buildId=buildId;
  const plan=autoSkillPlan(c);
  assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
  assert.equal(c.skills.asura_strike,5);
  assert.equal(c.skills.champion_steel_body??0,steel);
  assert.equal(c.skills.champion_asura_mastery??0,mastery);
  assert.equal(skillPointsFor(c),0);
 }
 const floor=new Map();
 function requireRank(id,rank){
  if((floor.get(id)??0)>=rank||SKILLS[id].job!=='champion')return;
  floor.set(id,rank);
  for(const [pre,need] of SKILLS[id].prereq)requireRank(pre,need);
 }
 for(const id of ['champion_steel_body','champion_asura_mastery'])requireRank(id,SKILLS[id].maxRank);
 assert.equal([...floor.values()].reduce((a,b)=>a+b,0),56);
 assert.equal(JOBS.champion.jobLevelCap,50);
});

test('High Wizard and High Priest guides favor their role’s specialty at the job cap',()=>{
 for(const [job,presets] of [
  ['highWizard',[['wizard-storm','hw_stormcraft','hw_stave_crasher'],['wizard-control','hw_stave_crasher','hw_stormcraft']]],
  ['highPriest',[['priest-support','hp_mercy','hp_holy_judgement'],['priest-exorcist','hp_holy_judgement','hp_mercy']]]
 ])for(const [buildId,chosen,other] of presets){
  const {s,c}=atStage(job);
  c.buildId=buildId;
  const plan=autoSkillPlan(c);
  assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
  assert.equal(skillPointsFor(c),0);
  assert.equal(c.skills[chosen],10,buildId);
  assert.ok((c.skills[other]??0)<10,buildId);
 }
});

test('Lord Knight routes spend their stage budget on the right weapon specialization',()=>{
 for(const [id,main,other] of [['knight-spear','lk_spear_form','lk_iron_guard'],['knight-dragon','lk_iron_guard','lk_spear_form']]){
  const {s,c}=atStage('lordKnight');
  c.buildId=id;
  const plan=autoSkillPlan(c);
  assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
  assert.equal(c.skills[main],10);
  assert.equal(c.skills[other]??0,0);
  assert.equal(skillPointsFor(c),0);
 }
});

test('Dancer uses different default field bars for party support and whip attacks',()=>{
  const recipes=new Map();
  for(const id of ['dancer-wanderer','dancer-whip']){
    const {s,c}=atStage('dancer');
    c.jobLevel=JOBS.dancer.jobLevelCap;c.buildId=id;
    const plan=autoSkillPlan(c);
    assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
    assert.equal(skillPointsFor(c),0);
    const row=classBuilds(c.job).find(build=>build.id===id);
    recipes.set(id,learnedBuildPreset(c,row));
  }
  assert.ok(recipes.get('dancer-wanderer').buffs.includes('focus_deadly'));
  assert.ok(!recipes.get('dancer-wanderer').active.includes('slinging_arrow'));
  assert.ok(recipes.get('dancer-whip').active.includes('slinging_arrow'));
  assert.ok(!recipes.get('dancer-whip').buffs.includes('focus_deadly'));
});

test('Wizard Elemental Storm retains its three storms and slots the trained Jupitel fallback last',()=>{
  const {s,c}=atStage('wizard');
  c.buildId='wizard-storm';c.jobLevel=JOBS.wizard.jobLevelCap;
  const plan=autoSkillPlan(c);
  assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
  assert.equal(skillPointsFor(c),0);
  const storm=classBuilds(c.job).find(build=>build.id==='wizard-storm');
  const control=classBuilds(c.job).find(build=>build.id==='wizard-control');
  assert.deepEqual(learnedBuildPreset(c,storm).active,[
    'storm_gust','lord_of_vermilion','meteor_storm','jupitel_thunder'
  ]);
  assert.equal(learnedBuildPreset(c,control).active[0],'jupitel_thunder');
});


test('Taekwon Kick Rush and Pack Kicks keep distinct prepared and suggested bars',()=>{
 const expected={
  'tk-kicks':['tk_counter','tk_kick','tk_roundhouse'],
  'tk-spin':['tk_tornado','tk_flying','tk_roundhouse'],
 };
 for(const [id,active] of Object.entries(expected)){
  const {s,c}=atStage('taekwon');
  const build=classBuilds(c.job).find(b=>b.id===id);
  assert.equal(command(s,{type:'build',ids:[c.id],buildId:id}),null);
  const plan=autoSkillPlan(c);
  assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
  assert.equal(skillPointsFor(c),0);
  assert.equal(command(s,{type:'build',ids:[c.id],buildId:id}),null);
  assert.deepEqual(c.activeSkills,active);
  const suggested=learnedBuildPreset(c,build);
  assert.deepEqual(suggested.active,active);
  assert.ok(playerBuildGuide(c.job,build).alternate.length>=2);
 }
});

test('High Wizard Storm keeps the learned Jupitel fallback until Gravity Field is trained',()=>{
  const {s,c}=atStage('highWizard');
  c.jobLevel=1;
  const storm=classBuilds(c.job).find(build=>build.id==='wizard-storm');
  const control=classBuilds(c.job).find(build=>build.id==='wizard-control');
  const area=['storm_gust','lord_of_vermilion','meteor_storm'];
  const visible=buildsFor('highWizard').find(build=>build.id===storm.id);
  assert.equal(visible?.name,storm.name);
  assert.ok(buildsFor('highWizard').some(build=>build.id==='hw-ghost'));
  assert.ok(buildsFor('highWizard').some(build=>build.id==='wizard-area'));
  assert.ok(c.skills.jupitel_thunder>0);
  assert.deepEqual(learnedBuildPreset(c,storm).active,[...area,'jupitel_thunder']);
  assert.deepEqual(learnedBuildPreset(c,visible).active,[...area,'jupitel_thunder']);
  assert.equal(command(s,{type:'build',ids:[c.id],buildId:storm.id}),null);
  assert.deepEqual(c.activeSkills,[...area,'jupitel_thunder']);
  assert.ok(learnedBuildPreset(c,control).active.includes('jupitel_thunder'));

  const untrained={...c,skills:{...c.skills,jupitel_thunder:0}};
  assert.deepEqual(learnedBuildPreset(untrained,storm).active,area);

  c.jobLevel=45;
  const plan=autoSkillPlan(c);
  assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
  assert.ok(c.skills.hw_gravity_field>0);
  // Automatic training can fill spare slots without replacing or reordering existing ones.
  assert.deepEqual(c.activeSkills.slice(0,4),[...area,'jupitel_thunder']);
  assert.deepEqual(learnedBuildPreset(c,storm).active,['hw_gravity_field',...area]);
  assert.equal(command(s,{type:'build',ids:[c.id],buildId:storm.id}),null);
  assert.deepEqual(c.activeSkills,['hw_gravity_field',...area]);
});

test('fresh Champion preserves Asura while giving combo and burst distinct bridge attacks',()=>{
  for(const [id,bridge,successors] of [
    ['monk-combo',['raging_trifecta','chain_combo'],['glacier_fist','chain_crush_combo','raging_palm_strike']],
    ['monk-asura',['investigate'],['raging_palm_strike']],
  ]){
    const {s,c}=atStage('monk');
    c.jobLevel=JOBS.monk.jobLevelCap;
    const ids=[c.id];
    assert.equal(command(s,{type:'build',ids,buildId:id}),null);
    let plan=autoSkillPlan(c);
    assert.equal(command(s,{type:'skill-auto-apply',ids,expected:plan.key}),null);
    assert.equal(command(s,{type:'promote',ids,job:'champion'}),null);
    assert.equal(c.jobLevel,1);
    const row=classBuilds(c.job).find(v=>v.id===id);
    const visible=buildsFor(c.job).filter(v=>v.id===id);
    assert.equal(visible.length,1);
    assert.equal(visible[0].name,row.name);
    const expected=['asura_strike',...bridge];
    assert.deepEqual(learnedBuildPreset(c,visible[0]),{active:expected,buffs:[],preserveBuffs:true});
    const priorBuffs=[...(c.autoBuffs??[])];
    c.autoBuffEnabled=false;
    assert.equal(command(s,{type:'build',ids,buildId:id}),null);
    assert.deepEqual(c.activeSkills,expected);
    assert.deepEqual(c.autoBuffs,priorBuffs);
    assert.equal(c.autoBuffEnabled,false);
    assert.ok(classBuilds(c.job).filter(v=>v.trainingFallback).every(v=>['monk-combo','monk-asura'].includes(v.id)));
    c.jobLevel=45;
    plan=autoSkillPlan(c);
    assert.equal(command(s,{type:'skill-auto-apply',ids,expected:plan.key}),null);
    assert.deepEqual(c.activeSkills.slice(0,expected.length),expected);
    const trainedUi=id==='monk-asura'?[...successors,'chain_crush_combo','glacier_fist']:successors;
    assert.deepEqual(learnedBuildPreset(c,row).active,['asura_strike',...trainedUi]);
    assert.equal(command(s,{type:'build',ids,buildId:id}),null);
    assert.deepEqual(c.activeSkills,['asura_strike',...successors]);
  }
});

test('Star Emperor Solar keeps pack kicks when Blaze Kick requires an unlearned stance',()=>{
  const {s,c}=atStage('starGladiator');
  const ids=[c.id], inherited=['solar_wrath','sg_nova','tk_tornado'];
  c.jobLevel=JOBS.starGladiator.jobLevelCap;
  assert.equal(command(s,{type:'build',ids,buildId:'star-emperor-kicks'}),null);
  let plan=autoSkillPlan(c);
  assert.equal(command(s,{type:'skill-auto-apply',ids,expected:plan.key}),null);
  assert.equal(command(s,{type:'promote',ids,job:'starEmperor'}),null);
  assert.equal(c.jobLevel,1);
  assert.equal(c.skills.se_solar_stance??0,0);
  const solar=buildsFor(c.job).find(b=>b.id==='se-burst');
  assert.deepEqual(learnedBuildPreset(c,solar).active,['se_blaze_kick',...inherited]);
  assert.equal(command(s,{type:'build',ids,buildId:'star-emperor-kicks'}),null);
  assert.deepEqual(c.activeSkills,['se_blaze_kick',...inherited]);
  c.jobLevel=JOBS.starEmperor.jobLevelCap;
  plan=autoSkillPlan(c);
  assert.equal(command(s,{type:'skill-auto-apply',ids,expected:plan.key}),null);
  assert.ok(c.skills.se_solar_stance>0);
  assert.deepEqual(learnedBuildPreset(c,solar).active,['se_solar_explosion','se_blaze_kick']);
  assert.equal(command(s,{type:'build',ids,buildId:'star-emperor-kicks'}),null);
  assert.deepEqual(c.activeSkills,['se_solar_explosion','se_blaze_kick']);
  assert.ok(c.autoBuffs.includes('se_solar_stance'));
});

test('fresh caster and suit presets use only learned bridges until a trained attack takes over',()=>{
  for(const [job,id,bridge,successor] of [
    ['warlock','wizard-storm','jupitel_thunder','chain_lightning'],
    ['sorcerer','sage-elemental','lightning_bolt','psychic_wave'],
    ['mechanic','mechanic-mado','cart_termination','cold_slower'],
  ]){
    const {s,c}=atStage(JOBS[job].parent),ids=[c.id];
    assert.equal(command(s,{type:'build',ids,buildId:id}),null);
    let plan=autoSkillPlan(c);
    assert.equal(command(s,{type:'skill-auto-apply',ids,expected:plan.key}),null);
    assert.equal(command(s,{type:'promote',ids,job}),null);
    assert.equal(c.jobLevel,1);
    assert.ok(c.skills[bridge]>0);
    const row=classBuilds(job).find(v=>v.id===id);
    const visible=buildsFor(job).find(v=>v.id===(job==='mechanic'?'mech-mado':id));
    assert.ok(visible);
    assert.equal(learnedBuildPreset(c,visible).active.at(-1),bridge);
    assert.equal(learnedBuildPreset(c,row).active.at(-1),bridge);
    assert.equal(command(s,{type:'build',ids,buildId:id}),null);
    assert.equal(c.activeSkills.at(-1),bridge);
    assert.ok(!learnedBuildPreset({...c,skills:{...c.skills,[bridge]:0}},row).active.includes(bridge));
    c.jobLevel=JOBS[job].jobLevelCap;
    plan=autoSkillPlan(c);
    assert.equal(command(s,{type:'skill-auto-apply',ids,expected:plan.key}),null);
    assert.ok(c.skills[successor]>0);
    const trained=learnedBuildPreset(c,row).active;
    assert.ok(trained.includes(successor)&&!trained.includes(bridge));
    assert.equal(command(s,{type:'build',ids,buildId:id}),null);
    assert.ok(c.activeSkills.includes(successor)&&!c.activeSkills.includes(bridge));
  }
});
