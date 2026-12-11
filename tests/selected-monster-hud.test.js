import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/sim.js';
import { monsterMaxHp } from '../src/data.js';
import { selectedMonsterDetails, displayedMonsterSelection } from '../src/selected-monster-hud.js';

test('selected monster details follow its health and are scoped to the map', () => {
  const state = createGame();
  const field = state.maps.meadow;
  const mob = field.monsters.find(m => m.hp > 0);
  const selection = { mapId:'meadow', id:mob.id };
  const details = selectedMonsterDetails(selection, 'meadow', field);
  assert.ok(details.label);
  assert.equal(details.maxHp, monsterMaxHp(mob));
  mob.hp = details.maxHp / 2;
  assert.equal(selectedMonsterDetails(selection, 'meadow', field).percent, 50);
  assert.equal(selectedMonsterDetails(selection, 'forest', field), null);
  mob.hp = 0;
  assert.equal(selectedMonsterDetails(selection, 'meadow', field), null);
  assert.equal(selectedMonsterDetails(selection, 'meadow', {monsters:[]}), null);
});


test('auto-battle target follows selected adventurer and falls back safely', () => {
  const state=createGame(), field=state.maps.meadow;
  const [a,b]=field.monsters.filter(m=>m.hp>0);
  const [first,second]=state.characters;
  Object.assign(first,{mapId:'meadow',targetId:a.id,hp:100});
  Object.assign(second,{mapId:'meadow',targetId:b.id,hp:100});
  assert.equal(displayedMonsterSelection(null,'meadow',field,[first,second],new Set([second.id])).id,b.id);
  b.hp=0;
  assert.equal(displayedMonsterSelection(null,'meadow',field,[first,second],new Set([second.id])).id,a.id);
  first.targetId=null;
  assert.equal(displayedMonsterSelection({mapId:'meadow',id:a.id},'meadow',field,[first,second],new Set()).id,a.id);
  a.hp=0;
  assert.equal(displayedMonsterSelection(null,'meadow',field,[first,second],new Set()),null);
});


test('weakness reflects the combat affinity multiplier',()=>{
  const field={monsters:[{id:'e',kind:'fabre',mapId:'meadow',hp:10},{id:'w',kind:'poring',mapId:'meadow',hp:10}]};
  const earth=selectedMonsterDetails({mapId:'meadow',id:'e'},'meadow',field);
  const water=selectedMonsterDetails({mapId:'meadow',id:'w'},'meadow',field);
  assert.ok(earth.weaknesses.includes('fire'));
  assert.ok(water.weaknesses.includes('wind'));
});
