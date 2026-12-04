import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,SKILLS} from '../src/data.js';
import {nativeSkill} from '../src/ro-skill-vfx.js';
import {hasBorrowedCombatAudio,hasCombatAudio,hasOriginalCombatAudio,hasSynthesizedCombatAudio} from '../src/ro-combat-audio.js';
import {customSkillFx} from '../src/custom-skill-fx.js';
import {customCombatAudioCatalog} from '../src/custom-combat-audio.js';
import {reviewJobs,reviewSkillsForJob,reviewSkill,AUXILIARY_JOB} from '../src/skill-review-data.js';

test('review includes the full learnable catalog and consumes runtime coverage',()=>{
  const classes=reviewJobs.filter(x=>x.id!==AUXILIARY_JOB);
  assert.equal(classes.length,Object.keys(JOBS).length);
  assert.deepEqual([...new Set(classes.flatMap(x=>reviewSkillsForJob(x.id,true).map(row=>row.id)))].sort(),Object.keys(SKILLS).sort());
  for(const id of Object.keys(SKILLS)){
    const row=reviewSkill(id);
    const distinct={blitz_beat:'companion',falcon_assault:'companion',warg_strike:'companion',cross_ripper_slasher:'reuse',swing_dance:'adapted',tk_counter:'adapted',edp:'state'}[id];
    if(distinct) assert.equal(row.visual,distinct,id);
    else if(nativeSkill(id)) assert.equal(row.visual,'native',id);
    else if(customSkillFx(id)) assert.equal(row.visual,'custom',id);
    else assert.equal(row.visual,'intrinsic',id);
    assert.equal(row.gap,false,id);
    assert.equal(row.audio==='native',hasOriginalCombatAudio(id),id);
    assert.equal(row.audio==='borrowed',hasBorrowedCombatAudio(id),id);
    assert.equal(hasCombatAudio(id),['native','custom','borrowed','synthesized'].includes(row.audio),id);
    assert.equal(row.audio==='custom',Object.hasOwn(customCombatAudioCatalog,id),id);
    assert.equal(row.audio==='synthesized',hasSynthesizedCombatAudio(id),id);
  }
});
test('missing, fallback, original, borrowed and intrinsically silent rows remain distinct',()=>{
  for(const id of ['sm_bash_guard','napalm_beat','pushcart']) assert.equal(reviewSkill(id).audio,'borrowed',id);
  const passive=reviewSkill('review_test_passive',{shape:'passive',name:'Fixture',job:'novice'});
  assert.deepEqual([passive.visual,passive.audio,passive.gap],['intrinsic','intrinsic',false]);
  assert.equal(reviewSkill('meteor_storm').visual,'native');
  assert.equal(reviewSkill('review_test_missing').visual,'missing');
  const fallback=reviewSkill('review_test_fallback',{shape:'strike',fx:'slash',name:'Fixture',job:'novice'});
  assert.deepEqual([fallback.visual,fallback.gap],['fallback',true]);
  assert.ok(reviewSkillsForJob(AUXILIARY_JOB).some(row=>row.id==='normal-attack'&&row.audio==='native'));
});

test('custom visuals and audio agree on every explicitly authored game-only skill',async()=>{
  const {CUSTOM_SKILL_FX_IDS}=await import('../src/custom-skill-fx.js');
  const {customCombatAudioCatalog}=await import('../src/custom-combat-audio.js');
  const {hasOriginalCombatAudio,hasCombatAudio}=await import('../src/ro-combat-audio.js');
  assert.equal(CUSTOM_SKILL_FX_IDS.length,19);
  assert.deepEqual([...CUSTOM_SKILL_FX_IDS].sort(),Object.keys(customCombatAudioCatalog).sort());
  for(const id of CUSTOM_SKILL_FX_IDS){
    assert.equal(reviewSkill(id).visual,'custom');
    assert.equal(reviewSkill(id).audio,'custom');
    assert.equal(hasOriginalCombatAudio(id),false);
    assert.equal(hasCombatAudio(id),true);
  }
  for(const id of ['comet','cross_impact','cart_cannon']){
    assert.equal(reviewSkill(id).audio,'synthesized');
    assert.equal(hasOriginalCombatAudio(id),false);
    assert.equal(hasCombatAudio(id),true);
  }
});
