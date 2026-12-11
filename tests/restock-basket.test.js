// The restock basket must cover every consumable supply, not just HP and SP.
//
// It used to build `['hp','sp']` slots, so Movement Speed Potion, Attack Speed
// Potion and the four elemental Converters could never be carried through the
// restock flow at all - they were not merely left out of auto-use, they were
// unbuyable there.
import test from 'node:test';
import assert from 'node:assert/strict';
import {SUPPLY_CATALOG, SUPPLY_IDS, POTION_IDS} from '../src/travel-supplies.js';

const EFFECTS = ['hp', 'sp', 'move', 'haste', 'weapon'];

test('every restock slot resolves to at least one purchasable supply', () => {
  for (const effect of EFFECTS) {
    const options = SUPPLY_IDS.filter((id) => SUPPLY_CATALOG[id].effect === effect);
    assert.ok(options.length > 0, `the "${effect}" restock slot has nothing to choose`);
  }
});

test('potions are a subset of supplies, not the whole catalogue', () => {
  assert.ok(POTION_IDS.length > 0);
  for (const id of POTION_IDS) assert.ok(SUPPLY_IDS.includes(id));
  assert.ok(SUPPLY_IDS.length > POTION_IDS.length,
    'SUPPLY_IDS must include the non-potion consumables POTION_IDS omits');
});

test('the three supply families the old basket could not carry are reachable', () => {
  const byEffect = (effect) => SUPPLY_IDS.filter((id) => SUPPLY_CATALOG[id].effect === effect);
  assert.deepEqual(byEffect('move'), ['windstep']);
  assert.deepEqual(byEffect('haste'), ['quickstrike']);
  const converters = byEffect('weapon');
  assert.ok(converters.length >= 4, 'all four elemental converters should be offered');
  for (const id of converters) {
    assert.ok(SUPPLY_CATALOG[id].element, `${id} should name the element it applies`);
    assert.ok(SUPPLY_CATALOG[id].seconds > 0, `${id} should be time-limited`);
  }
});

test('a potion id is never offered in a non-potion slot', () => {
  for (const effect of ['move', 'haste', 'weapon']) {
    for (const id of SUPPLY_IDS.filter((i) => SUPPLY_CATALOG[i].effect === effect)) {
      assert.ok(!POTION_IDS.includes(id), `${id} is a potion and must not fill the ${effect} slot`);
    }
  }
});

test('field auto-potion controls expose speed potions and every converter', async () => {
  const {ordersUtilityToolsMarkup}=await import('../src/orders-supply-ui.js');
  const html=ordersUtilityToolsMarkup();
  for(const id of ['windstep','quickstrike','fire_converter','water_converter','wind_converter','earth_converter'])
    assert.match(html,new RegExp(`data-orders-auto="${id}"`));
  assert.doesNotMatch(html,/will not refresh automatically/);
});
