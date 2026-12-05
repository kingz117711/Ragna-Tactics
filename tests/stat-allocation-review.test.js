import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statAllocationReview } from '../src/stat-allocation-review.js';
import { autoAllocationPlan, availablePoints, command, createGame } from '../src/sim.js';

function setup(inField) {
  const state = createGame(111), c = state.characters[0];
  Object.assign(c, { level: 43, job: 'thief', buildId: 'thief-assassin', attributes: { str: 6, agi: 4 } });
  if (inField) assert.equal(command(state, {type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  return [state, c];
}
for (const inField of [false, true]) test(`preview matches one actual allocation ${inField ? 'in the field' : 'in camp'}`, () => {
  const [state, c] = setup(inField);
  const draft = Object.freeze({ str: 2, int: 1 });
  const manual = { ...c.attributes, str: 8, int: 1 };
  const expected = autoAllocationPlan({ ...c, attributes:manual });
  expected.str = (expected.str || 0) + 2; expected.int = (expected.int || 0) + 1;
  const before = structuredClone(state);
  const review = statAllocationReview(c, draft);
  assert.deepEqual(state, before);
  assert.deepEqual(review.points, expected);
  assert.deepEqual(review.rows.find(row => row.id === 'str').before, 7);
  assert.equal(review.rows.find(row => row.id === 'int').manual, 1);
  assert.equal(review.rows.find(row => row.id === 'int').automatic, 0);
  const mapId = c.mapId;
  assert.equal(command(state, {type:'allocate',ids:[c.id],points:review.points}), null);
  for (const row of review.rows) assert.equal((c.attributes[row.id] || 0) + 1, row.after);
  assert.equal(c.mapId, mapId);
  assert.equal(availablePoints(c), review.remaining);
  assert.equal(review.available - review.remaining, review.cost);
  assert.notEqual(statAllocationReview(c, draft)?.key, review.key);
});
test('stale snapshots differ for selected character, build, level, attributes or manual draft; incidental combat does not change the preview', () => {
  const [, c] = setup(true), draft = { str: 1 };
  const {key} = statAllocationReview(c, draft);
  for (const change of [{id:'other'}, {buildId:'thief-rogue'}, {job:'novice'}, {level:c.level+1}, {attributes:{str:8,agi:2}}]) {
    assert.notEqual(statAllocationReview({ ...c, ...change }, draft)?.key, key);
  }
  assert.equal(statAllocationReview({ ...c, hp:c.hp-1, status:'hunting', kills:11 }, draft).key, key);
  assert.notEqual(statAllocationReview(c, { str:2 }).key, key);
  assert.equal(statAllocationReview({ ...c, status:'down' }, draft), null);
  for (const invalid of [{str:1000},{str:1.5},{str:-1},{bogus:1}]) assert.equal(statAllocationReview(c,invalid),null);
});
