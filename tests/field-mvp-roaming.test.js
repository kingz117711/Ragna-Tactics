import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, command, tick, advance, stats, createFieldMvpFixture,
  FIELD_MVP_SPAWN_GATE, fieldMvpSpawnEnabled, populateFieldMvps, populateField, ensureFieldPopulation, prepareFieldMvpRollout, settleOffline, MVP_MANUAL_REVIVE_COOLDOWN,
} from '../src/sim.js';
import { MAPS, MONSTERS, monsterMaxHp, mapBounds } from '../src/data.js';
import { FIELD_MVP_ENCOUNTERS, FIELD_MVP_IDS, FIELD_MVP_BY_MAP, fieldMvpForMap } from '../src/field-mvp.js';
import {
  FIELD_MVP_ROAM_INTERVAL, FIELD_MVP_ROAM_MARGIN, fieldMvpPhase, fieldMvpClampToTerritory,
  fieldMvpRoamLimit, fieldMvpRoamPhaseFor, fieldMvpRoamTarget,
} from '../src/field-mvp-lifecycle.js';
import { onFloor } from '../src/dungeon-navigation.js';
import { decodeSave, encodeSave } from '../src/persistence.js';

// ---------------------------------------------------------------------------
// Roaming. The registry's ten placements must be walkable end to end: an MVP
// that wanders into unwalkable ground, or that is still leashed to a nine-unit
// ring, is not the "roams its field and can be avoided" behaviour asked for.
// ---------------------------------------------------------------------------

test('roaming destinations are deterministic, walkable and inside the territory', () => {
  const s = createGame(19191);
  for (const id of FIELD_MVP_IDS) {
    const enc = FIELD_MVP_ENCOUNTERS[id];
    const zones = MAPS[enc.mapId].zones || [];
    const limit = fieldMvpRoamLimit(zones);
    // A territory is strictly larger than the old nine-unit leash, otherwise the
    // roadmap's "true roaming" complaint would not actually be answered.
    assert.ok(limit > 9, `${id} territory is wider than the old leash (${limit})`);
    const unit = { id: 'm17', isFieldMvp: true, spawnHome: { x: 0, y: 0 }, home: { x: 0, y: 0 } };
    for (let phase = 0; phase < 24; phase++) {
      const a = fieldMvpRoamTarget({ ...unit, roamPhase: phase }, { zones });
      const b = fieldMvpRoamTarget({ ...unit, roamPhase: phase }, { zones });
      assert.deepEqual(a, b, `${id} phase ${phase} is deterministic`);
      assert.ok(Math.hypot(a.x, a.y) <= limit + 1e-9, `${id} phase ${phase} stays inside the territory`);
      const clamped = fieldMvpClampToTerritory({ x: a.x * 100, y: a.y * 100 }, unit, zones);
      assert.ok(Math.hypot(clamped.x, clamped.y) <= limit + 1e-9, `${id} a runaway point is pulled back`);
    }
    // Coverage: the walk must reach well past the old nine-unit ring, or the
    // encounter is still effectively parked.
    const reach = Math.max(...Array.from({ length: 64 }, (_, phase) =>
      Math.hypot(...Object.values(fieldMvpRoamTarget({ ...unit, roamPhase: phase }, { zones })))));
    assert.ok(reach > 9, `${id} actually reaches past the old leash (${reach})`);
  }
  assert.equal(fieldMvpRoamPhaseFor(0), 0);
  assert.equal(fieldMvpRoamPhaseFor(FIELD_MVP_ROAM_INTERVAL - 0.01), 0);
  assert.equal(fieldMvpRoamPhaseFor(FIELD_MVP_ROAM_INTERVAL), 1);
  assert.equal(fieldMvpRoamLimit([]), FIELD_MVP_ROAM_MARGIN, 'a zone-less map still has a bounded territory');
});

test('a live field MVP walks its field without ever stepping off the floor', () => {
  const s = createGame(20212);
  const enc = FIELD_MVP_ENCOUNTERS.drake;
  const map = s.maps[enc.mapId];
  const m = createFieldMvpFixture(s, enc.id);
  const start = { x: m.x, y: m.y };
  const bounds = mapBounds(enc.mapId);
  let moved = 0;
  for (let i = 0; i < 90 * 4; i++) {
    tick(s);
    assert.ok(onFloor(enc.mapId, m), `stepped onto unwalkable ground at ${m.x.toFixed(2)},${m.y.toFixed(2)}`);
    assert.ok(Math.abs(m.x) <= bounds.x && Math.abs(m.y) <= bounds.y, 'and stayed inside the map');
    moved = Math.max(moved, Math.hypot(m.x - start.x, m.y - start.y));
  }
  assert.ok(moved > 9, `the MVP travels well beyond the old nine-unit leash (${moved.toFixed(2)})`);
  assert.ok(Math.hypot(m.x - m.spawnHome.x, m.y - m.spawnHome.y) <= fieldMvpRoamLimit(MAPS[enc.mapId].zones) + 1e-6,
    'but never leaves its territory');
  assert.equal(m.targetId, null, 'and never acquires anyone while roaming');
  assert.deepEqual(m.mvpParticipants, []);
});

// ---------------------------------------------------------------------------
// Wi(e)pe and recovery. Everyone down = the boss walks home, keeps the roster
// and its damage, and each character keeps its own revive deadline.
// ---------------------------------------------------------------------------

test('a full wipe keeps the roster and revive deadlines, and the boss walks home', () => {
  const s = createGame(30313);
  const enc = FIELD_MVP_ENCOUNTERS.ifrit;
  const map = s.maps[enc.mapId];
  for (const c of s.characters) {
    c.level = 40; c.job = 'swordsman'; c.jobLevel = 20;
    c.skills = { bash: 1 }; c.activeSkill = 'bash'; c.activeSkills = ['bash'];
    c.hp = stats(c).hp; c.sp = stats(c).sp;
    c.tactics.autoSkill = false; c.tactics.retreatAt = 0; c.potions = 0;
    assert.equal(command(s, { type: 'deploy', ids: [c.id], mapId: map.id }), null);
  }
  const m = createFieldMvpFixture(s, enc.id, { at: s.characters[0] });
  const pos = { x: s.characters[0].x, y: s.characters[0].y };
  for (const mob of map.monsters) Object.assign(mob, { ...pos, home: { ...pos }, spawnHome: { ...pos }, respawn: 99, hp: 0 });
  map.monsters = [m];
  m.home = { ...pos }; m.spawnHome = { ...pos }; m.hp = monsterMaxHp(m); m.timer = 99; m.respawn = 0;
  for (const c of s.characters) { c.x = pos.x; c.y = pos.y; c.home = { ...pos }; c.order = 'hold'; c.targetId = null; c.attackTimer = 0; }

  assert.equal(command(s, { type: 'focus', ids: ['c1', 'c2'], targetId: m.id }), null);
  assert.deepEqual(m.mvpParticipants, ['c1', 'c2']);
  m.hp = Math.round(monsterMaxHp(m) * 0.6);
  const hurt = m.hp;
  // The boss has been pulled away from its spawn point during the fight.
  m.x = m.spawnHome.x + 10; m.y = m.spawnHome.y;
  // Both fighters go down without leaving the field.
  for (const c of s.characters) { c.hp = 0; c.status = 'down'; }
  tick(s);
  // The roster is deliberately kept, so a revive resumes the same encounter.
  assert.deepEqual(m.mvpParticipants, ['c1', 'c2']);
  assert.equal(m.hp, hurt, 'a wipe is not a free heal');
  assert.equal(m.mvpPhase, 'reengaging');
  assert.equal(m.targetId, null, 'and the boss stops chasing corpses');
  // With nobody standing the boss settles into an ordinary roam: the territory
  // is walkable ground a player can cross again, so the encounter is not lost.
  m.x = m.spawnHome.x + 12; m.y = m.spawnHome.y;
  const at = Math.hypot(m.x - m.spawnHome.x, m.y - m.spawnHome.y);
  advance(s, 20, { effects: false });
  assert.ok(Math.hypot(m.x - m.spawnHome.x, m.y - m.spawnHome.y) < at, 'the boss walks back toward its spawn point');
  assert.equal(m.mvpPhase, 'roaming', 'and resumes roaming once it is home');
  // Manual revival is still allowed and still charges its cooldown.
  assert.equal(command(s, { type: 'revive', ids: ['c1'] }), null);
  assert.equal(s.characters[0].manualReviveReadyAt, s.time + MVP_MANUAL_REVIVE_COOLDOWN);
  tick(s);
  assert.equal(fieldMvpPhase(m), 'engaged', 'a standing participant re-engages the same encounter');
  assert.equal(m.hp, hurt, 'and the damage it took is still there');
});

// ---------------------------------------------------------------------------
// Production spawn gate. Default off is a promise the roadmap makes, so it gets
// an explicit test rather than relying on "nobody called it".
// ---------------------------------------------------------------------------

test('the production spawn gate is closed by default and cannot admit art-less encounters', () => {
  assert.deepEqual([...FIELD_MVP_SPAWN_GATE.enabled], []);
  assert.equal(FIELD_MVP_SPAWN_GATE.allArtReady, false);
  for (const id of FIELD_MVP_IDS) {
    const enc = FIELD_MVP_ENCOUNTERS[id];
    assert.equal(fieldMvpSpawnEnabled(enc), false, `${id} does not spawn by default`);
  }
  // A blocked encounter cannot be enabled by naming it: art is a hard gate.
  for (const id of FIELD_MVP_IDS.filter(id => !FIELD_MVP_ENCOUNTERS[id].artReady)) {
    assert.equal(fieldMvpSpawnEnabled(FIELD_MVP_ENCOUNTERS[id], { enabled: [id], allArtReady: true }), false,
      `${id} has no authentic art and must refuse to spawn`);
  }
  // Nor does a fresh game contain one, on any registered map.
  const s = createGame(51515);
  for (const enc of Object.values(FIELD_MVP_ENCOUNTERS)) {
    assert.equal(s.maps[enc.mapId].monsters.some(m => m.isFieldMvp), false, enc.id);
  }
});

test('an explicitly enabled encounter spawns once, additively, and survives a reload', () => {
  const s = createGame(52525);
  const enc = FIELD_MVP_ENCOUNTERS.eddga;
  const map = s.maps[enc.mapId];
  const ordinary = structuredClone(map.monsters);
  // The gate is per-call and never persisted: enabling it is a policy decision.
  const spawned = populateFieldMvps(s, MAPS[enc.mapId], { enabled: [enc.id] });
  assert.equal(spawned.length, 1);
  assert.equal(map.monsters.length, ordinary.length + 1, 'exactly one monster is added');
  assert.deepEqual(map.monsters.slice(0, ordinary.length), ordinary, 'and nothing existing is rewritten');
  assert.equal(map.monsters.filter(m => m.isFieldMvp).length, 1);
  assert.equal(spawned[0].mvpPhase, 'roaming');
  // Idempotent: repopulating with the same gate does not stack bosses.
  populateField(s, MAPS[enc.mapId], { enabled: [enc.id] });
  assert.equal(map.monsters.filter(m => m.isFieldMvp).length, 1);
  // The instance round-trips, phase included.
  const restored = decodeSave(encodeSave(s), undefined, { fieldMvpGate: { enabled: [enc.id] } }).state;
  const back = restored.maps[enc.mapId].monsters.filter(m => m.isFieldMvp);
  assert.equal(back.length, 1);
  assert.equal(fieldMvpPhase(back[0]), 'roaming');
  assert.equal(back[0].spawnHome.x, spawned[0].spawnHome.x);
  // Every registered map still refuses the others.
  for (const id of FIELD_MVP_IDS.filter(id => id !== enc.id)) {
    assert.equal(s.maps[FIELD_MVP_ENCOUNTERS[id].mapId].monsters.some(m => m.isFieldMvp), false, id);
  }
});

test('every registered map can carry exactly one encounter, on its own map', () => {
  assert.equal(FIELD_MVP_IDS.length, 10);
  assert.equal(Object.keys(FIELD_MVP_BY_MAP).length, 10, 'no two encounters share a map');
  for (const id of FIELD_MVP_IDS) {
    const enc = FIELD_MVP_ENCOUNTERS[id];
    assert.equal(fieldMvpForMap(enc.mapId).id, id);
    assert.ok(MAPS[enc.mapId], `${id} is placed on a real map`);
    assert.ok(!MAPS[enc.mapId].boss, `${id} is a field encounter, not a dedicated boss map`);
    // A field MVP is never an ordinary species on its own map either, or the
    // consent rules would fight each other.
    assert.ok(!(MAPS[enc.mapId].species || []).includes(enc.kind), `${id} is not also a farm species`);
    if (enc.kind) assert.ok(MONSTERS[enc.kind], `${id} resolves to a real species record`);
  }
});

test('legacy saved phase cannot pin Golden Thief Bug to one roaming destination', () => {
  const s = createGame(43927);
  const enc = FIELD_MVP_ENCOUNTERS.goldenThiefBug;
  const mvp = createFieldMvpFixture(s, enc.id);
  mvp.roamPhase = 0; // old saves wrote this once, then never advanced it
  const zones = MAPS[enc.mapId].zones;
  assert.notDeepEqual(fieldMvpRoamTarget(mvp, { zones, step: 0 }), fieldMvpRoamTarget(mvp, { zones, step: 1 }));
  const visited = new Set();
  for (let i = 0; i < 650; i++) {
    tick(s);
    assert.ok(onFloor(enc.mapId, mvp));
    assert.equal(mvp.targetId, null);
    if (i >= 290 && i % 20 === 0) visited.add(`${mvp.x.toFixed(1)},${mvp.y.toFixed(1)}`);
  }
  assert.ok(visited.size > 8, 'continues patrolling late in the encounter instead of stopping at its first destination');
  assert.deepEqual(mvp.mvpParticipants, []);
});

test('a returning save gets a pilot boss once on a live occupied field, never during catch-up', () => {
  const original = createGame(816);
  const { mapId } = FIELD_MVP_ENCOUNTERS.goldenThiefBug;
  assert.equal(command(original, { type: 'deploy', ids: ['c1', 'c2'], mapId }), null);
  const { state: s } = decodeSave(encodeSave(original));
  const gate = { enabled: ['goldenThiefBug'] };
  const ordinary = structuredClone(s.maps[mapId].monsters);
  prepareFieldMvpRollout(s, true, gate);
  assert.deepEqual(s.maps[mapId].monsters, ordinary);
  prepareFieldMvpRollout(s, false, gate);
  const boss = s.maps[mapId].monsters.at(-1);
  assert.equal(boss.isFieldMvp, true);
  assert.deepEqual(boss.mvpParticipants, []);
  assert.deepEqual(s.maps[mapId].monsters.slice(0, -1), ordinary);
  prepareFieldMvpRollout(s, false, gate);
  assert.equal(s.maps[mapId].monsters.filter(m => m.isFieldMvp).length, 1);
  const restored = decodeSave(encodeSave(s), undefined, { fieldMvpGate: gate }).state;
  prepareFieldMvpRollout(restored, false, gate);
  assert.deepEqual(restored.maps[mapId].monsters.filter(m => m.isFieldMvp).map(m => m.id), [boss.id]);
});

test('legacy population top-up never counts an MVP as an ordinary monster', () => {
  const s = createGame(817);
  const { mapId } = FIELD_MVP_ENCOUNTERS.goldenThiefBug;
  const def = MAPS[mapId];
  const field = s.maps[mapId];
  field.monsters = field.monsters.slice(0, def.count - 1);
  const [boss] = populateFieldMvps(s, def, { enabled: ['goldenThiefBug'] });
  const before = structuredClone(field.monsters);
  ensureFieldPopulation(s, def);
  assert.equal(field.monsters.filter(m => !m.isFieldMvp).length, def.count);
  assert.deepEqual(field.monsters.slice(0, -1), before);
  assert.equal(field.monsters.find(m => m.isFieldMvp), boss);
});

test('the full allowlist admits all ten real placements without enrolling ordinary farmers', () => {
  const gate = { enabled: FIELD_MVP_IDS };
  const names = new Set();
  for (const id of FIELD_MVP_IDS) {
    const enc = FIELD_MVP_ENCOUNTERS[id], s = createGame(94), c = s.characters[0];
    assert.ok(enc.warning);
    assert.equal(names.has(enc.warning), false);
    names.add(enc.warning);
    assert.equal(command(s, { type: 'deploy', ids: [c.id], mapId: enc.mapId }), null);
    const field = s.maps[enc.mapId];
    const before = field.monsters.length;
    prepareFieldMvpRollout(s, false, gate);
    prepareFieldMvpRollout(s, false, gate);
    const boss = field.monsters.at(-1);
    assert.equal(field.monsters.length, before + 1, id);
    assert.equal(boss.kind, enc.kind);
    assert.ok(onFloor(enc.mapId, boss));
    tick(s);
    assert.deepEqual(boss.mvpParticipants, []);
    assert.equal(boss.targetId, null);
    assert.equal(field.telegraph?.mvpId, undefined);
    assert.equal(command(s, { type: 'focus', ids: [c.id], targetId: boss.id }), null);
    assert.deepEqual(boss.mvpParticipants, [c.id]);
    const loaded = decodeSave(encodeSave(s), undefined, { fieldMvpGate: gate }).state;
    settleOffline(loaded, 0);
    const back = loaded.maps[enc.mapId].monsters.find(m => m.id === boss.id);
    assert.equal(back.hp, monsterMaxHp(back));
    assert.deepEqual(back.mvpParticipants, []);
    assert.equal(loaded.maps[enc.mapId].telegraph, null);
  }
});

test('withdrawing a living rollout clears focus and warning without deleting earned records', () => {
  const s = createGame(95), c = s.characters[0];
  const { id, mapId } = FIELD_MVP_ENCOUNTERS.goldenThiefBug;
  const gate = { enabled: [id] };
  assert.equal(command(s, { type: 'deploy', ids: [c.id], mapId }), null);
  prepareFieldMvpRollout(s, false, gate);
  const field = s.maps[mapId], boss = field.monsters.at(-1);
  assert.equal(command(s, { type: 'focus', ids: [c.id], targetId: boss.id }), null);
  field.telegraph = { x: c.x, y: c.y, radius: 4, remaining: 1, duration: 2, mvpId: boss.id };
  s.mvpRewards = { version: 1, bosses: { [id]: { attempts: 1, rewardedKills: 1, rewardedAt: 0, firstClearDone: true } } };
  const loaded = decodeSave(encodeSave(s)).state;
  assert.equal(loaded.maps[mapId].telegraph, null);
  assert.equal(loaded.maps[mapId].monsters.some(m => m.isFieldMvp), false);
  assert.equal(loaded.characters[0].order, 'farm');
  assert.equal(loaded.characters[0].targetId, null);
  assert.deepEqual(loaded.mvpRewards, s.mvpRewards);
  assert.deepEqual(loaded.inventory, s.inventory);
});

test('a withdrawn corpse resumes its exact cooldown, not a fresh rewarding spawn', () => {
  const s = createGame(96), c = s.characters[0];
  const { id, mapId } = FIELD_MVP_ENCOUNTERS.goldenThiefBug;
  const gate = { enabled: [id] };
  assert.equal(command(s, { type: 'deploy', ids: [c.id], mapId }), null);
  prepareFieldMvpRollout(s, false, gate);
  const field = s.maps[mapId], boss = field.monsters.at(-1);
  Object.assign(boss, { hp: 0, respawn: 147.5, mvpPhase: 'cooldown' });
  const withdrawn = decodeSave(encodeSave(s)).state;
  assert.equal(withdrawn.maps[mapId].mvpWithdrawnCooldown, 147.5);
  assert.equal(withdrawn.maps[mapId].monsters.some(m => m.isFieldMvp), false);
  settleOffline(withdrawn, 15);
  const loaded = decodeSave(encodeSave(withdrawn), undefined, { fieldMvpGate: gate }).state;
  assert.equal(loaded.maps[mapId].monsters.some(m => m.isFieldMvp), false, 'load is not a live tick');
  prepareFieldMvpRollout(loaded, false, gate);
  const back = loaded.maps[mapId].monsters.find(m => m.isFieldMvp);
  assert.equal(back.hp, 0);
  assert.equal(back.respawn, 147.5);
  assert.equal(back.mvpPhase, 'cooldown');
  assert.equal(loaded.maps[mapId].mvpWithdrawnCooldown, undefined);
});
