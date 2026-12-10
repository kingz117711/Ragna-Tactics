import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, command} from '../src/sim.js';
import {decodeSave, encodeSave} from '../src/persistence.js';
import {oreExchangeMax} from '../src/ore-exchange.js';

for(const [from,to] of [['oridecon','bradium'],['elunium','carnium']])test(`atomic bulk ${to} exchange uses exact requested quantity and respects hard stock cap`,()=>{
  const state=createGame(52), [field, camp]=state.characters;
  Object.assign(state.inventory.items,{[from]:900,[to]:9900});
  state.inventory.zeny=10_000_000;
  assert.equal(command(state,{type:'deploy',ids:[field.id],mapId:'meadow'}),null);
  const transact=(quantity,id=camp.id)=>command(state,{type:'refine-convert',ids:[id],from,to,quantity});
  const holdings=()=>[state.inventory.items[from],state.inventory.items[to],state.inventory.zeny];
  assert.equal(oreExchangeMax(state.inventory,camp,from,to),100);
  assert.equal(oreExchangeMax(state.inventory,field,from,to),0);
  for(const qty of [0,0.5,'1',Number.MAX_SAFE_INTEGER,-2,101])assert.ok(transact(qty));
  assert.match(transact(2,field.id),/at camp|to camp/);
  assert.deepEqual(holdings(),[900,9900,10_000_000]);
  assert.equal(transact(100),null);
  assert.deepEqual(holdings(),[600,10000,5_000_000]);
  assert.equal(oreExchangeMax(state.inventory,camp,from,to),0);
  assert.match(transact(1),/full/);
  assert.equal(decodeSave(encodeSave(state)).state.inventory.items[to],10000);
});

test('Exchange all quotes the greatest quantity affordable in both inputs',()=>{
  const state=createGame(65),[camp]=state.characters;
  state.inventory.items.oridecon=301;state.inventory.zeny=5_040_000;
  assert.equal(oreExchangeMax(state.inventory,camp,'oridecon','bradium'),100);
  state.inventory.zeny=4_940_000;
  assert.equal(oreExchangeMax(state.inventory,camp,'oridecon','bradium'),98);
  state.inventory.items.oridecon=290;
  assert.equal(oreExchangeMax(state.inventory,camp,'oridecon','bradium'),96);
});
