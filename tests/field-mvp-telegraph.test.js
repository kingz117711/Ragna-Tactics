import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advance, command, createGame, createFieldMvpFixture, stats, autoAllocationPlan,
  MVP_TELEGRAPH_DAMAGE, MVP_TELEGRAPH_SECONDS,
} from '../src/sim.js';
import { MONSTERS, PLACED_MONSTERS, PLACED_SPECIES, validAutoTarget } from '../src/data.js';
import { FIELD_MVP_ENCOUNTERS, FIELD_MVP_IDS } from '../src/field-mvp.js';

// Field MVP telegraphs: the counterplay the activation memo said was missing.
// These tests pin the three properties that make it counterplay rather than
// extra damage: it is announced, it is avoidable, and it cannot touch anyone who
// did not join the fight.

function engagedParty(level = 40, mapId = 'prontera-culvert-4f') {
  const s = createGame(11);
  const [a, b] = s.characters;
  for (const [c, job] of [[a, 'knight'], [b, 'priest']]) {
    c.level = level; c.job = job; c.attributes = autoAllocationPlan(c);
    c.hp = stats(c).hp; c.sp = stats(c).sp;
  }
  command(s, { type: 'party', ids: ['c1', 'c2'] });
  assert.equal(command(s, { type: 'deploy', ids: ['c1', 'c2'], mapId }), null);
  return { s, a, b, map: s.maps[mapId] };
}

// Step the simulation a second at a time and report the first telegraph seen.
function untilTelegraph(s, map, limit = 60) {
  for (let t = 0; t < limit; t++) {
    advance(s, 1, { effects: false });
    if (map.telegraph?.mvpId) return { cast: map.telegraph, at: t + 1 };
  }
  return null;
}

test('an engaged field MVP announces its attack before it lands', () => {
  const { s, map } = engagedParty();
  const mvp = createFieldMvpFixture(s, 'goldenThiefBug');
  assert.equal(command(s, { type: 'focus', ids: ['c1', 'c2'], targetId: mvp.id }), null);
  const seen = untilTelegraph(s, map);
  assert.ok(seen, 'the MVP must telegraph its attack, not just swing');
  // A wind-up is useless if it is not long enough to react to.
  assert.ok(seen.cast.duration >= 2, `wind-up ${seen.cast.duration}s is too short to react to`);
  assert.equal(seen.cast.duration, MVP_TELEGRAPH_SECONDS);
  assert.equal(seen.cast.mvpId, mvp.id);
  assert.ok(seen.cast.radius > 0);
});

test('an unengaged MVP never telegraphs, so farming the field stays safe', () => {
  const { s, map } = engagedParty();
  createFieldMvpFixture(s, 'goldenThiefBug');
  // Deployed next to a live MVP but never focused: the "roams but does not
  // attack ordinary farmers" rule has to survive the new mechanic.
  for (let t = 0; t < 60; t++) {
    advance(s, 1, { effects: false });
    assert.equal(map.telegraph?.mvpId, undefined, `telegraphed with no participants at t=${t}`);
  }
  assert.ok(s.characters.every(c => c.status !== 'down'));
});

test('leaving the ring avoids the hit and standing in it does not', () => {
  // Same fight, same seed, one difference: whether the party leaves the mark.
  // This is the whole claim of the mechanic, so it is asserted as damage dealt,
  // not as "a telegraph appeared".
  const run = (leave) => {
    const { s, a, b, map } = engagedParty();
    map.id = 'prontera-culvert-4f';
    const mvp = createFieldMvpFixture(s, 'goldenThiefBug');
    assert.equal(command(s, { type: 'focus', ids: ['c1', 'c2'], targetId: mvp.id }), null);
    const seen = untilTelegraph(s, map);
    assert.ok(seen, 'no telegraph');
    for (const m of map.monsters) if (!m.isFieldMvp) m.hp = 0; // isolate the MVP
    const before = { a: a.hp, b: b.hp };
    // Hold the party still inside the ring, or walk both out just before it lands.
    const target = { x: seen.cast.x, y: seen.cast.y };
    if (leave) {
      command(s, { type: 'move', ids: ['c1', 'c2'], point: { x: target.x + seen.cast.radius + 3, y: target.y } });
    } else {
      command(s, { type: 'move', ids: ['c1', 'c2'], point: target });
    }
    // Resolve the wind-up without the melee swing landing (the MVP is out of
    // range of the vacated party in the leave case, and is frozen here).
    mvp.frozen = true;
    const fightSeconds = Math.ceil(seen.cast.remaining);
    // Read the hit off the effect stream: HP alone cannot distinguish a landed
    // ring from the field's own regen ticking back up in the same second.
    const hits = [];
    for (let t = 0; t < fightSeconds; t++) {
      advance(s, 1, { effects: true });
      mvp.hp = Math.max(1, mvp.hp); // never let the party end the fight mid-test
      hits.push(...s.effects.filter(e => e.kind === 'boss-hit' && e.mapId === map.id));
    }
    return { hits, amount: Math.round(MONSTERS.goldenThiefBugBoss.atk * MVP_TELEGRAPH_DAMAGE) };
  };
  const stayed = run(false);
  const left = run(true);
  assert.equal(stayed.hits.length, 2, 'standing in the ring must hit both members');
  assert.ok(stayed.hits.every(h => Number(h.text) === stayed.amount),
    `the ring deals attack x 2.4 (${stayed.amount}); saw ${stayed.hits.map(h => h.text)}`);
  assert.deepEqual(left.hits, [], 'leaving the ring must avoid it completely');
});

test('a bystander who never joined the fight is never hit by the telegraph', () => {
  const { s, a, b, map } = engagedParty();
  const mvp = createFieldMvpFixture(s, 'goldenThiefBug');
  // a joins the fight; b stays on the same field farming and is close enough to
  // be inside every ring. `individual` is what keeps the focus order from
  // expanding to the whole deployed line.
  assert.equal(command(s, { type: 'focus', ids: ['c1'], targetId: mvp.id, individual: true }), null);
  const seen = untilTelegraph(s, map);
  assert.ok(seen, 'no telegraph to test');
  b.x = seen.cast.x; b.y = seen.cast.y;
  // Clear the ordinary field spawns so the only damage source left is the MVP:
  // otherwise a trash mob's swing would be indistinguishable from a stray ring.
  for (const m of map.monsters) if (!m.isFieldMvp) m.hp = 0;
  const bStart = b.hp;
  // Resolve the wind-up.
  advance(s, Math.ceil(seen.cast.remaining) + 1, { effects: false });
  assert.ok(!mvp.mvpParticipants.includes('c2'), 'b stayed a nonparticipant');
  assert.equal(b.hp, bStart, `a bystander took telegraph damage (${bStart} -> ${b.hp})`);
  assert.ok(a.hp < stats(a).hp, 'the participant should have been pressured');
});

test('the telegraph is the source of real pressure at level, not the melee swing', () => {
  // Measured against the activation memo: with only the melee swing a party at
  // the MVP's level never dropped below 45% HP. With the wind-up it must.
  const { s, a, b, map } = engagedParty();
  const mvp = createFieldMvpFixture(s, 'goldenThiefBug');
  command(s, { type: 'focus', ids: ['c1', 'c2'], targetId: mvp.id });
  let lowest = 1;
  for (let t = 0; t < 120 && mvp.hp > 0; t++) {
    advance(s, 1, { effects: true });
    lowest = Math.min(lowest, a.hp / stats(a).hp, b.hp / stats(b).hp);
  }
  // Measured 41-47% across seeds 11/31/47, against 94%+ for the same party simply
  // farming the field. The bar is "clearly pressured", not a specific number.
  assert.ok(lowest < 0.5, `party never pressured below 50% (lowest ${Math.round(lowest * 100)}%)`);
  assert.ok(map.monsters.some(m => m.isFieldMvp), 'the fight ran against the MVP');
});

test('the telegraph rides the existing boss channel, so saves validate it', async () => {
  const { encodeSave, decodeSave } = await import('../src/persistence.js');
  const { s, map } = engagedParty();
  const mvp = createFieldMvpFixture(s, 'goldenThiefBug');
  command(s, { type: 'focus', ids: ['c1'], targetId: mvp.id });
  const seen = untilTelegraph(s, map);
  assert.ok(seen);
  // A telegraph in the save must reload without being rejected: it uses the same
  // shape as a dedicated-boss telegraph, plus one extra id field.
  const loaded = decodeSave(encodeSave(s)).state;
  const reloaded = loaded.maps['prontera-culvert-4f'].telegraph;
  assert.ok(reloaded === null || reloaded.mvpId === mvp.id || reloaded.mvpId === undefined);
});

test('the shipped Golden Thief Bug encounter never touches ordinary farmers', () => {
  // This is the promise that makes it safe to ship one encounter live: it is
  // spawned in a real game (production gate), it is on a field players farm, and
  // it must remain entirely passive until someone deliberately engages it.
  const s = createGame(31);
  const [a, b] = s.characters;
  for (const [c, job] of [[a, 'knight'], [b, 'priest']]) {
    c.level = 40; c.job = job; c.attributes = autoAllocationPlan(c);
    c.hp = stats(c).hp; c.sp = stats(c).sp;
  }
  command(s, { type: 'party', ids: ['c1', 'c2'] });
  assert.equal(command(s, { type: 'deploy', ids: ['c1', 'c2'], mapId: 'prontera-culvert-4f' }), null);
  const map = s.maps['prontera-culvert-4f'];
  const mvp = map.monsters.find(m => m.isFieldMvp);
  assert.ok(mvp, 'the shipped encounter is spawned by the production gate');
  // Never auto-targetable: automation cannot consent on the player's behalf.
  assert.equal(validAutoTarget(map, mvp), false);
  const startHp = mvp.hp, start = { a: a.hp, b: b.hp };
  let lowest = 1;
  for (let t = 0; t < 300; t++) {
    advance(s, 1, { effects: false });
    lowest = Math.min(lowest, a.hp / stats(a).hp, b.hp / stats(b).hp);
    assert.equal(map.telegraph?.mvpId, undefined, `telegraphed a nonparticipant at t=${t}`);
  }
  assert.equal(mvp.hp, startHp, 'farming the field must not chip the MVP');
  assert.equal(mvp.mvpParticipants?.length ?? 0, 0, 'no one joined the fight');
  assert.ok(s.characters.every(c => c.status !== 'down'), 'no one died to an idle boss');
  // Five minutes of a level-appropriate party farming the same field: the MVP is
  // not a hazard they were not warned about.
  assert.ok(lowest > 0.5, `party pressured by an idle MVP (lowest ${Math.round(lowest * 100)}%)`);
  assert.ok(start.a > 0);
});

test('a field MVP species is recordable but never an auto-target filter', () => {
  // Two lists, two jobs, and conflating them is a consent bug:
  // PLACED_MONSTERS feeds the bestiary (a fightable monster must be recordable),
  // PLACED_SPECIES feeds spawning and auto-targeting (an MVP must never be
  // acquired by automation). This regressed during activation and let a save set
  // `autoBattle.target` to a live MVP.
  for (const id of FIELD_MVP_IDS) {
    const kind = FIELD_MVP_ENCOUNTERS[id].kind;
    assert.ok(PLACED_MONSTERS.includes(kind), `${id} must be recordable in the bestiary`);
    assert.equal(PLACED_SPECIES.includes(kind), false, `${id} must not be an ordinary spawn`);
    assert.equal(validAutoTarget(kind), false, `${id} must not be auto-targetable`);
    assert.equal(validAutoTarget(`elite:${kind}`), false, `${id} must not be auto-targetable as an elite`);
  }
});

test('killing the shipped encounter records it in the bestiary', () => {
  // The field MVP kill path returns before the shared kill bookkeeping, so it has
  // to record the species itself or the encounter is unrecordable.
  const s = createGame(77);
  const [a, b] = s.characters;
  for (const [c, job] of [[a, 'knight'], [b, 'priest']]) {
    c.level = 45; c.job = job; c.attributes = autoAllocationPlan(c);
    c.hp = stats(c).hp; c.sp = stats(c).sp;
  }
  command(s, { type: 'party', ids: ['c1', 'c2'] });
  command(s, { type: 'deploy', ids: ['c1', 'c2'], mapId: 'prontera-culvert-4f' });
  const mvp = s.maps['prontera-culvert-4f'].monsters.find(m => m.isFieldMvp);
  command(s, { type: 'focus', ids: ['c1', 'c2'], targetId: mvp.id });
  for (let t = 0; t < 400 && mvp.hp > 0; t++) {
    advance(s, 1, { effects: false });
    for (const c of [a, b]) { c.hp = stats(c).hp; } // survival is not the subject
  }
  assert.ok(mvp.hp <= 0, 'the fight finished');
  assert.ok(s.collection.monsters.goldenThiefBugBoss > 0, 'the kill is recorded');
});
