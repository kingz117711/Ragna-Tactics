// The dormant band skips field monsters that cannot possibly act this step, which
// is what makes an alt-tab return cheap. It must never change the outcome: the
// only thing it may alter is the resting position of monsters far from everyone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OFFLINE_CAP, OFFLINE_CAP_LABEL, STEP } from '../src/data.js';
import { createGame, command, tick, settleOffline } from '../src/sim.js';

const team = (seed = 4242) => {
  const s = createGame(seed);
  for (const [i, c] of s.characters.slice(0, 4).entries()) {
    Object.assign(c, { level: 120, job: ['lordKnight', 'sniper', 'archbishop', 'warlock'][i], autoBuffEnabled: false });
    command(s, { type: 'deploy', ids: [c.id], mapId: 'orc-village' });
  }
  return s;
};

test('the offline cap is three hours and its label cannot drift', () => {
  assert.equal(OFFLINE_CAP, 3 * 60 * 60);
  assert.equal(OFFLINE_CAP_LABEL, '3-hour');
});

test('the cap is applied and reported, never silently exceeded', () => {
  // Asking for far more than the cap pays out exactly the cap and says so. The
  // replay itself is the expensive part, so this runs once over the cap.
  const report = settleOffline(team(), OFFLINE_CAP * 3);
  assert.equal(report.seconds, OFFLINE_CAP);
  assert.equal(report.capped, true);
});

test('far idle monsters draw no combat RNG, which is why the band is safe', () => {
  const s = createGame(4242);
  const map = s.maps.meadow;
  const c = s.characters[0];
  Object.assign(c, { level: 120, autoBuffEnabled: false, x: 0, y: 0, mapId: 'meadow' });
  for (const other of s.characters.slice(1)) other.mapId = null;
  map.monsters = map.monsters.filter(m => !m.isFieldMvp && Math.hypot(m.x - c.x, m.y - c.y) > 45);
  assert.ok(map.monsters.length > 0, 'the fixture needs monsters outside the band');
  const seed = s.seed;
  for (let i = 0; i < 50; i++) tick(s, STEP, { effects: false });
  assert.equal(s.seed, seed);
});

test('an idle monster inside the band is still ticked', () => {
  const s = createGame(4242);
  const map = s.maps.meadow;
  const c = s.characters[0];
  Object.assign(c, { level: 120, autoBuffEnabled: false, x: 0, y: 0, mapId: 'meadow' });
  for (const other of s.characters.slice(1)) other.mapId = null;
  const near = map.monsters.find(m => !m.isFieldMvp);
  Object.assign(near, { x: c.x + 2, y: c.y, home: { x: c.x + 2, y: c.y }, hp: 1e9, timer: 1e9 });
  map.monsters = [near];
  const seed = s.seed;
  for (let i = 0; i < 20; i++) tick(s, STEP, { effects: false });
  // A monster in reach acquires the player, so it both moves and spends RNG.
  assert.equal(near.targetId, c.id);
  assert.notEqual(s.seed, seed);
});

test('a replay is repeatable, so the band introduces no hidden state', () => {
  // The band must be a pure function of positions, not of anything cached from a
  // previous run. Two identical replays have to agree on every reward.
  const a = team(), b = team();
  const ra = settleOffline(a, 240), rb = settleOffline(b, 240);
  assert.equal(ra.kills, rb.kills);
  assert.equal(ra.zeny, rb.zeny);
  assert.equal(a.seed, b.seed);
  assert.deepEqual(a.characters.map(c => [c.id, Math.round(c.hp), Math.round(c.baseExp || 0), c.attackSwing]),
    b.characters.map(c => [c.id, Math.round(c.hp), Math.round(c.baseExp || 0), c.attackSwing]));
});
