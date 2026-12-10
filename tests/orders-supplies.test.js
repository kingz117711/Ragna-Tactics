import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, command, effectiveTactics} from '../src/sim.js';
import {ordersSupplyMarkup} from '../src/orders-supply-ui.js';
import {TACTICS} from '../src/data.js';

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
  assert.match(markup,/Carried Red Potions · 5 carried/);
  assert.match(markup,/Shared Blue Potions · 12 carried/);
  assert.match(markup,/Set either to 0% to turn it off/);
});

test('field supplies offer one default restock rather than per-type shortcuts',()=>{
  const props={hp:{restockItem:'red_potion',restockHeld:40},sp:{restockItem:'blue_potion',restockHeld:20},restock:true};
  const markup=ordersSupplyMarkup(props);
  assert.equal((markup.match(/data-open-restock=/g)||[]).length,1);
  assert.match(markup,/data-open-restock="potions">Restock potions/);
  assert.doesNotMatch(ordersSupplyMarkup({...props,restockReason:'Revive first.'}),/data-open-restock=/);
});

test('preferred potions survive presets and saves and reject the wrong item type',async()=>{
  const {encodeSave,decodeSave}=await import('../src/persistence.js');
  const {selectCarriedPotion}=await import('../src/travel-supplies.js');
  const s=createGame(42),[c,other]=s.characters,ids=[c.id],mapId='meadow';
  c.potions=2;c.supplies={white_potion:2,blue_potion:3,greater_sp:2};
  assert.equal(command(s,{type:'deploy',ids,mapId}),null);
  const before=effectiveTactics(c);
  const change=(hpPriority,spPriority)=>command(s,{type:'field-potion-settings',ids,mapId,hp:.7,sp:.25,hpPriority,spPriority});
  assert.match(change('windstep','blue_potion'),/priority/);
  assert.deepEqual(effectiveTactics(c),before);
  assert.equal(change('white_potion','blue_potion'),null);
  assert.equal(command(s,{type:'tactic',ids,tactic:Object.keys(TACTICS)[0]}),null);
  const saved=decodeSave(encodeSave(s,1000),1000).state.characters[0];
  assert.deepEqual(saved.potionPriority,{hp:'white_potion',sp:'blue_potion'});
  assert.equal(other.potionPriority,undefined);
  assert.equal(selectCarriedPotion(saved,'hp',10,500).id,'white_potion');
  assert.equal(selectCarriedPotion(saved,'sp',500,900).id,'blue_potion');
  delete saved.supplies.white_potion;
  assert.equal(selectCarriedPotion(saved,'hp',10,500).id,'red_potion');
  assert.equal(change('',''),null);
  assert.equal(c.potionPriority,undefined);
});
