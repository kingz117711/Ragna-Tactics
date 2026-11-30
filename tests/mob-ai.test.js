import test from 'node:test';
import assert from 'node:assert/strict';
import { command, createGame, tick } from '../src/sim.js';
import { MAPS, MONSTERS } from '../src/data.js';
import { mobProfile } from '../src/mob-ai.js';
import { decodeSave, encodeSave } from '../src/persistence.js';

const deploy = (state, mapId) => assert.equal(command(state, { type: 'deploy', ids: ['c1'], mapId }), null);
const keepOnly = (map, selected) => {
  for (const mob of map.monsters) if (mob !== selected) { mob.hp = 0; mob.respawn = 100; }
};

test('mob profiles distinguish passive, aggressive, ranged, Elite, Mini-Boss and boss encounters', () => {
  const passive = mobProfile('poring', MONSTERS.poring, MAPS.meadow);
  assert.equal(passive.tier, 'passive');
  assert.equal(passive.passive, true);
  assert.equal(passive.aggroRadius, 0);

  const aggressive = mobProfile('orcWarrior', MONSTERS.orcWarrior, MAPS['orc-village']);
  assert.equal(aggressive.tier, 'aggressive');
  assert.equal(aggressive.aggroRadius, 5);

  const ranged = mobProfile('skeleton', MONSTERS.skeleton, MAPS.payon);
  assert.equal(ranged.tier, 'ranged');
  assert.equal(ranged.ranged, true);
  assert.ok(ranged.aggroRadius > 5);

  assert.equal(mobProfile({ kind: 'poring', isElite: true }, MONSTERS.poring, MAPS.meadow).tier, 'elite');
  assert.equal(mobProfile({ kind: 'poring', isMiniBoss: true }, MONSTERS.poring, MAPS.meadow).tier, 'mini-boss');
  assert.equal(mobProfile('baphomet', MONSTERS.baphomet, MAPS.arena).tier, 'boss');
});

test('passive mobs ignore nearby adventurers, then retaliate when directly attacked', () => {
  const state = createGame();
  deploy(state, 'meadow');
  const map = state.maps.meadow;
  const poring = map.monsters.find(mob => mob.kind === 'poring');
  keepOnly(map, poring);
  const c = state.characters[0];
  Object.assign(c, { x: poring.x + 0.5, y: poring.y, order: 'move', destination: { x: poring.x + 6, y: poring.y }, targetId: null });
  poring.timer = 100;

  tick(state, 0.1);
  assert.equal(poring.targetId, null, 'a passive Poring does not initiate combat');

  const hp = poring.hp;
  assert.equal(command(state, { type: 'focus', ids: ['c1'], targetId: poring.id }), null);
  c.attackTimer = 0;
  tick(state, 0.1);
  assert.ok(poring.hp < hp, 'the focused adventurer lands a direct hit');
  assert.equal(poring.targetId, c.id, 'the passive mob retaliates after it is struck');
});

test('aggressive mobs acquire nearby targets and abandon a chase outside their leash', () => {
  const state = createGame();
  deploy(state, 'forest');
  const map = state.maps.forest;
  const willow = map.monsters.find(mob => mob.kind === 'willow');
  keepOnly(map, willow);
  const c = state.characters[0];
  Object.assign(c, {x:willow.x+1,y:willow.y, order: 'move', destination: { x: willow.x + 6, y: willow.y }, targetId: null });
  tick(state, 0.1);
  assert.equal(willow.targetId, c.id, 'the Willow notices an adventurer in its aggro radius');

  const home = { ...willow.home };
  willow.x = home.x + 2;
  willow.y = home.y;
  c.x = home.x + 20;
  c.y = home.y;
  c.order = 'move';
  c.destination = { x: c.x + 1, y: c.y };
  tick(state, 0.1);
  assert.equal(willow.targetId, null, 'the monster drops a target beyond its home leash');
  assert.ok(Math.hypot(willow.x - home.x, willow.y - home.y) < 2, 'the monster starts returning to its saved home');
});

test('ranged mobs keep space when an adventurer crowds their firing distance', () => {
  const state = createGame();
  deploy(state, 'payon');
  const map = state.maps.payon;
  const skeleton = map.monsters.find(mob => mob.kind === 'skeleton');
  keepOnly(map, skeleton);
  const c = state.characters[0];
  Object.assign(c, {
    x: skeleton.x + 1.5, y: skeleton.y,
    order: 'move', destination: { x: skeleton.x + 8, y: skeleton.y }, targetId: null,
  });
  skeleton.targetId = c.id;
  skeleton.timer = 100;
  const beforeX = skeleton.x;

  tick(state, 0.1);
  assert.equal(skeleton.targetId, c.id);
  assert.ok(skeleton.x < beforeX - 0.01, 'the archer backs away from an adjacent target');
});

test('nearby aggressive members of the same monster pack join a fight', () => {
  const state = createGame();
  deploy(state, 'orc-village');
  const map = state.maps['orc-village'];
  const warrior = map.monsters.find(mob => mob.kind === 'orcWarrior');
  const archer = map.monsters.find(mob => mob.kind === 'orcArcher');
  keepOnly(map, warrior);
  archer.hp = MONSTERS.orcArcher.hp;
  archer.respawn = 0;
  const c = state.characters[0];
  const homeX = c.x;
  Object.assign(warrior, { x: homeX - 4.5, y: c.y, home: { x: homeX - 4.5, y: c.y }, targetId: null, timer: 100 });
  Object.assign(archer, { x: homeX - 9, y: c.y, home: { x: homeX - 9, y: c.y }, targetId: null, timer: 100 });
  Object.assign(c, { order: 'move', destination: { x: homeX + 5, y: c.y }, targetId: null });

  tick(state, 0.1);
  assert.equal(warrior.targetId, c.id, 'the nearby Warrior detects the adventurer');
  assert.equal(archer.targetId, c.id, 'the Archer assists from outside its own aggro radius');
});

test('mob home points survive saves and migrate from older saves without them', () => {
  const state = createGame();
  const mob = state.maps.meadow.monsters[0];
  const home = { ...mob.home };
  mob.x += 1;
  const restored = decodeSave(encodeSave(state)).state;
  assert.deepEqual(restored.maps.meadow.monsters[0].home, home);

  const legacyEnvelope = JSON.parse(encodeSave(state));
  delete legacyEnvelope.state.maps.meadow.monsters[0].home;
  const migrated = decodeSave(JSON.stringify(legacyEnvelope)).state.maps.meadow.monsters[0];
  assert.deepEqual(migrated.home, { x: mob.x, y: mob.y });
});
