import test from 'node:test';
import assert from 'node:assert/strict';
import { MONSTERS, REGULAR_COMBAT_REVISION, ELITE_ATK_MULT, priorMonsterMaxHp, monsterMaxHp, monsterAtk, monsterHitDamage } from '../src/data.js';
import { createGame } from '../src/sim.js';
import { decodeSave, encodeSave } from '../src/persistence.js';

test('normal fields gain pressure by level while starter attacks and special mobs are protected', () => {
  const poring = {kind:'poring', mapId:'meadow'};
  assert.equal(monsterAtk(poring), MONSTERS.poring.atk);
  assert.equal(monsterHitDamage(poring, 5, 80), 1);
  const orc = {kind:'orcWarrior', mapId:'orc-village'};
  const atk = monsterAtk(orc);
  assert.ok(monsterMaxHp(orc) > priorMonsterMaxHp(orc) * 1.2);
  assert.ok(atk > MONSTERS.orcWarrior.atk);
  assert.ok(monsterHitDamage(orc, atk, 135) > 1);
  assert.equal(monsterHitDamage(orc, atk, 0), atk);
  assert.ok(monsterHitDamage(orc, atk, 135, .72, .8) < monsterHitDamage(orc, atk, 135));
  for (const variant of [{isElite:true}, {isMiniBoss:true}, {isFieldMvp:true}, {mapId:'lair'}, {mapId:undefined}]) {
    const m = {...orc, ...variant}, raw = MONSTERS[m.kind].atk;
    assert.equal(monsterMaxHp(m), priorMonsterMaxHp(m));
    assert.equal(monsterAtk(m), m.isElite ? Math.round(raw * ELITE_ATK_MULT) : raw);
    assert.equal(monsterHitDamage(m, monsterAtk(m), 9999), 1);
  }
});

test('live pre-retune saves preserve full, injured and dead HP and compact area rows', () => {
  const state = createGame(41);
  const map = state.maps['clock-belfry'];
  const ordinary = map.monsters.find(m => !m.areaMob && !m.isMiniBoss && !m.isElite && !m.isFieldMvp);
  const [full, hurt, dead] = map.monsters.filter(m => m.areaMob);
  assert.ok(ordinary && full && hurt && dead);
  ordinary.hp = priorMonsterMaxHp(ordinary) * .43;
  hurt.hp = priorMonsterMaxHp(hurt) * .4;
  dead.hp = 0;
  dead.respawn = 3.5;
  const envelope = JSON.parse(encodeSave(state, 123));
  delete envelope.state.regularCombatRevision;
  // This compact full-health row was emitted before the HP curve changed.
  const slots = envelope.state.maps[map.id].monsters;
  const fullIndex = slots.findIndex(m => Array.isArray(m) && m[1] === full.huntPackSlot);
  assert.notEqual(fullIndex, -1);
  slots[fullIndex] = [Number(full.id.slice(1)), full.huntPackSlot];
  const loaded = decodeSave(JSON.stringify(envelope), 123).state;
  const byId = (save, m) => save.maps[map.id].monsters.find(row => row.id === m.id);
  assert.equal(loaded.regularCombatRevision, REGULAR_COMBAT_REVISION);
  assert.equal(byId(loaded, full).hp, monsterMaxHp(full));
  assert.ok(Math.abs(byId(loaded, ordinary).hp / monsterMaxHp(ordinary) - .43) < 1e-10);
  assert.ok(Math.abs(byId(loaded, hurt).hp / monsterMaxHp(hurt) - .4) < 1e-10);
  assert.equal(byId(loaded, dead).hp, 0);
  assert.equal(byId(loaded, dead).respawn, 3.5);
  assert.equal(byId(decodeSave(encodeSave(loaded, 123), 123).state, hurt).hp, byId(loaded, hurt).hp);
});
