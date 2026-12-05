import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCards,buildsFor} from '../src/skills-ui.js';
import {playerBuildGuide} from '../src/build-guides.js';
import {createGame,command} from '../src/sim.js';
import {JOBS,canLearnSkill,skillCatalog} from '../src/data.js';

test('Priest has caster, healer, and mace paths with different player guidance',()=>{
  const variants=buildsFor('archBishop');
  const g=id=>playerBuildGuide('archBishop',variants.find(v=>v.id===id));
  assert.match(g('ab-exorcist').gear,/MATK/);
  assert.match(g('ab-covenant').approach,/Praefatio/);
  assert.match(g('ab-duple').gear,/Mace/);
  assert.ok(g('ab-duple').buffs.includes('Duple Light'));
  const html=buildCards('archBishop');
  assert.match(html,/<\/article>\s*<details class="build-guide-details">/);
  assert.match(html,/Attack priority/);
  assert.match(g('ab-exorcist').gearProgression,/Spellweave/);
  assert.match(g('ab-covenant').gearProgression,/Dawnkeeper/);
  assert.match(g('ab-duple').gearProgression,/Ironwind/);
});

test('Tetra training and Auto-Buff advice is built from real skill rows',()=>{
  const v=buildsFor('warlock').find(b=>b.id==='wl-tetra'),g=playerBuildGuide('warlock',v);
  assert.equal(g.buffs.length,4);
  assert.ok(g.rotation.includes('Tetra Vortex'));
  const index=id=>g.training.findIndex(v=>v.id===id);
  assert.ok(index('wl_summon_water_ball')>=0&&index('wl_summon_water_ball')<index('wl_tetra_vortex'));
  assert.ok(index('wl_jack_frost')>=0&&index('wl_jack_frost')<index('wl_tetra_vortex'));
  assert.equal(g.training[index('wl_jack_frost')].rank,5);
});

test('performer guide gives the correct alternate prerequisite for the selected class',()=>{
  const b={id:'performer-demo',skills:['reverberation']};
  const g=playerBuildGuide('wanderer',b);
  assert.ok(g.training.some(x=>x.id==='ugly_dance'&&x.rank===5));
  assert.ok(!g.training.some(x=>x.id==='dissonance'));
});

test('legacy title presets resolve only actual trainable skills of that job',()=>{
  const guide=playerBuildGuide('priest',{id:'priest-support',skills:['Heal','Kyrie Eleison','Coluseo Heal','No Such Skill']});
  assert.ok(guide.rotation.includes('Heal'));
  assert.ok(guide.buffs.includes('Kyrie Eleison'));
  assert.ok(!guide.training.some(x=>x.name==='Coluseo Heal'||x.name==='No Such Skill'));
});
test('guides separate passive investments from actual player slots',()=>{
  const guide=playerBuildGuide('hunter',{id:'hunter-falcon',skills:['blitz_beat','steel_crow']});
  assert.deepEqual(guide.rotation,['Blitz Beat']);
  assert.deepEqual(guide.passives,['Steel Crow']);
  assert.ok(guide.training.some(x=>x.id==='steel_crow'));
  assert.match(buildCards('hunter'),/Passives \(no slot\)/);
});

test('Crusader can train and slot Grand Cross along its own Holy path',()=>{
  const s=createGame(23),[c]=s.characters;
  Object.assign(c,{job:'crusader',jobLevel:30,level:60,skills:{},activeSkills:[],activeSkill:null});
  const guide=playerBuildGuide('crusader',buildsFor('crusader').find(b=>b.id==='crusader-holy'));
  const training=guide.training.map(({id,rank})=>[id,rank]);
  assert.deepEqual(training.slice(0,3),[['faith',10],['smite',6],['grand_cross',1]]);
  const action=(type,skillId)=>command(s,{type,ids:[c.id],skillId});
  assert.match(action('skill-learn','grand_cross'),/Faith 10.*Smite 6/);
  for(const [id,rank] of training)for(let i=0;i<rank;i++)assert.equal(action('skill-learn',id),null,id);
  assert.equal(action('skill-active','grand_cross'),null);
  assert.equal(c.activeSkill,'grand_cross');
});
test('all live skill trees only require ranks the job line can actually train',()=>{
  for(const job of Object.keys(JOBS))for(const [id,skill] of skillCatalog(job)) {
    for(const [req] of skill.prereq||[])assert.ok(canLearnSkill(job,req),`${job} can train ${req} for ${id}`);
    if(skill.prereqAny?.length)assert.ok(skill.prereqAny.some(([req])=>canLearnSkill(job,req)),`${job} can train an alternative for ${id}`);
  }
});
