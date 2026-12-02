import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MVP_TOKEN_BATCH, TOKEN_TIERS, tokenExchangeBoard, tokenExchangeError, tokenExchangeFor, tokenTierFor,
} from '../src/miniboss-tokens.js';
import { createGame, command, tick, stats, createFieldMvpFixture, MINIBOSS_EXCHANGE_ITEMS } from '../src/sim.js';
import { MAPS, MONSTERS, EQUIPMENT, mapBounds, mapLevels } from '../src/data.js';
import { FIELD_MVP_BY_MAP, FIELD_MVP_ENCOUNTERS } from '../src/field-mvp.js';
import { decodeSave, encodeSave } from '../src/persistence.js';

// ---------------------------------------------------------------------------
// Pricing. The exchange must be a pure function of the field's own band, so a
// new field is priced correctly without editing the token table.
// ---------------------------------------------------------------------------

test('bands are monotonic in level and every band offers a real armament', () => {
  const prices = TOKEN_TIERS.map(tier => tier.price);
  for (let i = 1; i < prices.length; i++) assert.ok(prices[i] > prices[i - 1], 'later bands cost more');
  for (const tier of TOKEN_TIERS) {
    assert.ok(tier.items.length > 0, tier.id);
    for (const key of tier.items) {
      assert.ok(MINIBOSS_EXCHANGE_ITEMS.includes(key), `${tier.id}: ${key} is a known armament`);
      assert.ok(EQUIPMENT[key], `${tier.id}: ${key} resolves`);
    }
  }
  // The cheapest band must be cheaper than the flat 20 the old rule charged, or
  // the first exchange would be no more practical than before.
  assert.ok(TOKEN_TIERS[0].price < 20);
  assert.equal(tokenTierFor([1, 20]).id, 'early');
  assert.equal(tokenTierFor([21, 40]).id, 'mid');
  assert.equal(tokenTierFor([71, 90]).id, 'late');
  assert.equal(tokenTierFor([126, 150]).id, 'endgame');
  // A field with no declared levels is priced as the first band, not free.
  assert.equal(tokenTierFor(undefined).id, 'early');
  assert.equal(tokenTierFor([]).id, 'early');
});

test('an exchange never offers an armament outside the field band and never overcharges', () => {
  for (const map of Object.values(MAPS)) {
    if (map.boss) continue;
    const table = tokenExchangeFor(map.id);
    for (const option of table.items) {
      assert.equal(option.price, table.price, `${map.id} prices every option at the band price`);
      assert.ok(table.price === tokenExchangeFor(map.id).price);
    }
    // Insufficient tokens is refused with the exact number still needed.
    const cheap = table.items[0];
    if (cheap.price > 1) {
      assert.match(tokenExchangeError(map.id, cheap.price - 1, cheap.key), new RegExp(`${cheap.price}`), map.id);
    }
    assert.equal(tokenExchangeError(map.id, cheap.price, cheap.key), null, map.id);
  }
});

test('the board explains progress instead of disabling everything silently', () => {
  const empty = tokenExchangeBoard([1, 20], 0);
  assert.equal(empty.held, 0);
  assert.deepEqual(empty.affordable, []);
  assert.equal(empty.missing, empty.price, 'it reports the whole distance to the first reward');
  const halfway = tokenExchangeBoard([1, 20], 6);
  assert.equal(halfway.missing, halfway.price - 6);
  const ready = tokenExchangeBoard([1, 20], halfway.price);
  assert.deepEqual(ready.affordable, ready.items.map(option => option.key));
  assert.equal(ready.missing, 0);
  // Fractional or hostile input cannot mint an affordance.
  assert.deepEqual(tokenExchangeBoard([1, 20], 1.9).affordable, []);
  assert.equal(tokenExchangeBoard([1, 20], -5).held, 0);
  assert.equal(tokenExchangeBoard([1, 20], NaN).held, 0);
});

// ---------------------------------------------------------------------------
// Behaviour in a real save.
// ---------------------------------------------------------------------------

function deployed(seed = 90210) {
  const s = createGame(seed);
  return s;
}

test('a real field exchange charges the band price and grants the armament', () => {
  const s = deployed();
  // meadow is an early field; its band price is the cheapest one.
  const price = tokenExchangeFor('meadow').price;
  s.inventory.minibossTokens.meadow = price;
  const before = s.inventory.equipment.iron;
  const item = tokenExchangeFor('meadow').items[0].key;
  assert.equal(command(s, { type: 'miniboss-exchange', mapId: 'meadow', item }), null);
  assert.equal(s.inventory.minibossTokens.meadow, 0);
  assert.equal(s.inventory.equipment[item], before + 1);
  // And the same request without tokens is refused, leaving the save untouched.
  const snapshot = structuredClone(s.inventory);
  assert.match(command(s, { type: 'miniboss-exchange', mapId: 'meadow', item }), /Gather/);
  assert.deepEqual(s.inventory, snapshot);
});

test('a late field costs more than an early one for the same armament class', () => {
  // iron is an early-band armament, so a late field must not sell it cheaply.
  const late = Object.values(MAPS).find(map => !map.boss && map.miniBoss && (map.levels?.[1] ?? 0) >= 111);
  assert.ok(late, 'there is at least one endgame field');
  const table = tokenExchangeFor(late.id);
  assert.equal(table.tier, 'endgame');
  assert.ok(table.price > tokenExchangeFor('meadow').price);
  assert.ok(!table.items.some(option => option.key === 'iron'), 'an endgame field does not sell the starter blade');
  const s = deployed();
  s.inventory.minibossTokens[late.id] = table.price;
  // Asking for the early armament is refused, and nothing is spent.
  const held = s.inventory.minibossTokens[late.id];
  assert.match(command(s, { type: 'miniboss-exchange', mapId: late.id, item: 'iron' }), /band/);
  assert.equal(s.inventory.minibossTokens[late.id], held);
});

test('a field whose miniboss was retired can still spend the tokens an MVP paid', () => {
  // forest-ridge has no miniboss; the Eddga encounter is its only token source.
  assert.equal(MAPS['forest-ridge'].miniBoss, undefined);
  assert.equal(FIELD_MVP_BY_MAP['forest-ridge'], 'eddga');
  const s = deployed();
  const table = tokenExchangeFor('forest-ridge');
  s.inventory.minibossTokens['forest-ridge'] = table.price;
  assert.equal(command(s, { type: 'miniboss-exchange', mapId: 'forest-ridge', item: table.items[0].key }), null);
  assert.equal(s.inventory.minibossTokens['forest-ridge'], 0);
  // A dedicated boss map is still not a token field.
  const bossMap = Object.values(MAPS).find(map => map.boss);
  s.inventory.minibossTokens[bossMap.id] = 999;
  assert.match(command(s, { type: 'miniboss-exchange', mapId: bossMap.id, item: table.items[0].key }), /valid field/);
});

// ---------------------------------------------------------------------------
// The MVP payout and the exchange price must agree, or the loop double-counts.
// ---------------------------------------------------------------------------

test('an MVP clear pays a documented batch that buys a real reward, once', () => {
  const s = createGame(71717);
  const enc = FIELD_MVP_ENCOUNTERS.eddga;
  const map = s.maps[enc.mapId];
  for (const c of s.characters) {
    c.level = 105; c.job = 'swordsman'; c.jobLevel = 40;
    c.skills = { bash: 1, magnum_break: 1 }; c.activeSkill = 'magnum_break'; c.activeSkills = ['magnum_break'];
    c.hp = stats(c).hp; c.sp = stats(c).sp;
    c.tactics.autoSkill = false; c.tactics.retreatAt = 0; c.potions = 0;
    assert.equal(command(s, { type: 'deploy', ids: [c.id], mapId: map.id }), null);
  }
  const m = createFieldMvpFixture(s, 'eddga', { at: s.characters[0] });
  const pos = { x: s.characters[0].x, y: s.characters[0].y };
  map.monsters = [m];
  Object.assign(m, { ...pos, home: { ...pos }, spawnHome: { ...pos }, timer: 99, respawn: 0 });
  for (const c of s.characters) Object.assign(c, { ...pos, home: { ...pos }, order: 'hold', targetId: null, attackTimer: 100 });
  assert.equal(command(s, { type: 'focus', ids: ['c1'], targetId: m.id }), null);
  m.hp = 1; s.characters[0].attackTimer = 0;
  for (let i = 0; i < 40 && !m.rewarded; i++) tick(s);
  assert.equal(m.rewarded, true, 'the fixture lands the kill');
  assert.equal(s.inventory.minibossTokens['forest-ridge'], MVP_TOKEN_BATCH);
  // The batch must be worth at least one exchange on that field, or the MVP is
  // a worse token source than the miniboss it replaced.
  const table = tokenExchangeFor('forest-ridge');
  assert.ok(MVP_TOKEN_BATCH >= table.price, `${MVP_TOKEN_BATCH} >= ${table.price}`);
  assert.equal(command(s, { type: 'miniboss-exchange', mapId: 'forest-ridge', item: table.items[0].key }), null);
  assert.equal(s.inventory.minibossTokens['forest-ridge'], MVP_TOKEN_BATCH - table.price);
  // The payout and the ledger survive a reload; the exchange cannot be replayed.
  const restored = decodeSave(encodeSave(s)).state;
  assert.equal(restored.inventory.minibossTokens['forest-ridge'], MVP_TOKEN_BATCH - table.price);
  assert.equal(restored.mvpRewards.bosses.eddga.rewardedKills, 1);
  assert.equal(restored.inventory.equipment[table.items[0].key], s.inventory.equipment[table.items[0].key]);
});

test('tokens are field-bound and no field can be spent twice over', () => {
  const s = deployed();
  const early = tokenExchangeFor('meadow');
  const other = Object.values(MAPS).find(map => !map.boss && map.miniBoss && map.id !== 'meadow');
  s.inventory.minibossTokens.meadow = early.price * 3;
  s.inventory.minibossTokens[other.id] = 0;
  // Holding meadow tokens cannot buy anything on another field.
  const item = tokenExchangeFor(other.id).items[0].key;
  assert.match(command(s, { type: 'miniboss-exchange', mapId: other.id, item }), /Gather/);
  assert.equal(s.inventory.minibossTokens.meadow, early.price * 3, 'the other field did not consume meadow tokens');
  // Spending on meadow leaves the other field alone.
  assert.equal(command(s, { type: 'miniboss-exchange', mapId: 'meadow', item: early.items[0].key }), null);
  assert.equal(s.inventory.minibossTokens.meadow, early.price * 2);
  assert.equal(s.inventory.minibossTokens[other.id], 0);
});

test('every map has a level band, including legacy fields that never declared levels', () => {
  // The atlas is the only complete source of ranges, and it cannot be imported
  // from data.js (it reads MAPS at module scope). A generated table stands in
  // for it; if a destination is added or re-tiered without regenerating, the
  // band silently collapses to the cheapest one and this fails.
  for (const id of Object.keys(MAPS)) {
    const levels = mapLevels(id);
    assert.ok(Array.isArray(levels) && levels.length === 2, `${id} has no level range`);
    assert.ok(levels[1] >= levels[0], `${id} has an inverted range`);
    assert.equal(tokenExchangeFor(id).tier, tokenTierFor(levels).id, `${id} ignores its own range`);
  }
  // Spot-check the tiers the old flat rule could not express.
  assert.equal(tokenExchangeFor('meadow').tier, 'early');
  assert.equal(tokenExchangeFor('arena').tier, 'early');
  assert.equal(tokenExchangeFor('magma-2f').tier, 'endgame');
  assert.equal(tokenExchangeFor('thor-volcano').tier, 'endgame');
  // A field with no range at all must not be given a free ride.
  assert.equal(tokenTierFor([]).id, 'early');
  assert.equal(tokenTierFor(null).id, 'early');
});
