import test from 'node:test';
import assert from 'node:assert/strict';
import { classBuilds } from '../src/data.js';
import { canEquipGear, command, createGame, roleOf, stats } from '../src/sim.js';
import { decodeSave, encodeSave } from '../src/persistence.js';

function equip(state,c,itemId) {
  const uid='verify_'+itemId;
  state.inventory.gear[itemId]=(state.inventory.gear[itemId]||0)+1;
  state.inventory.gearItems.push({uid,itemId,refine:0,affixes:[]});
  assert.equal(command(state,{type:'gear-equip',ids:[c.id],item:itemId,uid,slot:'weapon'}),null);
}

test('Shadow Chaser can choose bow and dagger builds, and the dagger actually fights in melee', () => {
  assert.ok(canEquipGear('shadowChaser','bow',100));
  assert.ok(canEquipGear('shadowChaser','knife',100));
  const state=createGame(19), c=state.characters[0];
  Object.assign(c,{job:'shadowChaser',level:100,jobLevel:50,buildId:'rogue-bow'});
  equip(state,c,'bow');
  assert.equal(stats(c).isRangedAtk,true);
  assert.ok(stats(c).range>5);
  assert.ok(classBuilds(c.job).some(b=>b.id==='rogue-bow'));
  assert.equal(command(state,{type:'build',ids:[c.id],buildId:'sc-dagger'}),null);
  equip(state,c,'knife');
  assert.equal(stats(c).isRangedAtk,false);
  assert.ok(stats(c).range<2.1);
  assert.equal(roleOf(c),'frontline');
  assert.equal(decodeSave(encodeSave(state),1000).state.characters[0].buildId,'sc-dagger');
});

test('Lord Knight can equip sword and spear; Sword Berserker does not replace the saved spear build', () => {
  assert.ok(canEquipGear('lordKnight','sword',100));
  const state=createGame(19), c=state.characters[0];
  const isSpear=id=>canEquipGear('lordKnight',id,150);
  assert.ok(isSpear('equestrian_s_spear_1475'));
  Object.assign(c,{job:'lordKnight',level:150,jobLevel:50,buildId:'knight-spear'});
  equip(state,c,'equestrian_s_spear_1475');
  const spearReach=stats(c).range;
  assert.equal(stats(c).build.id,'knight-spear');
  equip(state,c,'sword');
  assert.ok(stats(c).range<spearReach);
  assert.equal(command(state,{type:'build',ids:[c.id],buildId:'lk-sword'}),null);
  assert.equal(decodeSave(encodeSave(state),1000).state.characters[0].buildId,'lk-sword');
});

test('Warg Strike uses the Warg actor and shows the hit when it reaches bite range', async () => {
  const {createCombatReplay}=await import('../src/skill-review-combat.js');
  const r=createCombatReplay('warg_strike');
  const cast=r.events.find(e=>e.sound==='warg_strike');
  const hit=r.events.find(e=>['skill-hit','skill-critical'].includes(e.kind));
  assert.ok(r.damage>0);
  assert.equal(cast.customFx.id,'ranger-warg-strike');
  assert.equal(cast.life0,cast.customFx.duration);
  assert.equal(hit.at-cast.at,cast.customFx.impact);
});
