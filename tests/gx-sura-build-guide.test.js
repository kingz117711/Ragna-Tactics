import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCards,buildsFor} from '../src/skills-ui.js';
import {learnedBuildPreset,playerBuildGuide} from '../src/build-guides.js';
import {createGame,command,stats} from '../src/sim.js';
import {JOBS,SKILLS,promotionRequirement,skillPointsFor} from '../src/data.js';
import {autoSkillPlan} from '../src/skill-training.js';

const build=(job,id)=>buildsFor(job).find(b=>b.id===id);
function trainGuide(job,id){
  const b=build(job,id),g=playerBuildGuide(job,b),s=createGame(44),c=s.characters[0];
  const path=[];
  for(let stage=job;stage&&stage!=='novice';stage=JOBS[stage].parent)path.unshift(stage);
  c.level=99;
  for(const next of path){
    c.jobLevel=promotionRequirement(c.job).jobLevel;
    const prev=autoSkillPlan(c);
    if(prev?.steps.length)assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:prev.key}),null);
    assert.equal(command(s,{type:'promote',ids:[c.id],job:next}),null,next);
  }
  Object.assign(c,{level:150,jobLevel:JOBS[job].jobLevelCap,buildId:id});
  const plan=autoSkillPlan(c);
  assert.equal(plan.steps.length,skillPointsFor(c));
  assert.equal(command(s,{type:'skill-auto-apply',ids:[c.id],expected:plan.key}),null);
  assert.equal(skillPointsFor(c),0);
  return {g,preset:learnedBuildPreset(c,b)};
}

test('GX shows real off-hand constraints without turning a dagger into a katar spender',()=>{
  const job='guillotineCross', {g,preset}=trainGuide(job,'gc-sustain');
  assert.match(g.gear,/off-hand dagger \(no shield\)/);
  assert.match(g.approach,/half its weapon ATK/);
  assert.match(g.approach,/does not add a second hit/);
  assert.match(g.gearProgression,/Exalted Trail Dagger or Exalted Twin Katar/);
  assert.deepEqual(preset.active.slice(0,2),['gc_dark_claw','cross_impact']);
  assert.ok(preset.buffs.includes('edp'));
  assert.ok(!preset.active.includes('gx_poison_smoke'));
  const r= trainGuide(job,'gc-ripper');
  assert.deepEqual(SKILLS.cross_ripper_slasher.renewal.weapon,['katar']);
  assert.equal(SKILLS.cross_ripper_slasher.renewal.spendCutter,true);
  assert.deepEqual(r.preset.active.slice(0,2),['rolling_cutter','cross_ripper_slasher']);
  assert.ok(r.g.training.findIndex(x=>x.id==='rolling_cutter')<r.g.training.findIndex(x=>x.id==='cross_ripper_slasher'));
  assert.match(r.g.approach,/waits for a charge/);
  assert.doesNotMatch(r.g.gearProgression,/Dagger/);
});

test('Sura build guide explains high-SP MVP burst, the auto reserve, and manual casting',()=>{
  const {g,preset}=trainGuide('sura','sura-asura');
  assert.deepEqual(preset.active,['asura_strike','sr_knuckle_arrow']);
  assert.deepEqual(preset.buffs,['fury']);
  assert.equal(SKILLS.asura_strike.cooldown,14);
  assert.equal(SKILLS.asura_strike.sp,40);
  assert.ok(!SKILLS.asura_strike.prereq?.length&&!SKILLS.asura_strike.renewal?.spendSphere);
  assert.match(g.approach,/fuller/);
  assert.match(g.approach,/Auto Skills skips other attacks/);
  assert.match(g.approach,/does not consume the whole bar or require Fury or spirit spheres/);
  assert.match(g.approach,/Manual casts can still spend that SP/);
  assert.doesNotMatch(buildCards('sura'),/60,000 DPS/);
});

test('Tetra guide names the four live setup skills and places them only in Auto-Buffs',()=>{
  const {g,preset}=trainGuide('warlock','wl-tetra');
  assert.match(g.approach,/waits for all four spheres, then consumes them/);
  assert.match(g.approach,/single high-level MVP hardest; the splash does not get that bonus/);
  assert.equal(preset.buffs.length,4);
  assert.equal(preset.active[0],'wl_tetra_vortex');
  assert.ok(preset.active.includes('wl_soul_expansion'));
  assert.ok(preset.buffs.every(id=>id.startsWith('wl_summon_')));
});

test('the player-facing build cards expand the correct live guides',async()=>{
  const {JSDOM}=await import('jsdom');
  const document=new JSDOM(buildCards('guillotineCross')+buildCards('sura')).window.document;
  for(const [id,text] of [['gc-sustain','no shield'],['gc-ripper','waits for a charge'],['sura-asura','Auto Skills skips other attacks']]){
    const card=document.querySelector(`[data-build="${id}"]`);
    const details=card.parentElement.querySelector('.build-guide-details');
    assert.equal(details.open,false);
    details.querySelector('summary').click();
    assert.equal(details.open,true);
    assert.ok(details.textContent.includes(text),id);
  }
});

test('GX gear guide describes the actual Katar Handling and matching Keenstrike pair',()=>{
 const s=createGame(169), c=s.characters[0];
 const b=build('guillotineCross','gc-sustain'),g=playerBuildGuide('guillotineCross',b);
 Object.assign(c,{job:'guillotineCross',level:150,attributes:{},gear:{
   armor:{itemId:'progression_140_strike_armor'},
   garment:{itemId:'progression_140_strike_garment'},
   footwear:{itemId:'progression_140_strike_footwear'},
   weapon:{itemId:'progression_katar_140',refine:10},
 }});
 const base=stats(c);
 assert.equal(base.skillCritChance,0);
 c.gear.accessory1={itemId:'progression_140_keenstrike_ring'};
 c.gear.accessory2={itemId:'progression_115_keenstrike_pendant'};
 assert.equal(stats(c).skillCritChance,0);
 c.gear.accessory2={itemId:'progression_140_keenstrike_pendant'};
 const complete=stats(c);
 assert.equal(complete.skillCritChance,.08);
 assert.ok(Math.abs(complete.crit-base.crit-.08)<1e-9);
 assert.match(g.gearProgression,/same-tier Keenstrike pair/);
 assert.match(g.gearProgression,/add 8 basic CRIT and 8% skill crit/);
 assert.match(g.gearProgression,/8% physical ATK through \+10, rising to 32% at \+20/);
});
