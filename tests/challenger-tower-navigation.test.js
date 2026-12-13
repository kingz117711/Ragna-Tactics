import test from 'node:test';
import assert from 'node:assert/strict';
import {halls, towerLayout, walkable} from '../src/challenger-tower/layout.js';
import {onFloor, snapToFloor, routeStep} from '../src/dungeon-navigation.js';

for (const hall of Object.keys(halls)) {
  test(`${hall} uses the tower mask in world-space navigation`, () => {
    const layout = towerLayout(hall);
    for (let y = 0; y < layout.walk.length; y++) {
      for (let x = 0; x < layout.walk[y].length; x++) {
        const p = {x: layout.origin[0] + (x + .5) * layout.step,
          y: layout.origin[1] + (y + .5) * layout.step};
        assert.equal(onFloor(layout.id, p), walkable(layout, p));
      }
    }
    for (const p of [...layout.anchors.party, layout.anchors.boss, layout.anchors.entry, layout.anchors.gate]) {
      assert.ok(onFloor(layout.id, p));
    }
    assert.ok(onFloor(layout.id, snapToFloor(layout.id, {x: 100, y: 100})));
    const next = routeStep(layout.id, layout.anchors.entry, layout.anchors.boss);
    assert.ok(onFloor(layout.id, next));
  });
}
