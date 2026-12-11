import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/sim.js';
import { monsterMaxHp } from '../src/data.js';
import { selectedMonsterDetails } from '../src/selected-monster-hud.js';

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
