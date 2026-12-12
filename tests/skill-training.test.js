import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,gainExp} from '../src/sim.js';
import {skillCatalog,canLearnSkill,skillPointsFor,jobNeed,activeSlots,SKILLS} from '../src/data.js';
import {firstJobTrainingGate,autoSkillPlan,autoSkillEnabled} from '../src/skill-training.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {skillGate} from '../src/skills-ui.js';

const promoted=(s,job,rank=10)=>{
  const c=s.characters[0];c.jobLevel=rank;
  assert.equal(command(s,{type:'promote',job,ids:[c.id]}),null);
  return c;
};
test('Novice has precisely Basic Skill and First Aid; both learned ranks survive normal promotion',()=>{
 const s=createGame(),c=s.characters[0];
 assert.deepEqual(skillCatalog('novice').map(([id])=>id).sort(),['basic_skill','first_aid']);
 c.jobLevel=10;
 const plan=autoSkillPlan(c);
 assert.equal(plan.steps.length,9);
 assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
 assert.equal(skillPointsFor(c),0);
 promoted(s,'swordsman');
 assert.equal(c.skills.basic_skill,9);assert.equal(c.skills.first_aid,1);
 assert.ok(canLearnSkill(c.job,'first_aid'));
 assert.equal(activeSlots(c)[0],'bash');assert.ok(activeSlots(c).includes('first_aid'));
 assert.equal(skillPointsFor(c),0);
 assert.deepEqual(decodeSave(encodeSave(s)).state.characters[0].skills,c.skills);
});
test('second-job first rank needs five first-job ranks; preexisting second ranks remain trainable',()=>{
 const s=createGame(),c=promoted(s,'swordsman');promoted(s,'knight',40);c.jobLevel=50;
 const id='pierce';assert.equal(SKILLS[id].job,'knight');
 assert.equal(firstJobTrainingGate(c,id)?.learned,1);
 assert.equal(skillGate(c,id).canLearn,false);
 assert.match(command(s,{type:'skill-learn',ids:[c.id],skillId:id}),/5 trained Swordsman ranks/);
 for(let i=0;i<4;i++)assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:'bash'}),null);
 assert.equal(firstJobTrainingGate(c,id),null);
 assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:id}),null);
 c.skills={first_aid:1,bash:1,pierce:1};
 assert.equal(firstJobTrainingGate(c,id),null);
 assert.equal(command(s,{type:'skill-learn',ids:[c.id],skillId:id}),null);
 assert.equal(c.skills.pierce,2);
 assert.equal(decodeSave(encodeSave(s)).state.characters[0].skills.pierce,2);
});
test('one-time rank quote does not mutate state, rejects stale/replayed confirmation, leaves unrelated skills alone',()=>{
 const s=createGame(),c=promoted(s,'swordsman');c.jobLevel=23;
 const before=JSON.stringify(c),p=autoSkillPlan(c);
 assert.equal(JSON.stringify(c),before);
 assert.ok(p.steps.length>0);assert.equal(p.start-p.remaining,p.steps.length);
 c.jobLevel++;
 assert.match(command(s,{type:'skill-auto-apply',ids:[c.id],expected:p.key}),/changed/);
 assert.deepEqual(Object.keys(c.skills).sort(),['bash','first_aid']);
 const quote=autoSkillPlan(c);
 assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:quote.key}),null);
 assert.equal(skillPointsFor(c),quote.remaining);
 for(const row of quote.rows)assert.equal(c.skills[row.id],row.after);
 assert.equal(autoSkillEnabled(c),false);
 assert.match(command(s,{type:'skill-auto-apply',ids:[c.id],expected:quote.key}),/changed/);
});
test('ongoing opt-in at zero points spends on real level gains, persists, and clears when job/build changes',()=>{
 const s=createGame(),c=promoted(s,'swordsman');
 const p=autoSkillPlan(c);assert.equal(p.start,0);
 assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:p.key}),null);
 assert.ok(autoSkillEnabled(c));
 const loaded=decodeSave(encodeSave(s)).state,hero=loaded.characters[0];
 assert.ok(autoSkillEnabled(hero));
 const expected=autoSkillPlan({...hero,jobLevel:hero.jobLevel+1});
 assert.equal(expected.steps.length,1);
 gainExp(loaded,hero,0,jobNeed(hero.jobLevel,hero.job));
 for(const row of expected.rows)assert.equal(hero.skills[row.id],row.after);
 assert.equal(skillPointsFor(hero),0);
 assert.equal(command(loaded,{type:'build',ids:[hero.id],buildId:'swordsman-guard'}),null);
 assert.equal(autoSkillEnabled(hero),false);
 gainExp(loaded,hero,0,jobNeed(hero.jobLevel,hero.job));
 assert.equal(skillPointsFor(hero),1);
 assert.equal(command(loaded,{type:'skill-auto-enable',ids:[hero.id],expected:autoSkillPlan(hero).key}),null);
 hero.jobLevel=40;
 assert.equal(command(loaded,{type:'promote',ids:[hero.id],job:'knight'}),null);
 assert.equal(autoSkillEnabled(hero),false);
});

test('Skills filter groups the existing catalogue by owning job and includes shared skills', async () => {
  const {skillJobFilters, skillRow} = await import('../src/skills-ui.js');
  const {skillCatalog, SKILLS, JOBS, jobIsSelectable} = await import('../src/data.js');
  const knights = skillJobFilters('runeKnight', 'knight');
  assert.deepEqual(knights.options.map(o => o.id), ['all','novice','swordsman','knight','lordKnight','runeKnight']);
  assert.ok(knights.active.rows.length > 0);
  assert.ok(knights.active.rows.every(([, d]) => d.job === 'knight'));
  assert.equal(skillJobFilters('mage','knight').active.id,'all');
  const shared = Object.values(SKILLS).find(d => d.sharedJobs.includes('wanderer'));
  assert.ok(shared);
  assert.ok(skillJobFilters('wanderer','wanderer').active.rows.some(([id]) => id === shared.id));
  for (const job of Object.keys(JOBS).filter(jobIsSelectable)) {
    const {options} = skillJobFilters(job);
    const ids = new Set(options.slice(1).flatMap(o => o.rows.map(([id]) => id)));
    assert.deepEqual([...ids].sort(), skillCatalog(job).map(([id]) => id).sort(), job);
  }
  const knight = createGame(89).characters[0];
  knight.job = 'knight';
  assert.match(skillRow(knight,'basic_skill'), /Lv. 0\/9/);
});

test('promotion continues only an explicitly opted-in matching build, without resetting ranks',()=>{
 const s=createGame(),c=promoted(s,'swordsman');
 c.jobLevel=40;c.level=99;assert.equal(command(s,{type:'promote',ids:[c.id],job:'knight'}),null);
 assert.equal(command(s,{type:'build',ids:[c.id],buildId:'knight-spear'}),null);
 c.jobLevel=50;
 assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:autoSkillPlan(c).key}),null);
 const previous={...c.skills};
 assert.equal(command(s,{type:'promote',ids:[c.id],job:'lordKnight'}),null);
 assert.equal(c.buildId,'knight-spear');assert.equal(autoSkillEnabled(c),true);
 for(const [id,rank] of Object.entries(previous))assert.ok((c.skills[id]||0)>=rank,id);
 const loaded=decodeSave(encodeSave(s)).state,hero=loaded.characters[0];
 assert.equal(hero.buildId,'knight-spear');assert.ok(autoSkillEnabled(hero));
 const expected=autoSkillPlan({...hero,jobLevel:2});
 gainExp(loaded,hero,0,jobNeed(hero.jobLevel,hero.job));
 for(const row of expected.rows)assert.equal(hero.skills[row.id],row.after);
});

test('matching promotion keeps a selected build but does not opt a player into automatic training',()=>{
 const s=createGame(),c=promoted(s,'swordsman');c.jobLevel=40;c.level=99;
 assert.equal(command(s,{type:'promote',ids:[c.id],job:'knight'}),null);
 assert.equal(command(s,{type:'build',ids:[c.id],buildId:'knight-dragon'}),null);
 c.jobLevel=50;
 assert.equal(command(s,{type:'promote',ids:[c.id],job:'lordKnight'}),null);
 assert.equal(c.buildId,'knight-dragon');assert.equal(autoSkillEnabled(c),false);
 const before={...c.skills};gainExp(s,c,0,jobNeed(c.jobLevel,c.job));
 assert.deepEqual(c.skills,before);
});

test('Ninja variant presets continue into the matching Kagerou or Oboro route only with existing opt-in',()=>{
 for(const [id,expected] of [['ninja-shuriken','ninja-physical'],['ninja-element','ninja-magic']])
 for(const next of ['kagerou','oboro'])for(const enabled of [true,false]){
  const s=createGame(),c=promoted(s,'ninja');c.level=99;c.jobLevel=50;
  assert.equal(command(s,{type:'build',ids:[c.id],buildId:id}),null);
  if(enabled)assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:autoSkillPlan(c).key}),null);
  const before={...c.skills};
  assert.equal(command(s,{type:'promote',ids:[c.id],job:next}),null,`${id}->${next}`);
  assert.equal(c.buildId,expected);assert.equal(autoSkillEnabled(c),enabled);
  for(const [key,rank] of Object.entries(before))assert.ok((c.skills[key]||0)>=rank,`${key} was removed`);
  const loaded=decodeSave(encodeSave(s)).state.characters[0];
  assert.equal(loaded.buildId,expected);assert.equal(autoSkillEnabled(loaded),enabled);
 }
});


test('Gunslinger revolver training continues into Rebellion Dance without changing opt-in or ranks',()=>{
 for(const enabled of [true,false]){
  const s=createGame(),c=promoted(s,'gunslinger');c.level=99;c.jobLevel=50;
  assert.equal(command(s,{type:'build',ids:[c.id],buildId:'gun-pistol'}),null);
  if(enabled)assert.equal(command(s,{type:'skill-auto-enable',ids:[c.id],expected:autoSkillPlan(c).key}),null);
  const before={...c.skills};
  assert.equal(command(s,{type:'promote',ids:[c.id],job:'rebellion'}),null);
  assert.equal(c.buildId,'reb-desperado');assert.equal(autoSkillEnabled(c),enabled);
  for(const [id,rank] of Object.entries(before))assert.ok((c.skills[id]||0)>=rank);
  const loaded=decodeSave(encodeSave(s)).state.characters[0];
  assert.equal(loaded.buildId,'reb-desperado');assert.equal(autoSkillEnabled(loaded),enabled);
 }
});
