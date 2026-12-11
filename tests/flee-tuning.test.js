import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stats } from '../src/sim.js';

// The monster hit-chance floor, mirrored from mobAi so the curve can be asserted
// without driving thousands of swings. Keep in step with src/sim.js.
const hitFloor = flee => Math.max(0.25, 0.55 - Math.max(0, flee - 0.30) * 0.45);
const hitChance = (flee, monsterAtk) =>
  Math.max(hitFloor(flee), Math.min(0.99, 0.95 + monsterAtk * 0.001 - flee));

const fleeAt = agi => {
  const s = createGame(11), c = s.characters[0];
  Object.assign(c, { job: 'assassinCross', level: 150, attributes: { agi, vit: 99 }, autoBuffEnabled: false });
  return stats(c).flee;
};

test('a plain FLEE build dodges more than the old hard 45% wall allowed', () => {
  const flee = fleeAt(119);
  assert.ok(flee > 0.5, `expected a committed build past the old wall, got ${flee}`);
  // Regular monsters carry roughly 0.06 of accuracy, so the flat floor used to
  // pin every build at 55% incoming hits from 45% dodge upward.
  assert.ok(hitChance(flee, 60) < 0.55, 'the top of the curve must stop being dead');
});

test('low-flee characters still take exactly the hits they used to', () => {
  // Below the point where the old floor bound, nothing may change.
  for (const agi of [1, 30, 60]) {
    const flee = fleeAt(agi);
    const old = Math.max(0.55, Math.min(0.99, 0.95 + 60 * 0.001 - flee));
    assert.equal(hitChance(flee, 60), old, `agi ${agi} must be untouched`);
  }
});

test('no build becomes unhittable', () => {
  const cap = Math.min(0.80, fleeAt(119));
  const best = Math.max(hitFloor(cap), Math.min(0.99, 0.95 + 403 * 0.001 - cap));
  assert.ok(hitFloor(0.80) >= 0.25, 'the floor must never fall below 25%');
  assert.ok(hitFloor(cap) >= 0.25);
  assert.ok(best > 0.25, 'even the best dodge build is still hit');
});

test('high-ATK monsters ignore the floor, so MVPs stay dangerous to a dodger', () => {
  const flee = fleeAt(119);
  // An MVP's own accuracy term already clears the floor, so the tune does not
  // make endgame bosses harmless to a dodge build.
  assert.equal(hitChance(flee, 403), Math.min(0.99, 0.95 + 0.403 - flee));
  assert.ok(hitChance(flee, 403) > hitChance(flee, 60) + 0.1);
});

test('FLEE still comes from AGI, and gear AGI counts', () => {
  assert.ok(stats(createGame(1).characters[0]).flee >= 0.02);
  assert.ok(fleeAt(119) > fleeAt(60) && fleeAt(60) > fleeAt(30), 'AGI must keep buying dodge');
});
