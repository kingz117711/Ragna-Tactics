import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, command, effectiveTactics} from '../src/sim.js';
import {ordersSupplyMarkup} from '../src/orders-supply-ui.js';

test('orders potion thresholds change one living deployed adventurer atomically',()=>{
  const s=createGame(1), [c,other]=s.characters,id=c.id;
  const change=(hp,sp,mapId='meadow')=>command(s,{type:'field-potion-settings',ids:[id],hp,sp,mapId});
  assert.ok(change(.6,.25));
  assert.equal(command(s,{type:'deploy',ids:[id],mapId:'meadow'}),null);
  const prev=effectiveTactics(c), prevOther=effectiveTactics(other);
  assert.ok(change(.74,2));
  assert.ok(change(.74,.25,'west'));
  assert.deepEqual(effectiveTactics(c),prev);
  assert.equal(change(.7,.25),null);
  assert.deepEqual(effectiveTactics(c),{...prev,potionAt:.7,spPotionAt:.25});
  assert.deepEqual(effectiveTactics(other),prevOther);
  assert.equal(change(0,0),null);
  assert.equal(effectiveTactics(c).spPotionAt,0);
  c.hp=0;c.status='down';
  assert.ok(change(.7,.25));
});

test('controls show stable accessible labels and honest shared or carried counts',()=>{
  const markup=ordersSupplyMarkup({hp:{threshold:.5,count:5,note:'Carried Red Potions'},sp:{threshold:0,count:12,note:'Shared Blue Potions'}});
  assert.match(markup,/for="orders-hp-threshold"/);
  assert.match(markup,/name="hp" min="0" max="95" step="5" value="50"/);
  assert.match(markup,/name="sp" min="0" max="95" step="5" value="0"/);
  assert.match(markup,/Carried Red Potions · 5 available/);
  assert.match(markup,/Shared Blue Potions · 12 available/);
  assert.match(markup,/Set either to 0% to turn it off/);
});
