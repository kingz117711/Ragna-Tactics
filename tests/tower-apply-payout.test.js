import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/sim.js';
import {SUPPLY_CATALOG,carriedSupply} from '../src/travel-supplies.js';
import {towerLoadoutKey} from '../cloudflare/tower/battle-authority.js';
import {applyTowerPayout} from '../cloudflare/tower/apply-payout.js';
import {EQUIPMENT_COUNT_LIMIT} from '../src/bag-budget.js';
import {ENCHANT_MATERIAL} from '../src/gear-enchant-rules.js';

function setup(){
  const state=createGame(27);const c=state.characters[0];
  c.potions=5;
  const before={id:c.id,hp:c.hp,sp:c.sp,supplies:Object.fromEntries(Object.keys(SUPPLY_CATALOG).map(id=>[id,carriedSupply(c,id)]))};
  const after={...before,hp:c.hp+100,sp:c.sp+100,supplies:{...before.supplies,red_potion:4}};
  return {state,proof:{crew:[{before,after,loadout:towerLoadoutKey(c)}]}};
}
test('field assignments and unrelated data stay unchanged; Tower cannot restore HP, SP or supplies',()=>{
  const {state,proof}=setup(),copy=JSON.stringify(state);
  const {state:next,delivered}=applyTowerPayout(state,proof,[{type:'material',id:ENCHANT_MATERIAL,count:1}]);
  assert.equal(delivered.length,1);
  assert.equal(next.characters[0].hp,state.characters[0].hp);
  assert.equal(next.characters[0].sp,state.characters[0].sp);
  assert.equal(next.characters[0].potions,4);
  assert.equal(next.characters[0].mapId,state.characters[0].mapId);
  assert.deepEqual(next.characters[1],state.characters[1]);
  assert.deepEqual(next.maps,state.maps);
  assert.equal(next.inventory.materials[ENCHANT_MATERIAL],1);
  assert.equal(JSON.stringify(state),copy);
  state.characters[0].potions=4;
  assert.equal(applyTowerPayout(state,proof,[]),null);
});
test('full equipment bag keeps the exact selected drop pending rather than rerolling',()=>{
  const {state,proof}=setup();
  state.inventory.gearItems=Array.from({length:EQUIPMENT_COUNT_LIMIT},(_,i)=>({uid:'fixture-'+i,itemId:'knife',affixes:[]}));
  const gear={type:'gear',itemId:'sword',affixes:[{stat:'atk',value:3}]};
  const out=applyTowerPayout(state,proof,[gear]);
  assert.deepEqual(out.delivered,[]);
  assert.deepEqual(out.pending,[gear]);
  assert.equal(out.state.inventory.gearItems.length,EQUIPMENT_COUNT_LIMIT);
  state.characters[0].level++;
  assert.equal(applyTowerPayout(state,proof,[gear]),null);
});
