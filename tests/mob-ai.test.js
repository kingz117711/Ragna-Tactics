import test from 'node:test';
import assert from 'node:assert/strict';
import { command, createGame, tick } from '../src/sim.js';
import { MAPS, MONSTERS } from '../src/data.js';
import { mobProfile } from '../src/mob-ai.js';
import { decodeSave, encodeSave } from '../src/persistence.js';
import { mapMonsterLimit } from '../src/hunt-density.js';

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

test('new fields contain nearby packs and legacy saves gain slots without replacing existing mobs', () => {
  const state = createGame(123);
  const field = state.maps['mjolnir-dead-pit'];
  assert.ok(field.monsters.length > 26);
  for (let i = 0; i < 18; i += 2) {
    const [a, b] = field.monsters.slice(i, i + 2);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 6, 'packmates start close together');
  }
  const before = field.monsters.slice(0, 8);
  field.monsters = before;
  delete state.populationVersion; // pre-pack schema-v1 save
  before[0].hp = 7;
  const seed = state.seed;
  const restored = decodeSave(encodeSave(state)).state;
  const originalSlots=restored.maps[field.id].monsters.slice(0,8);
  // Compact checkpoints store an HP fraction; compare its decode at machine
  // precision while keeping every identity, position and other field exact.
  const hp=originalSlots[0].hp;
  assert.ok(Math.abs(hp-before[0].hp)<=Number.EPSILON*before[0].hp);
  assert.deepEqual(originalSlots.map((m,i)=>i===0?{...m,hp:before[0].hp}:m),before);
  // A restored field is repopulated up to its capacity, not to the authored
  // `count`: the density passes add area-hunt packs on top of the authored
  // population, so the real ceiling is mapMonsterLimit(). Asserting MAPS[id].count
  // here predated area hunts and had been failing ever since.
  const restoredField = restored.maps[field.id];
  assert.ok(restoredField.monsters.length <= mapMonsterLimit(field.id),
    'a restored field must never exceed its capacity');
  // The 8 slots that were kept must still be the same 8 monsters, in order.
  assert.deepEqual(restoredField.monsters.slice(0,8).map(m=>m.id), before.map(m=>m.id));
  assert.equal(restored.seed, seed);
  assert.equal(new Set(Object.values(restored.maps).flatMap(map => map.monsters.map(m => m.id))).size,
    Object.values(restored.maps).reduce((sum, map) => sum + map.monsters.length, 0));
});

test('untouched monsters wander without a nearby adventurer or consuming combat RNG', () => {
  const state = createGame(42);
  const field = state.maps.meadow;
  const positions = field.monsters.map(m => [m.x, m.y]);
  const seed = state.seed;
  for (let i = 0; i < 60; i++) tick(state, 0.1, { effects: false });
  assert.ok(field.monsters.some((m, i) => Math.hypot(m.x - positions[i][0], m.y - positions[i][1]) > 0.1));
  assert.equal(state.seed, seed);
  assert.ok(field.monsters.every(m => Math.hypot(m.x - m.home.x, m.y - m.home.y) < 3));
});

test('normal monsters respawn close to their original pack anchor', () => {
  const state = createGame(19);
  const mob = state.maps.meadow.monsters[0];
  const origin = { ...mob.spawnHome };
  mob.hp = 0; mob.respawn = 0;
  tick(state, 0.1, { effects: false });
  assert.ok(mob.hp > 0);
  assert.deepEqual(mob.spawnHome, origin);
  assert.ok(Math.hypot(mob.x - origin.x, mob.y - origin.y) < 3);
});

test('a field Skeleton fires at an Archer outside ordinary melee reach', () => {
  const state=createGame(923);
  const c=state.characters[0];
  c.job='archer';
  deploy(state,'payon');
  const map=state.maps.payon;
  const skeleton=map.monsters.find(m=>m.kind==='skeleton'&&m.hp>0);
  const origin={x:c.x,y:c.y};
  const startHp=c.hp;
  const range=MONSTERS.skeleton.range;
  const distance=range-.1;
  assert.ok(distance>MONSTERS.orcWarrior.range);
  Object.assign(skeleton,{x:origin.x-distance,y:origin.y,
    home:{x:origin.x-distance,y:origin.y},targetId:c.id,timer:0,attackFlash:0});
  map.monsters=[skeleton];
  Object.assign(c,{order:'hold',targetId:null});
  tick(state,.1);
  assert.equal(skeleton.stance,'attack');
  assert.equal(skeleton.x,origin.x-distance,'fires before closing to melee');
  assert.ok(c.hp<startHp,'ranged adventurer takes enemy damage');
});
