import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIELD_MVP_BY_MAP, FIELD_MVP_ENCOUNTERS, FIELD_MVP_IDS, FIELD_MVP_RESPAWN_SECONDS,
  fieldMvpArtReady, fieldMvpForKind, fieldMvpForMap, fieldMvpAllows,
} from '../src/field-mvp.js';
import {
  FIELD_MVP_ACTIVE_PHASES, FIELD_MVP_PHASES, fieldMvpDefeat, fieldMvpIsClaimable,
  fieldMvpJoin, fieldMvpLeave, fieldMvpPhase, fieldMvpPhaseIsCoherent,
  fieldMvpRespawnElapsed, fieldMvpResume, fieldMvpSuspend, fieldMvpWipe, applyFieldMvpPatch,
} from '../src/field-mvp-lifecycle.js';
import {
  FIELD_MVP_REWARD_COOLDOWN, commitMvpPayout, emptyMvpRewardLedger,
  fieldMvpLedgerIsSane, migrateMvpRewardLedger, resolveMvpPayout,
} from '../src/field-mvp-rewards.js';
import { MAPS, MONSTERS, monsterMaxHp, validAutoTarget } from '../src/data.js';
import { MVP_HP_MULTIPLIER } from '../src/overhaul-content.js';
import { createFieldMvpFixture, createGame, command, tick, advance, settleOffline, stats } from '../src/sim.js';
import { FIELD_MINIBOSS_REPLACEMENTS, RETIRED_FIELD_MINIBOSSES } from '../src/field-minibosses.js';
import { decodeSave, encodeSave } from '../src/persistence.js';

// The ten placements in docs/balance/MVP-PLACEMENT-PROPOSAL.md, in that order.
const APPROVED = ['goldenThiefBug','eddga','drake','osiris','pharaoh','orcLord',
  'darkLord','ifrit','detardeurus','gloomUnderNight'];

test('registry carries exactly the ten approved placements', () => {
  assert.deepEqual(FIELD_MVP_IDS, APPROVED);
  assert.equal(FIELD_MVP_IDS.length, 10);
  const maps = FIELD_MVP_IDS.map(id => FIELD_MVP_ENCOUNTERS[id].mapId);
  assert.equal(new Set(maps).size, 10, 'one MVP per map');
  for (const id of FIELD_MVP_IDS) {
    const enc = FIELD_MVP_ENCOUNTERS[id];
    assert.equal(enc.id, id);
    assert.ok(MAPS[enc.mapId], `${id} targets a real map`);
    assert.equal(MAPS[enc.mapId].boss, false, `${enc.mapId} is a field, not a boss map`);
    assert.match(enc.roMap, /^[a-z0-9_]+$/, `${id} records its source RO map`);
    assert.ok(['exact', 'varies', 'adaptation'].includes(enc.placement), id);
    assert.ok(enc.name.length > 3 && enc.notes.length > 10, `${id} is documented`);
    assert.ok(typeof enc.element === 'string' && enc.element.length > 2);
  }
  assert.equal(Object.keys(FIELD_MVP_BY_MAP).length, 10);
  for (const [mapId, id] of Object.entries(FIELD_MVP_BY_MAP)) {
    assert.equal(FIELD_MVP_ENCOUNTERS[id].mapId, mapId, 'reverse index agrees');
    assert.deepEqual(fieldMvpForMap(mapId), FIELD_MVP_ENCOUNTERS[id]);
  }
  // The registry is frozen so no module can quietly widen the shipped set.
  assert.throws(() => { FIELD_MVP_ENCOUNTERS.evilSuperMvp = {}; }, TypeError);
});

test('every registered encounter is instantiable now that all ten have authentic art', () => {
  // This used to be the guard that kept the five art-less placements from
  // silently borrowing another species' sprite. They now have their own Korean
  // client atlases, so the assertion flips: every one must construct, and must
  // construct a real, distinct atlas-backed species.
  for (const id of FIELD_MVP_IDS) {
    const enc = FIELD_MVP_ENCOUNTERS[id];
    assert.equal(fieldMvpArtReady(enc), true, `${id} must be art-ready`);
    assert.ok(MONSTERS[enc.kind], `${id} resolves to a species record`);
    assert.equal(MONSTERS[enc.kind].sprite, enc.sprite, `${id} renders the atlas it names`);
    assert.equal(MONSTERS[enc.kind].role, 'mvp', `${id} is an authored MVP, not a borrowed farm species`);
    const s = createGame(4321);
    const m = createFieldMvpFixture(s, id);
    assert.equal(m.kind, enc.kind);
    assert.equal(m.mapId, enc.mapId);
    assert.ok(m.hp > 0);
  }
  // Stats are authored from level, so a later placement must be strictly harder
  // and must follow the published curve rather than a per-species hand edit.
  const hp = FIELD_MVP_IDS.map(id => MONSTERS[FIELD_MVP_ENCOUNTERS[id].kind].hp);
  const levels = FIELD_MVP_IDS.map(id => MONSTERS[FIELD_MVP_ENCOUNTERS[id].kind].level);
  const order = levels.map((lvl, i) => i).sort((a, b) => levels[a] - levels[b]);
  for (let i = 1; i < order.length; i++) assert.ok(hp[order[i]] > hp[order[i - 1]], 'HP rises with level');
  for (const id of FIELD_MVP_IDS) {
    const stats = MONSTERS[FIELD_MVP_ENCOUNTERS[id].kind];
    assert.equal(stats.hp, Math.round((120 + stats.level * 24 + stats.level ** 2 * 9.4) * MVP_HP_MULTIPLIER), `${id} follows the MVP curve`);
    assert.equal(stats.atk, Math.round(12 + stats.level * 2.6), `${id} ATK follows the curve`);
    // An MVP must not pay a boss-role EXP multiplier; its value is the encounter.
    assert.ok(stats.exp < stats.hp / 40, `${id} is not a loot pinata`);
  }
  // And an unknown encounter still fails loudly rather than inventing one.
  assert.throws(() => createFieldMvpFixture(createGame(1), 'thereIsNoSuchEncounter'), /Unknown field MVP/);
})

test('an MVP never doubles as the miniboss or species it replaced', () => {
  for (const id of FIELD_MVP_IDS) {
    const enc = FIELD_MVP_ENCOUNTERS[id];
    const map = MAPS[enc.mapId];
    if (map.miniBoss) assert.notEqual(map.miniBoss, enc.kind, `${enc.mapId} keeps a distinct miniboss`);
    assert.ok(!(map.species || []).includes(enc.kind), `${enc.mapId} does not farm the MVP species`);
  }
  // No map may host the same species twice. An MVP that reclaimed a field does
  // so by displacing its own stand-in, never by landing beside itself.
  for (const enc of Object.values(FIELD_MVP_ENCOUNTERS)) {
    if (!enc.kind) continue;
    const map = MAPS[enc.mapId];
    const pool = [map.monster, map.alternateMonster, ...(map.species || []), map.miniBoss].filter(Boolean);
    assert.ok(pool.length > 0, `${enc.mapId} is populated`);
    const doubled = pool.filter(kind => kind === enc.kind);
    assert.deepEqual(doubled, [], `${enc.mapId} would host ${enc.kind} ${doubled.length} times alongside its MVP`);
  }
  // Every retired lookalike stays retired: the replacement miniboss is what the
  // field farms, and the old weak species is not reintroduced as a miniboss.
  for (const [mapId, rep] of Object.entries(FIELD_MINIBOSS_REPLACEMENTS)) {
    assert.equal(MAPS[mapId].miniBoss, rep.kind, `${mapId} keeps its replacement miniboss`);
    const enc = fieldMvpForMap(mapId);
    if (enc && enc.kind) assert.equal(enc.kind === rep.kind, false, `${mapId} MVP is not its own miniboss`);
  }
});

test('lifecycle: deliberate focus is the only way in, and it is idempotent', () => {
  const m = { isFieldMvp: true, mvpParticipants: [], targetId: null, respawn: 0, hp: 10, mapId: 'forest-ridge' };
  assert.equal(fieldMvpPhase(m), 'roaming');
  const next = fieldMvpJoin(m, 'c1');
  assert.deepEqual(next.mvpParticipants, ['c1']);
  assert.equal(next.mvpPhase, 'engaged');
  const twice = fieldMvpJoin(next, 'c1');
  assert.deepEqual(twice.mvpParticipants, ['c1'], 'repeated focus does not grow the roster');
  const third = fieldMvpJoin(twice, 'c2');
  assert.deepEqual(third.mvpParticipants, ['c1', 'c2'], 'patches compose as valid input');
  // Pure: inputs are untouched.
  assert.deepEqual(m.mvpParticipants, []);
  assert.equal(m.targetId, null);
  assert.equal(fieldMvpIsClaimable({ ...m, mvpPhase: 'engaged' }), true);
  assert.equal(fieldMvpPhase({ ...m, mvpParticipants: ['c1'] }), 'engaged', 'a roster implies engagement even unrecorded');
  // A bystander never consents by standing nearby.
  assert.equal(fieldMvpAllows(m, { id: 'c9', mapId: 'forest-ridge' }), false);
  assert.equal(fieldMvpAllows({ ...m, ...next }, { id: 'c1', mapId: 'forest-ridge' }), true);
  assert.equal(fieldMvpAllows({ ...m, ...next }, { id: 'c1', mapId: 'meadow' }), false, 'wrong map cannot join');
});

test('lifecycle: wipe keeps the roster, departure releases it', () => {
  const roam = { isFieldMvp: true, mvpParticipants: [], targetId: null, respawn: 0 };
  const withBoth = fieldMvpJoin(fieldMvpJoin(roam, 'c1'), 'c2');
  const wiped = fieldMvpWipe(withBoth);
  assert.equal(wiped.mvpPhase, 'reengaging');
  assert.deepEqual(wiped.mvpParticipants, ['c1', 'c2'], 'down-but-present members keep their fight and revive cooldown');
  assert.equal(wiped.targetId, null, 'nobody standing is targeted');
  assert.equal(wiped.returnHome, true);
  const oneLeft = fieldMvpLeave(wiped, 'c1');
  assert.deepEqual(oneLeft.mvpParticipants, ['c2']);
  assert.equal(oneLeft.mvpPhase, 'engaged', 'still occupied, so no reset yet');
  const allGone = fieldMvpLeave(oneLeft, 'c2');
  assert.deepEqual(allGone.mvpParticipants, []);
  assert.equal(allGone.mvpPhase, 'reengaging');
  assert.equal(fieldMvpLeave(allGone, 'nobody').mvpPhase, 'reengaging', 'leaving twice is inert');
});

test('lifecycle: offline, reload and hidden tab all put the fight down', () => {
  const live = { isFieldMvp: true, hp: 5, mvpParticipants: ['c1', 'c2'], targetId: 'c1', respawn: 0,
    statuses: { burning: { remaining: 2 } }, contributors: { c1: 30 }, threatLock: 2, attackFlash: 1, stance: 'attack' };
  const down = fieldMvpSuspend(live);
  assert.equal(down.mvpPhase, 'suspended');
  assert.deepEqual(down.mvpParticipants, []);
  assert.equal(down.targetId, null);
  assert.equal(down.restoreHp, true, 'the MVP is whole again, so no offline kill');
  assert.equal(down.clearContributors, true);
  assert.equal(down.clearThreatLock, true);
  assert.equal(down.clearCastsOn, true, 'stale character casts must be cleared too');
  assert.equal(down.returnHome, true);
  assert.equal(down.respawn, 0, 'suspension never mints a respawn timer');
  assert.equal(fieldMvpPhase(live), 'engaged', 'input untouched');

  // Suspension released the roster, so resume is roaming and needs a new focus.
  const resumed = fieldMvpResume(down);
  assert.equal(resumed.mvpPhase, 'roaming');
  assert.deepEqual(resumed.mvpParticipants, []);
  assert.equal(resumed.restoreHp, false);
  assert.equal(fieldMvpResume(live).mvpPhase, 'engaged', 'resume only applies to a suspended fight');
  // A patch applied to a live monster leaves no stale ledger behind.
  const applied = applyFieldMvpPatch(live, down);
  assert.deepEqual(applied.mvpParticipants, []);
  assert.equal(applied.contributors, undefined);
  assert.equal(applied.threatLock, undefined);
  assert.deepEqual(applied.statuses, {});
  assert.equal(applied.stance, 'idle');
  assert.deepEqual(live.contributors, { c1: 30 }, 'apply must not mutate the source either');
});

test('lifecycle: defeat is the only route to cooldown and it cannot be re-killed', () => {
  const roam = { isFieldMvp: true, hp: 0, mvpParticipants: [], targetId: null, respawn: 0 };
  const engaged = fieldMvpJoin({ ...roam, hp: 1 }, 'c1');
  const dead = fieldMvpDefeat(engaged, FIELD_MVP_RESPAWN_SECONDS);
  assert.equal(dead.mvpPhase, 'cooldown');
  assert.equal(dead.respawn, FIELD_MVP_RESPAWN_SECONDS);
  assert.equal(dead.hp, 0);
  assert.ok(FIELD_MVP_RESPAWN_SECONDS > FIELD_MVP_REWARD_COOLDOWN,
    'respawn must outlast the rewarded window so one kill cannot pay twice');
  assert.deepEqual(dead.mvpParticipants, []);
  assert.equal(fieldMvpPhase({ ...roam, ...dead }), 'cooldown');
  assert.equal(fieldMvpJoin(dead, 'c1').mvpPhase, 'roaming', 'joining a cooling-down corpse does not revive it into a fight');
  const revived = fieldMvpRespawnElapsed(dead);
  assert.equal(revived.mvpPhase, 'roaming');
  assert.equal(revived.respawn, 0);
  assert.equal(revived.restoreHp, true);
  // A dead MVP is suspended into cooldown, not healed back to full.
  const frozen = fieldMvpSuspend({ ...roam, mvpParticipants: ['c1'] }, { defeated: true });
  assert.equal(frozen.mvpPhase, 'cooldown');
  assert.equal(frozen.restoreHp, false);
  assert.equal(frozen.returnHome, false, 'a corpse does not walk anywhere');
  assert.equal(frozen.respawn, roam.respawn, 'a dead MVP keeps its own timer');
});

test('injection is explicit and idempotent per map', () => {
  const s = createGame(909);
  const first = createFieldMvpFixture(s, 'ifrit');
  const again = createFieldMvpFixture(s, 'ifrit');
  assert.equal(first.id, again.id, 'a second request returns the same encounter');
  const field = s.maps[MAPS[FIELD_MVP_ENCOUNTERS.ifrit.mapId].id];
  assert.equal(field.monsters.filter(m => m.isFieldMvp).length, 1);
  assert.equal(first.kind, 'ifrit');
  assert.equal(first.isMiniBoss, undefined);
  assert.deepEqual(first.mvpParticipants, []);
  assert.ok(fieldMvpForKind(field.id, 'ifrit'), 'the injected kind resolves back through the registry');
  assert.equal(fieldMvpForKind(field.id, 'poring'), null);
});

test('reward policy: first clear pays the bonus and opens the window', () => {
  const ledger = emptyMvpRewardLedger();
  const party = [{ id: 'c1', level: 100 }, { id: 'c2', level: 96 }];
  const won = resolveMvpPayout({ encounterId: 'eddga', participants: party, now: 1000, ledger });
  assert.equal(won.rewarded, true);
  assert.equal(won.status, 'first-clear');
  assert.equal(won.firstClear, true);
  assert.equal(won.eligibleIds.length, 2);
  assert.equal(won.rolls, 1, 'loot and tokens roll once per owner, not per character');
  assert.ok(won.sharePool > 0 && won.share > 0);
  assert.equal(won.share, won.sharePool / 2, 'the pool splits among eligible participants');

  const paid = commitMvpPayout(ledger, won, 1000);
  assert.equal(paid.bosses.eddga.firstClearDone, true);
  assert.equal(paid.bosses.eddga.rewardedKills, 1);
  assert.deepEqual(ledger.bosses, {}, 'commit returns a new ledger');
});

test('reward policy: the window blocks a second payout, then reopens', () => {
  let ledger = emptyMvpRewardLedger();
  const party = [{ id: 'c1', level: 100 }];
  ledger = commitMvpPayout(ledger, resolveMvpPayout({ encounterId: 'drake', participants: party, now: 0, ledger }), 0);

  const blocked = resolveMvpPayout({ encounterId: 'drake', participants: party, now: 599, ledger });
  assert.equal(blocked.rewarded, false);
  assert.equal(blocked.status, 'cooldown');
  assert.equal(blocked.cooldownRemaining, 1);
  assert.equal(blocked.exp, 0);

  const boundary = resolveMvpPayout({ encounterId: 'drake', participants: party, now: FIELD_MVP_REWARD_COOLDOWN, ledger });
  assert.equal(boundary.rewarded, true, 'the boundary is inclusive');
  assert.equal(boundary.status, 'rewarded', 'a repeat clear is no longer a first clear');
  // `attempts` counts recorded attempts; the blocked one was never committed.
  assert.equal(boundary.attempts, 2);

  const late = resolveMvpPayout({ encounterId: 'drake', participants: party, now: 10_000, ledger });
  assert.equal(late.rewarded, true);
  const committed = commitMvpPayout(ledger, late, 10_000);
  assert.equal(committed.bosses.drake.rewardedKills, 2);
  assert.equal(committed.bosses.drake.attempts, 2);
  assert.equal(committed.bosses.drake.kills, 2);
  // Attempts from a blocked run must not mint a reward retroactively.
  const onlyBlocked = commitMvpPayout(ledger, blocked, 599);
  assert.equal(onlyBlocked.bosses.drake.rewardedAt, 0, 'a denied attempt does not refresh the window');
  assert.equal(onlyBlocked.bosses.drake.rewardedKills, 1);
  assert.equal(onlyBlocked.bosses.drake.attempts, 2, 'but it is still recorded as an attempt');
});

test('reward policy: duplicate, ineligible and empty rosters cannot pay', () => {
  const ledger = emptyMvpRewardLedger();
  const dup = resolveMvpPayout({ encounterId: 'darkLord', now: 0, ledger,
    participants: [{ id: 'c1', level: 100 }, { id: 'c1', level: 100 }] });
  assert.equal(dup.eligibleIds.length, 1, 'a replayed participant is counted once');

  const gap = resolveMvpPayout({ encounterId: 'darkLord', now: 0, ledger,
    participants: [{ id: 'c1', level: 150 }, { id: 'c2', level: 129 }] });
  assert.deepEqual(gap.eligibleIds, ['c1'], 'the 20-level guard blocks the carry');
  assert.equal(gap.share, gap.sharePool, 'a lone eligible recipient takes the whole pool');

  const none = resolveMvpPayout({ encounterId: 'darkLord', now: 0, ledger, participants: [] });
  assert.equal(none.rewarded, false);
  assert.equal(none.status, 'no-eligible-recipients');
  const noLedger = resolveMvpPayout({ encounterId: 'darkLord', now: 0, participants: [{ id: 'c1', level: 5 }] });
  assert.equal(noLedger.rewarded, true);
  const denied = commitMvpPayout(ledger, none, 0);
  assert.equal(denied.bosses.darkLord.firstClearDone, false, 'an unwinnable farm never claims a first clear');
  assert.equal(denied.bosses.darkLord.attempts, 1);
  assert.equal(resolveMvpPayout({ encounterId: 'darkLord', now: 0, ledger: denied, participants: [{ id: 'c1', level: 5 }] }).firstClear, true,
    'a real first clear is still available after a denied attempt');
});

test('reward ledger: bounded, migratable and rejectable', () => {
  assert.deepEqual(migrateMvpRewardLedger({ version: 9 }), { version: 9, mvpRewards: emptyMvpRewardLedger() });
  const present = { mvpRewards: { version: 1, bosses: { eddga: { firstClearDone: true } } } };
  assert.equal(migrateMvpRewardLedger(present), present, 'existing data is preserved, not overwritten');
  assert.equal(fieldMvpLedgerIsSane(emptyMvpRewardLedger(), FIELD_MVP_IDS), true);
  assert.equal(fieldMvpLedgerIsSane({ version: 1, bosses: { eddga: { attempts: 3, rewardedKills: 3, rewardedAt: 12, firstClearDone: true } } }, FIELD_MVP_IDS), true);
  for (const bad of [
    null, { }, { version: 1 },
    { version: 1, bosses: [] },
    { version: 1, bosses: { notAnEncounter: { attempts: 0, rewardedKills: 0, rewardedAt: 0, firstClearDone: false } } },
    { version: 1, bosses: { eddga: { attempts: 1, rewardedKills: 2, rewardedAt: 0, firstClearDone: true } } },
    { version: 1, bosses: { eddga: { attempts: -1, rewardedKills: 0, rewardedAt: 0, firstClearDone: false } } },
    { version: 1, bosses: { eddga: { attempts: 1, rewardedKills: 0, rewardedAt: 1.5, firstClearDone: false } } },
    { version: 1, bosses: { eddga: { attempts: 1, rewardedKills: 0, rewardedAt: 0 } } },
  ]) assert.equal(fieldMvpLedgerIsSane(bad, FIELD_MVP_IDS), false, JSON.stringify(bad));
  // Growth is bounded by encounters, not by kills.
  let ledger = emptyMvpRewardLedger();
  for (let i = 0; i < 500; i++) {
    // Half of these land inside the window, so they must be denied and counted.
    const now = i * (FIELD_MVP_REWARD_COOLDOWN / 2);
    const r = resolveMvpPayout({ encounterId: 'eddga', now, ledger, participants: [{ id: 'c1', level: 100 }] });
    ledger = commitMvpPayout(ledger, r, now);
  }
  assert.equal(Object.keys(ledger.bosses).length, 1, 'bounded by encounters, not kills');
  assert.equal(ledger.bosses.eddga.attempts, 500);
  assert.ok(ledger.bosses.eddga.rewardedKills < 500, 'the window throttled most of those attempts');
  assert.ok(ledger.bosses.eddga.rewardedKills >= 250, 'and roughly every other one still paid');
});

test('the owner payout is wired to the kill path, once per window, and persists', () => {
  const ctx = arena();
  const before = structuredClone(ctx.s.inventory);
  const zeny = before.zeny, xp = ctx.a.exp, level = ctx.a.level;
  // Concentrate the fight on one participant so the assertion is unambiguous.
  assert.equal(command(ctx.s, { type: 'focus', ids: ['c1'], targetId: ctx.m.id }), null);
  ctx.m.hp = 1; ctx.a.attackTimer = 0;
  for (let i = 0; i < 40 && !ctx.m.rewarded; i++) tick(ctx.s);
  assert.equal(ctx.m.rewarded, true, 'the MVP can be put down');

  // 1. It pays through the owner ledger, not through ordinary farming.
  assert.equal(ctx.s.inventory.zeny, zeny, 'an MVP pays no ordinary zeny');
  assert.equal(ctx.s.milestones.enemiesDefeated ?? 0, 0, 'and no ordinary kill count');
  const record = ctx.s.mvpRewards.bosses.ifrit;
  assert.equal(record.rewardedKills, 1);
  assert.equal(record.firstClearDone, true, 'the first clear is recorded');
  assert.ok(ctx.a.exp > xp || ctx.a.level > level, 'the eligible participant is paid EXP');
  assert.equal(ctx.s.milestones.mvpKills, 1);
  // One roll per owner, not per character.
  assert.equal(ctx.s.inventory.materials[MONSTERS[ctx.m.kind].material],
    (before.materials[MONSTERS[ctx.m.kind].material] || 0) + 1);

  // 2. The ledger survives a save/reload, and so does the window it closes.
  const restored = decodeSave(encodeSave(ctx.s)).state;
  assert.deepEqual(restored.mvpRewards, ctx.s.mvpRewards, 'the ledger round-trips');
  assert.equal(restored.milestones.mvpKills, 1);

  // 3. A second kill inside the window is denied but still counted as an attempt,
  //    and the respawn timer is what stops the farm, not patience.
  const killsBefore = restored.mvpRewards.bosses.ifrit.rewardedKills;
  const replay = resolveMvpPayout({ encounterId: 'ifrit', participants: [{ id: 'c1', level: 30 }],
    now: Math.floor(restored.time), ledger: restored.mvpRewards });
  assert.equal(replay.rewarded, false);
  assert.equal(replay.status, 'cooldown');
  assert.equal(commitMvpPayout(restored.mvpRewards, replay, Math.floor(restored.time))
    .bosses.ifrit.rewardedKills, killsBefore, 'a denied attempt pays nothing');

  // 4. Only a contributor is paid: a bystander on the field is not.
  const roster = ctx.s.characters.map(c => ({ id: c.id, level: c.level }));
  const bystander = resolveMvpPayout({ encounterId: 'drake', participants: roster.slice(0, 1),
    now: 0, ledger: emptyMvpRewardLedger() });
  assert.deepEqual(bystander.eligibleIds, [roster[0].id], 'a lone fighter takes the whole pool');
});

test('a malformed reward ledger is rejected by save validation, not repaired', () => {
  const ctx = arena();
  ctx.m.hp = 1; ctx.a.attackTimer = 0;
  assert.equal(command(ctx.s, { type: 'focus', ids: ['c1'], targetId: ctx.m.id }), null);
  for (let i = 0; i < 40 && !ctx.m.rewarded; i++) tick(ctx.s);
  assert.ok(ctx.s.mvpRewards);
  for (const mutate of [
    ledger => { ledger.bosses.notAnEncounter = { attempts: 0, rewardedKills: 0, rewardedAt: 0, firstClearDone: false }; },
    ledger => { ledger.bosses.ifrit.rewardedKills = 5; },
    ledger => { ledger.bosses.ifrit.attempts = -1; },
    ledger => { ledger.bosses.ifrit.firstClearDone = 'yes'; },
    ledger => { ledger.bosses.ifrit.rewardedAt = 1.5; },
  ]) {
    const copy = structuredClone(ctx.s);
    mutate(copy.mvpRewards);
    assert.throws(() => decodeSave(encodeSave(copy)), /invalid/, mutate.toString());
  }
});

test('a save written before MVP payouts gains no retroactive first clear', () => {
  const s = createGame(4242);
  delete s.mvpRewards;
  delete s.milestones.mvpKills;
  delete s.milestones.mvpMaps;
  const restored = decodeSave(encodeSave(s)).state;
  assert.equal(restored.mvpRewards, undefined, 'no ledger is invented for an old save');
  assert.equal(restored.milestones.mvpKills, 0);
  assert.deepEqual(restored.milestones.mvpMaps, {});
  // The next real clear is still a first clear, and it is the player's own.
  const payout = resolveMvpPayout({ encounterId: 'eddga', participants: [{ id: 'c1', level: 40 }],
    now: 0, ledger: restored.mvpRewards });
  assert.equal(payout.firstClear, true);
});

// --- sim integration: the lifecycle must actually hold in a running game ---

function arena(seed = 31337) {
  const s = createGame(seed);
  const enc = FIELD_MVP_ENCOUNTERS.ifrit;
  const map = s.maps[enc.mapId];
  for (const c of s.characters) {
    c.level = 30; c.job = 'swordsman'; c.jobLevel = 20;
    c.skills = { bash: 1, magnum_break: 1 }; c.activeSkill = 'magnum_break'; c.activeSkills = ['magnum_break'];
    c.hp = stats(c).hp; c.sp = stats(c).sp;
    c.tactics.autoSkill = false; c.tactics.retreatAt = 0; c.potions = 0;
    assert.equal(command(s, { type: 'deploy', ids: [c.id], mapId: map.id }), null);
  }
  const m = createFieldMvpFixture(s, 'ifrit', { at: s.characters[0] });
  const normal = map.monsters.find(e => !e.isFieldMvp && e.hp > 0);
  const pos = { x: s.characters[0].x, y: s.characters[0].y };
  for (const mob of [m, normal]) Object.assign(mob, { ...pos, home: { ...pos }, spawnHome: { ...pos }, timer: 99, targetId: null, statuses: {} });
  m.hp = monsterMaxHp(m); normal.hp = monsterMaxHp(normal);
  map.monsters = [normal, m];
  for (const c of s.characters) Object.assign(c, { ...pos, home: { ...pos }, order: 'hold', targetId: null, attackTimer: 100 });
  return { s, map, m, normal, a: s.characters[0] };
}

function killMvp(ctx) {
  assert.equal(command(ctx.s, { type: 'focus', ids: ['c1'], targetId: ctx.m.id }), null);
  ctx.m.hp = 1; ctx.a.attackTimer = 0;
  for (let i = 0; i < 40 && !ctx.m.rewarded; i++) tick(ctx.s);
  assert.equal(ctx.m.rewarded, true, 'fixture should be able to land the kill');
  return ctx.m.respawn;
}

test('a defeated MVP cannot be resurrected by going offline, and cannot be re-killed', () => {
  const ctx = arena();
  const atDeath = killMvp(ctx);
  assert.ok(atDeath > 0);
  const before = structuredClone(ctx.s.inventory);
  // Tab away / log out while it is cooling down.
  settleOffline(ctx.s, 60 * 30);
  assert.equal(ctx.m.hp, 0, 'a 30-minute absence must not respawn the boss');
  assert.equal(ctx.m.respawn, atDeath, 'offline time does not spend the respawn cooldown');
  assert.equal(ctx.m.mvpPhase, 'cooldown');
  assert.deepEqual(ctx.m.mvpParticipants, []);
  assert.deepEqual(ctx.s.inventory, before, 'no payout from a corpse');
  // Reload path: the saved cooldown survives and keeps counting only in live time.
  const restored = decodeSave(encodeSave(ctx.s)).state;
  const r = restored.maps[ctx.map.id].monsters.find(e => e.id === ctx.m.id);
  assert.equal(r.respawn, atDeath, 'the cooldown round-trips through the save');
  assert.equal(r.mvpPhase, 'cooldown');
  tick(restored, 1);
  assert.ok(r.respawn < atDeath, 'live time does tick it down');
  assert.equal(r.hp, 0, 'still dead until the window is genuinely spent');
});

test('an interrupted fight is put down by offline settlement, not quietly finished', () => {
  const ctx = arena();
  assert.equal(command(ctx.s, { type: 'focus', ids: ['c1'], targetId: ctx.m.id }), null);
  ctx.m.hp = monsterMaxHp(ctx.m) * 0.2;
  ctx.m.statuses = { bleeding: { remaining: 3, potency: 40, sourceId: 'c1' } };
  ctx.m.contributors = { c1: 30 };
  ctx.a.attackTimer = 0;
  const before = structuredClone(ctx.s.inventory);
  settleOffline(ctx.s, 120);
  assert.equal(ctx.m.hp, monsterMaxHp(ctx.m), 'the MVP is whole again, so no DoT can finish it offline');
  assert.equal(ctx.m.rewarded, false, 'it was never killed');
  assert.equal(ctx.m.respawn, 0, 'and it earns no respawn timer from an abandoned fight');
  assert.deepEqual(ctx.m.mvpParticipants, []);
  assert.deepEqual(ctx.m.statuses, {});
  assert.equal(ctx.m.contributors, undefined);
  assert.equal(ctx.m.mvpPhase, 'suspended');
  // Ordinary kills may continue; nothing may be attributed to the MVP.
  assert.equal(ctx.s.mvpRewards, undefined, 'no MVP reward ledger appears');
  assert.notEqual(ctx.s.inventory.materials['Fire Spirit Ring'], (before.materials['Fire Spirit Ring'] || 0) + 1,
    'the MVP trophy material is not farmed while suspended');
  assert.equal(ctx.a.mapId, ctx.map.id, 'the character is still farming this field');
});

test('ordinary field farming is unaffected by a ten-map MVP registry', () => {
  const withRegistry = createGame(8080);
  // Every registry map is still an ordinary farm: same roster, no MVP present.
  for (const enc of Object.values(FIELD_MVP_ENCOUNTERS)) {
    const field = withRegistry.maps[enc.mapId];
    assert.ok(field.monsters.length > 0, `${enc.mapId} is populated`);
    assert.equal(field.monsters.some(m => m.isFieldMvp), false);
    const ordinary = field.monsters.filter(m => !m.isFieldMvp);
    assert.ok(ordinary.every(m => MONSTERS[m.kind]), `${enc.mapId} hosts only real species`);
  }
  // Injection is purely additive: it never rewrites the field it borrows.
  const s = createGame(8080);
  const map = s.maps[FIELD_MVP_ENCOUNTERS.ifrit.mapId];
  const before = structuredClone(map.monsters);
  const m = createFieldMvpFixture(s, 'ifrit');
  assert.equal(map.monsters.length, before.length + 1, 'exactly one monster is added');
  assert.deepEqual(map.monsters.slice(0, before.length), before, 'existing monsters are untouched');
  assert.equal(m.isFieldMvp, true);
  // The MVP id continues the same counter, so ids stay unique across the save.
  assert.ok(before.every(e => e.id !== m.id));
  // A second encounter on another owned map is likewise independent.
  const other = createFieldMvpFixture(s, 'eddga');
  assert.notEqual(other.mapId, m.mapId);
  assert.equal(s.maps[other.mapId].monsters.filter(e => e.isFieldMvp).length, 1);
});

test('a respawned MVP is not left labelled cooldown, and is never frozen by a stale label', () => {
  const s = createGame(61616);
  const enc = FIELD_MVP_ENCOUNTERS.ifrit;
  const map = s.maps[enc.mapId];
  for (const c of s.characters) {
    c.level = 30; c.job = 'swordsman'; c.jobLevel = 20;
    c.skills = { bash: 1, magnum_break: 1 }; c.activeSkill = 'magnum_break'; c.activeSkills = ['magnum_break'];
    c.hp = stats(c).hp; c.sp = stats(c).sp;
    c.tactics.autoSkill = false; c.tactics.retreatAt = 0; c.potions = 0;
    assert.equal(command(s, { type: 'deploy', ids: [c.id], mapId: map.id }), null);
  }
  const m = createFieldMvpFixture(s, 'ifrit', { at: s.characters[0] });
  const pos = { x: s.characters[0].x, y: s.characters[0].y };
  for (const mob of map.monsters) Object.assign(mob, { ...pos, home: { ...pos }, spawnHome: { ...pos }, timer: 99, targetId: null, statuses: {} });
  map.monsters = [m];
  for (const c of s.characters) Object.assign(c, { ...pos, home: { ...pos }, order: 'hold', targetId: null, attackTimer: 100 });
  m.hp = monsterMaxHp(m);

  // Kill it, then run the field until the registry cooldown elapses.
  assert.equal(command(s, { type: 'focus', ids: ['c1'], targetId: m.id }), null);
  m.hp = 1; s.characters[0].attackTimer = 0;
  for (let i = 0; i < 40 && !m.rewarded; i++) tick(s);
  assert.equal(m.mvpPhase, 'cooldown');
  m.respawn = 0.05; // one fixed step is enough to expire it
  tick(s);
  assert.equal(m.hp, monsterMaxHp(m), 'it came back');
  assert.equal(m.respawn, 0);
  // The label must not outlive the timer, or a live MVP reads as still dead.
  assert.notEqual(m.mvpPhase, 'cooldown', 'a respawned MVP must not stay labelled cooldown');
  assert.equal(fieldMvpPhase(m), 'roaming');
  assert.equal(fieldMvpPhaseIsCoherent(m), true, 'the state the sim leaves behind must be coherent');

  // And a stale label must never freeze a live MVP mid-suspend.
  const stale = { isFieldMvp: true, hp: monsterMaxHp(m), mvpParticipants: [], targetId: null, respawn: 0, mvpPhase: 'cooldown' };
  const down = fieldMvpSuspend(stale);
  assert.equal(down.mvpPhase, 'suspended', 'a living MVP is suspended, not left on a dead timer');
  assert.equal(fieldMvpPhase(applyFieldMvpPatch(stale, down)), 'suspended');
  assert.equal(fieldMvpPhaseIsCoherent(applyFieldMvpPatch(stale, down)), true);
});

test('forest-ridge: Eddga owns the field and Foothill Bigfoot is retired, not erased', () => {
  assert.equal(FIELD_MVP_ENCOUNTERS.eddga.mapId, 'forest-ridge');
  assert.equal(FIELD_MINIBOSS_REPLACEMENTS['forest-ridge'], undefined, 'no longer an active replacement');
  const retired = RETIRED_FIELD_MINIBOSSES['forest-ridge'];
  assert.equal(retired.kind, 'foothillBigfoot');
  assert.equal(retired.tokenOwner, 'eddga', 'the MVP inherits the field token opportunity');

  const s = createGame();
  const map = s.maps['forest-ridge'];
  assert.equal(map.monsters.some(m => m.isMiniBoss), false, 'no miniboss is placed there');
  assert.equal(map.monsters.some(m => m.kind === 'foothillBigfoot'), false);
  assert.equal(map.monsters.some(m => m.kind === 'eddgaBoss'), false, 'and no MVP either, until encounters are enabled');
  assert.ok(map.monsters.length > 0, 'the field still farms normally');
  assert.equal(FIELD_MVP_ENCOUNTERS.eddga.tokenMapId, 'forest-ridge');

  // Retired means unplaced, not unknown: a save that still holds one must keep
  // validating, and its legacy settings must not be silently rewritten.
  const legacy = createGame(2024);
  const target = legacy.maps['forest-ridge'].monsters[0];
  target.kind = 'foothillBigfoot';
  legacy.inventory.minibossTokens['forest-ridge'] = 4;
  legacy.milestones.miniBossMaps = { 'forest-ridge': 4 };
  legacy.milestones.miniBossKills = 4;
  legacy.characters[0].autoBattle.target = 'elite:foothillBigfoot';
  const round = decodeSave(encodeSave(legacy)).state;
  assert.equal(round.inventory.minibossTokens['forest-ridge'], 4, 'earned tokens are never discarded');
  assert.equal(round.milestones.miniBossKills, 4, 'nor the milestone built against it');
  // The unreachable filter is dropped to unfiltered (it can never match again),
  // but the save itself is accepted and nothing else about it is rewritten.
  assert.equal(round.characters[0].autoBattle.target, 'all', 'an unattainable filter is dropped, not kept');
  assert.equal(validAutoTarget('foothillBigfoot'), false, 'retired means unattainable, so it is not added to the bestiary pool');
  assert.equal(round.collection.monsters.foothillBigfoot, undefined);
  assert.equal(decodeSave(encodeSave(round)).state.milestones.miniBossKills, 4, 'a second load is idempotent');
  // The species, its trophy material and any collection records stay resolvable.
  assert.ok(MONSTERS.foothillBigfoot.hp > 0);
  assert.equal(MONSTERS.foothillBigfoot.material, MONSTERS.eddgaBoss.material, 'same legacy trophy');
});

test('background suspension clears cast state, then live play requires fresh consent and saves an engaged refocus', () => {
  const ctx = arena(), { s, m, map, a } = ctx;
  assert.equal(command(s, { type:'focus', ids:['c1'], targetId:m.id }), null);
  m.mvpContributors = { c1:30 }; m.contributors = { c1:30 };
  m.mvpChase = { c1:50 }; m.mvpTelegraphTimer = 0.1;
  map.telegraph = { x:a.x, y:a.y, mvpId:m.id, radius:4.2, duration:2.6, remaining:2.5 };
  const hp = a.hp;
  tick(s, 0.1, { activeTabCatchup:true });
  assert.equal(m.mvpPhase, 'suspended');
  assert.deepEqual(m.mvpParticipants, []);
  assert.deepEqual(m.mvpContributors, {});
  assert.deepEqual(m.mvpChase, {});
  assert.equal(map.telegraph, null);
  assert.equal(m.mvpTelegraphTimer, undefined);
  assert.ok(a.hp >= hp, 'background time does not finish a cast');
  tick(s);
  assert.equal(m.mvpPhase, 'roaming');
  assert.equal(m.targetId, null);
  assert.equal(command(s, { type:'focus', ids:['c1'], targetId:m.id }), null);
  assert.equal(m.mvpPhase, 'engaged');
  const restored = decodeSave(encodeSave(s)).state.maps[map.id].monsters.find(x => x.id === m.id);
  assert.equal(restored.mvpPhase, 'engaged');
  assert.deepEqual(restored.mvpParticipants, ['c1']);
});

test('a returning party member is not opted in automatically after a three-second retreat', () => {
  const ctx = arena(), { s, m, map, a } = ctx, b = s.characters[1];
  assert.equal(command(s, { type:'focus', ids:['c1', 'c2'], targetId:m.id }), null);
  m.hp = Math.floor(m.hp / 2);
  const wounded = m.hp;
  assert.equal(command(s, { type:'retreat', ids:['c2'], individual:true }), null);
  advance(s, 3.2);
  assert.equal(b.mapId, null);
  assert.deepEqual(m.mvpParticipants, ['c1']);
  assert.equal(m.hp, wounded, 'the remaining fighter retains the partial encounter');
  assert.equal(command(s, { type:'deploy', ids:['c2'], mapId:map.id }), null);
  tick(s);
  assert.equal(b.mapId, map.id);
  assert.equal(fieldMvpAllows(m, b), false);
  assert.equal(fieldMvpAllows(m, a), true);
  assert.equal(command(s, { type:'focus', ids:['c2'], individual:true, targetId:m.id }), null);
  assert.deepEqual(m.mvpParticipants, ['c1','c2']);
});

test('a joined noncontributor shares neither MVP kill credit nor first-clear EXP', () => {
  const ctx = arena(), { s, m, a } = ctx, observer = s.characters[1];
  assert.equal(command(s, { type:'focus', ids:['c1','c2'], targetId:m.id }), null);
  const before = observer.exp;
  observer.order = 'hold'; observer.targetId = null; observer.attackTimer = 100;
  m.hp = 1; a.attackTimer = 0;
  for (let i = 0; i < 40 && !m.rewarded; i++) tick(s);
  assert.equal(m.rewarded, true);
  assert.equal(a.mvpKills, 1);
  assert.equal(observer.mvpKills, undefined);
  assert.equal(observer.exp, before);
  assert.equal(s.mvpRewards.bosses.ifrit.rewardedKills, 1);
});

test('a high contributor cannot bypass the anti-carry guard by retreating before the kill', () => {
  const ctx = arena(), { s, m, a } = ctx, high = s.characters[1];
  high.level = 90;
  assert.equal(command(s, { type:'focus', ids:['c1', 'c2'], targetId:m.id }), null);
  m.mvpContributors = { c2:90 }; m.contributors = { c2:90 }; // earlier measured hit
  assert.equal(command(s, { type:'retreat', ids:['c2'], individual:true }), null);
  advance(s, 3.2);
  assert.deepEqual(m.mvpParticipants, ['c1']);
  const before = structuredClone(s.inventory);
  m.hp = 1; a.attackTimer = 0;
  for (let i = 0; i < 40 && !m.rewarded; i++) tick(s);
  assert.equal(m.rewarded, true);
  const result = s.mvpRewards.bosses.ifrit;
  assert.equal(result.attempts, 1, 'attempt is retained without a payout');
  assert.equal(result.rewardedKills, 0);
  assert.equal(result.firstClearDone, false);
  assert.deepEqual(s.inventory, before);
});

test('a field MVP returns to its authentic spawn anchor on live respawn', () => {
  const ctx = arena(), { s, m, map } = ctx;
  killMvp(ctx);
  m.x += 8;
  m.respawn = 0.05;
  tick(s);
  assert.equal(m.hp, monsterMaxHp(m));
  assert.deepEqual({ x:m.x, y:m.y }, m.spawnHome);
  assert.deepEqual(m.home, m.spawnHome);
  assert.equal(m.mvpPhase, 'roaming');
  assert.deepEqual(m.mvpParticipants, []);
  assert.equal(map.telegraph, null);
});
