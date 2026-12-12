import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, command, rosterLimit} from '../src/sim.js';
import {encodeSave, decodeSave} from '../src/persistence.js';
import {MAPS} from '../src/data.js';
import {
  TAVERN_ROW_PREFIX, TAVERN_STATE_VERSION, TAVERN_GUEST_LIMIT, TAVERN_RELOAD,
  tavernHireCost, hasTavernPrefix, hasTavernState, validTavernState,
} from '../src/tavern-save-protocol.js';

const stamp = 123456;
const roundtrip = s => decodeSave(encodeSave(s, stamp), stamp).state;
// Unlock all five roster slots the same way players do: three field milestones.
function unlocked(s) {
  s.milestones.forestKills = 35;
  s.milestones.miniBossKills = 15;
  const maps = Object.keys(MAPS).filter(id => !MAPS[id].boss).slice(0, 3);
  s.milestones.miniBossMaps = Object.fromEntries(maps.map(id => [id, 5]));
  return s;
}
// A full five-hero active roster (three paid recruits on top of the starters).
function roster5(s) {
  unlocked(s);
  s.inventory.zeny = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(command(s, {type: 'recruit', name: `Rookie${i}`}), null);
  assert.equal(s.characters.length, 5);
  return s;
}
const progressOf = c => ({id: c.id, name: c.name, level: c.level, exp: c.exp, job: c.job,
  jobLevel: c.jobLevel, skills: c.skills, gear: c.gear, attributes: c.attributes});

test('storing an adventurer keeps every progress field and detaches live state', () => {
  const s = createGame(7);
  const a = s.characters[0];
  Object.assign(a, {level: 42, exp: 12345});
  a.skills.first_aid = 1;
  const before = structuredClone(progressOf(a));
  assert.equal(command(s, {type: 'tavern-store', id: a.id}), null);
  assert.equal(s.characters.length, 1);
  assert.equal(s.tavern.guests.length, 1);
  assert.equal(s.version, TAVERN_STATE_VERSION);
  const g = s.tavern.guests[0];
  assert.deepEqual(progressOf(g), before);
  assert.equal(g.mapId, null);
  assert.equal(g.status, 'camp');
  assert.equal(g.order, 'farm');
  assert.equal(g.targetId, null);
  assert.equal(g.destination, null);
  assert.equal(g.cast, null);
  assert.equal(g.stance, 'idle');
  assert.equal(g.partyId, null);
  assert.equal(g.supportId, undefined);
  assert.deepEqual(g.home, {x: 0, y: 0});
  const back = roundtrip(s);
  assert.equal(back.version, TAVERN_STATE_VERSION);
  assert.deepEqual(progressOf(back.tavern.guests[0]), before);
  assert.equal(back.characters.length, 1);
});

test('state version and Tavern shape stay consistent in both directions', () => {
  // v2 without a Tavern is as invalid as v1 with guests: either shape alone
  // would let an older reader load the save and silently drop stored heroes.
  const good = createGame(8);
  assert.equal(command(good, {type: 'tavern-store', id: 'c1'}), null);
  const raw = encodeSave(good, stamp);
  assert.doesNotThrow(() => decodeSave(raw, stamp));
  const env = JSON.parse(raw);
  const v1 = structuredClone(env);
  v1.state.version = 1;
  assert.throws(() => decodeSave(JSON.stringify(v1), stamp), /save is invalid/);
  const v2 = structuredClone(env);
  delete v2.state.tavern;
  assert.throws(() => decodeSave(JSON.stringify(v2), stamp), /save is invalid/);
  const oversize = structuredClone(env);
  oversize.state.tavern.guests = Array.from({length: TAVERN_GUEST_LIMIT + 1}, (_, i) =>
    ({...oversize.state.tavern.guests[0], id: 'c' + (100 + i)}));
  assert.throws(() => decodeSave(JSON.stringify(oversize), stamp), /save is invalid/);
  // A single-hero save is legal now (store down to one).
  const solo = createGame(9);
  assert.equal(command(solo, {type: 'tavern-store', id: 'c1'}), null);
  assert.equal(solo.characters.length, 1);
  assert.equal(roundtrip(solo).characters.length, 1);
});

test('store refuses unknown, downed, full-Tavern and last-active requests', () => {
  const s = createGame(10);
  assert.match(command(s, {type: 'tavern-store', id: 'c9'}), /Choose an adventurer/);
  const a = s.characters[0];
  a.hp = 0; a.status = 'down';
  assert.match(command(s, {type: 'tavern-store', id: a.id}), /Revive this adventurer/);
  a.hp = 100; a.status = 'camp';
  // Two active heroes, Tavern full: the cap fires before anything else.
  s.tavern ||= {version: 1, guests: []};
  while (s.tavern.guests.length < TAVERN_GUEST_LIMIT) {
    s.tavern.guests.push({...a, id: 'c' + (100 + s.tavern.guests.length)});
  }
  assert.match(command(s, {type: 'tavern-store', id: a.id}), /Tavern is full/);
  s.tavern.guests.length = 0;
  assert.equal(command(s, {type: 'tavern-store', id: 'c1'}), null);
  assert.match(command(s, {type: 'tavern-store', id: 'c2'}), /At least one adventurer/);
});

test('recall restores the hero into an open slot with progress intact; dismiss removes for good', () => {
  const s = roster5(createGame(11));
  const a = s.characters[0];
  Object.assign(a, {level: 30, job: 'archer'});
  const before = structuredClone(progressOf(a));
  assert.equal(command(s, {type: 'tavern-store', id: a.id}), null);
  assert.match(command(s, {type: 'tavern-recall', id: 'c9'}), /not resting/);
  assert.equal(command(s, {type: 'tavern-recall', id: a.id}), null);
  assert.equal(s.characters.length, 5);
  assert.equal(s.tavern.guests.length, 0);
  assert.deepEqual(progressOf(s.characters.at(-1)), before);
  assert.equal(s.characters.at(-1).partyId, null);
  // With the roster at its limit, a stored hero cannot come back until a
  // slot opens (defense-in-depth: the store command keeps one active anyway).
  s.tavern.guests.push({...a, id: 'c60'});
  assert.match(command(s, {type: 'tavern-recall', id: 'c60'}), /No roster slot/);
  assert.match(command(s, {type: 'tavern-dismiss', id: 'c9'}), /not resting/);
  assert.equal(command(s, {type: 'tavern-dismiss', id: 'c60'}), null);
  assert.equal(s.tavern.guests.some(g => g.id === 'c60'), false);
});

test('storing a party leader reassigns the party and round-trips', () => {
  const s = roster5(createGame(12));
  assert.equal(command(s, {type: 'party', ids: ['c1', 'c2'], leaderId: 'c1', name: 'Duo'}), null);
  assert.equal(command(s, {type: 'tavern-store', id: 'c1'}), null);
  const party = s.parties.find(p => p.name === 'Duo');
  assert.equal(party.leaderId, 'c2');
  assert.equal(s.characters.find(c => c.id === 'c2').partyId, party.id);
  const back = roundtrip(s);
  assert.equal(back.parties[0].leaderId, 'c2');
  assert.equal(back.tavern.guests[0].partyId, null);
  // Storing the second member empties the party: it keeps its name and waits.
  assert.equal(command(s, {type: 'tavern-store', id: 'c2'}), null);
  assert.equal(s.parties[0].leaderId, null);
  assert.equal(roundtrip(s).parties[0].leaderId, null);
});

test('hiring costs scale with lifetime recruits, first is free, and the cap holds', () => {
  assert.equal(tavernHireCost(0), 0);
  assert.equal(tavernHireCost(1), 5000);
  assert.equal(tavernHireCost(9), 45000);
  assert.equal(tavernHireCost(10), 50000);
  assert.equal(tavernHireCost(999), 50000);
  assert.equal(tavernHireCost(-3), 0);
  assert.equal(tavernHireCost(NaN), 0);
  const s = unlocked(createGame(13));
  s.inventory.zeny = 200000;
  assert.equal(command(s, {type: 'recruit', name: 'Alpha'}), null);
  assert.equal(s.inventory.zeny, 200000); // first recruit is free
  assert.equal(s.milestones.recruitsHired, 1);
  assert.equal(command(s, {type: 'recruit', name: 'Bravo'}), null);
  assert.equal(s.inventory.zeny, 195000);
  assert.equal(command(s, {type: 'recruit', name: 'Charlie'}), null);
  assert.equal(s.inventory.zeny, 185000);
  assert.equal(s.milestones.recruitsHired, 3);
  assert.equal(s.characters.length, 5);
  // Slot full: the roster gate answers before money does.
  assert.match(command(s, {type: 'recruit', name: 'Destitute'}), /Complete milestones/);
  assert.equal(command(s, {type: 'tavern-store', id: 'c1'}), null);
  s.inventory.zeny = 0;
  assert.match(command(s, {type: 'recruit', name: 'Destitute'}), /Hiring costs 15000 Zeny/);
  s.inventory.zeny = 14999;
  assert.match(command(s, {type: 'recruit', name: 'Short'}), /Hiring costs 15000 Zeny/);
  s.inventory.zeny = 15000;
  assert.equal(command(s, {type: 'recruit', name: 'Paid'}), null);
  assert.equal(s.inventory.zeny, 0);
  assert.equal(s.milestones.recruitsHired, 4);
  // The cap keeps long careers affordable (open a slot first — the roster
  // gate answers before money does).
  assert.equal(command(s, {type: 'tavern-store', id: s.characters[0].id}), null);
  s.milestones.recruitsHired = 20;
  s.inventory.zeny = 49999;
  assert.match(command(s, {type: 'recruit', name: 'Near'}), /Hiring costs 50000 Zeny/);
  s.inventory.zeny = 50000;
  assert.equal(command(s, {type: 'recruit', name: 'Capped'}), null);
  assert.equal(s.inventory.zeny, 0);
});

test('character IDs stay unique across the active roster and Tavern guests', () => {
  const s = roster5(createGame(14));
  assert.equal(command(s, {type: 'tavern-store', id: 'c1'}), null);
  assert.equal(command(s, {type: 'tavern-store', id: 'c2'}), null);
  assert.equal(command(s, {type: 'recruit', name: 'Sixth'}), null);
  assert.equal(s.characters.at(-1).id, 'c6');
  assert.equal(command(s, {type: 'tavern-store', id: 'c3'}), null);
  assert.equal(command(s, {type: 'recruit', name: 'Seventh'}), null);
  assert.equal(s.characters.at(-1).id, 'c7');
  const ids = [...s.characters, ...s.tavern.guests].map(c => c.id);
  assert.equal(new Set(ids).size, ids.length);
  const back = roundtrip(s);
  const backIds = [...back.characters, ...back.tavern.guests].map(c => c.id);
  assert.equal(new Set(backIds).size, backIds.length);
  assert.ok(backIds.includes('c7'));
  assert.ok(backIds.includes('c1')); // stored hero survives the round trip
});

test('protocol vocabulary matches the wire contract', () => {
  assert.equal(TAVERN_ROW_PREFIX, 'rt-card-vT:');
  assert.equal(TAVERN_ROW_PREFIX.length, 11); // fixed width keeps envelope slicing aligned
  assert.equal(TAVERN_STATE_VERSION, 2);
  assert.equal(TAVERN_GUEST_LIMIT, 10);
  assert.ok(hasTavernPrefix(TAVERN_ROW_PREFIX + '{}'));
  assert.equal(hasTavernPrefix('rt-card-v6:{}'), false);
  assert.equal(hasTavernState({tavern: {version: 1, guests: []}}), true);
  assert.equal(hasTavernState({}), false);
  assert.equal(hasTavernState({tavern: null}), false);
  assert.equal(validTavernState({version: 1, guests: []}), true);
  assert.equal(validTavernState({version: 2, guests: []}), false);
  assert.equal(validTavernState({version: 1, guests: {}}), false);
  assert.equal(validTavernState(null), false);
  assert.ok(TAVERN_RELOAD.startsWith('Reload'));
});
