import test from 'node:test';
import assert from 'node:assert/strict';
import {createCombatReplay} from '../src/skill-review-combat.js';
import {nativeSkill} from '../src/ro-skill-vfx.js';
import {attackRoute} from '../src/sprites.js';
import {combatAudioCue,hasOriginalCombatAudio} from '../src/ro-combat-audio.js';
import {reviewSkill} from '../src/skill-review-data.js';

test('Throw Stone reuses the archive-verified rock and shows damage as the 200 ms flight lands',()=>{
  const r=createCombatReplay('th_throw_stone');
  const cast=r.events.find(e=>e.sound==='th_throw_stone');
  const hit=r.events.find(e=>e.kind==='skill-hit'||e.kind==='skill-critical');
  assert.equal(nativeSkill('th_throw_stone').book,'stone-native');
  assert.equal(cast.nativeFx.duration,.2);
  assert.ok(cast.nativeFx.x-cast.nativeFx.from.x>=3, 'casts from beyond dagger range');
  assert.equal(hit.at-cast.at,.2);
  assert.equal(r.damage,Number(hit.text));
  assert.equal(hasOriginalCombatAudio('th_throw_stone'),false);
  assert.equal(r.actorFxAt(.25).motion,'fist');
});

test('Sand Attack plays the original Blind clip only as a status, not as a dedicated cast',()=>{
  const r=createCombatReplay('sand_attack');
  const blind=r.events.filter(e=>e.sound==='blind-status');
  assert.equal(blind.length,1);
  assert.equal(blind[0].kind,'status');
  assert.equal(blind[0].text,'Blind');
  assert.equal(combatAudioCue(blind[0],r.mapId),'blind-status');
  assert.equal(hasOriginalCombatAudio('sand_attack'),false);
  assert.equal(reviewSkill('sand_attack').visual,'custom');
  assert.equal(reviewSkill('sand_attack').audio,'contextual');
});

test('Thief and Assassin replay separate weapon-hidden attack and nonattacking actor states',()=>{
  const body={metadata:{actions:{fist0:{},swing0:{},attack0:{}}}};
  const older={metadata:{actions:{attack0:{}}}};
  assert.equal(attackRoute(body,'unarmed-fist',0,'Dagger'),'fist0');
  assert.equal(attackRoute(body,'unarmed-swing',0,'Dagger'),'swing0');
  assert.equal(attackRoute(older,'unarmed-fist',0,'Dagger'),'attack0');
  assert.equal(createCombatReplay('envenom').actorFxAt(.25).motion,'swing');
  const hide=createCombatReplay('hiding'),edp=createCombatReplay('edp');
  assert.equal(hide.actorFxAt(.25).alpha,.62);
  assert.equal(edp.poseAt(.25).motion,'idle');
  assert.equal(edp.actorFxAt(.25).alpha,.73);
  assert.equal(edp.actorFxAt(.25,true).alpha,1);
  assert.equal(edp.damage,0);
  assert.equal(reviewSkill('edp').visual,'state');
  assert.ok(createCombatReplay('meteor_assault_cross').damage>0);
});
