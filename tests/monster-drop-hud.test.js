import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/sim.js';
import {monsterDropMarkup} from '../src/current-map-intel.js';

test('field target drops use resident monster reward data',()=>{
  const s=createGame(),field=s.maps.meadow;
  const mob=field.monsters.find(m=>m.hp>0 && m.kind==='poring');
  assert.ok(mob);
  const html=monsterDropMarkup('meadow',field,mob);
  assert.match(html,/Equipment drops/);
  assert.match(html,/Jellopy/i);
});
