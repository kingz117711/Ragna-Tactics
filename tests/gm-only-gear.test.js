import test from 'node:test';
import assert from 'node:assert/strict';
import { GEAR_ITEMS, GEAR_SHOP, ARMORY, GM_ONLY_GEAR, isGmOnlyGear } from '../src/data.js';
import { gmGrantSearch } from '../src/gm-targeted-grants.js';

// Angra Manyu is a real rAthena/MVP joke mace: 5000 ATK / 5000 MATK, buy price 1,
// and no equipLevel. Left in the ordinary pool it is the best weapon at level 1
// for every class that can hold a mace, so it is admin-only by design.
const ANGRA = 'angra_manyu_1599';

test('Angra Manyu exists but is marked admin-only', () => {
  assert.ok(Object.hasOwn(GEAR_ITEMS, ANGRA), 'the item must survive so a GM grant can hand it out');
  assert.equal(GEAR_ITEMS[ANGRA].gmOnly, true);
  assert.equal(isGmOnlyGear(ANGRA), true);
  assert.ok(GM_ONLY_GEAR.has(ANGRA));
});

test('admin-only gear is unreachable through every ordinary acquisition path', () => {
  // GEAR_SHOP is a flat id list; ARMORY is an id-keyed record.
  assert.equal(GEAR_SHOP.includes(ANGRA), false, 'never sold in a shop');
  assert.equal(Object.hasOwn(ARMORY, ANGRA), false, 'never offered at the armory');
  const shopLists = Object.values(ARMORY).filter(Array.isArray);
  assert.equal(shopLists.some(list => list.includes(ANGRA)), false, 'never listed under an armory slot');
});

test('an ordinary field drop cannot yield admin-only gear', () => {
  // The catalog enumerations (GM search, best-weapon queries, drop tables) all
  // read GEAR_ITEMS, so the flag has to live on the item itself.
  const flagged = Object.entries(GEAR_ITEMS).filter(([, item]) => item.gmOnly).map(([id]) => id);
  assert.deepEqual(flagged, [ANGRA]);
});

test('the admin grant path can still reach Angra Manyu', () => {
  // Locking it out of drops must not delete it: a GM has to be able to hand it out.
  const hits = gmGrantSearch('gear', 'angra');
  assert.deepEqual(hits.map(hit => hit.id), [ANGRA]);
});
