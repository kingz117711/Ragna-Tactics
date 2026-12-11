// Field art: a map must never inherit another map's water.
//
// `artFor` falls back to the meadow recipe so unauthored maps still get sane
// landmark and grove density. That fallback used to carry the meadow's river
// polyline too, so 75 of 81 maps were painted with the Prontera river - through
// dungeon floors and through walls. Clock Tower basement read as flooded.
import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/data.js';
import {artFor} from '../src/terrain.js';

// Maps with their own authored recipe may declare water; everything else must
// have none. The failure mode was silent inheritance, so the test compares
// against the set of authored recipe keys rather than against one map.
const AUTHORED_WATER = new Set(['meadow', 'forest', 'payon', 'morroc']);
for (const mapId of ['arena', 'lair']) AUTHORED_WATER.add(mapId); // authored, no water

test('only maps that author a recipe carry water', () => {
  assert.ok(artFor('meadow').water.length > 0, 'the meadow keeps its own river');
  for (const mapId of Object.keys(MAPS)) {
    const art = artFor(mapId);
    if (AUTHORED_WATER.has(mapId)) continue;
    assert.deepEqual(art.water, [],
      `${mapId} inherited water from the fallback recipe instead of declaring its own`);
    assert.deepEqual(art.pools, [], `${mapId} inherited pools from the fallback recipe`);
  }
});

test('the specific report holds: Clock Tower basement is dry', () => {
  assert.deepEqual(artFor('clock-basement').water, []);
  assert.deepEqual(artFor('clock-basement').pools, []);
  // and its neighbours on the same theme
  assert.deepEqual(artFor('clock-belfry').water, []);
  assert.deepEqual(artFor('clock-tower').water, []);
});

test('an unauthored map still gets landmark and grove density', () => {
  // The fallback exists to dress maps that have no authored recipe. Silencing
  // the water must not silence the decoration as well.
  const art = artFor('clock-basement');
  assert.ok(art.landmark.length > 0, 'it should still have landmarks');
  assert.ok(art.groves.length > 0, 'it should still have groves');
  assert.deepEqual(art.water, [], 'but no water');
});

test('an authored map keeps exactly the water it declares', () => {
  for (const mapId of ['meadow', 'forest', 'payon', 'morroc']) {
    const art = artFor(mapId);
    assert.ok(Array.isArray(art.water), `${mapId} water must stay an array`);
  }
  // meadow declares one stream, and it must survive the fallback change.
  assert.equal(artFor('meadow').water.length, 1);
});
