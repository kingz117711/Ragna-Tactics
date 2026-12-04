import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCloudSaveGuard,farmProgressKey,savedProgressKey} from '../src/cloud-save-progress.js';
import {createGame,command,tick} from '../src/sim.js';

test('native warning exists only while newer meaningful progress lacks acknowledgement',()=>{
  const window=new EventTarget(),guard=createCloudSaveGuard(window);
  let attached=0,removed=0;
  const add=window.addEventListener.bind(window),remove=window.removeEventListener.bind(window);
  window.addEventListener=(...args)=>{attached++;return add(...args);};
  window.removeEventListener=(...args)=>{removed++;return remove(...args);};
  const warned=()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true}));
  guard.enable(true);assert.ok(!warned());assert.equal(attached,0);
  guard.change();const uploaded=guard.revision;assert.ok(warned());
  guard.change();assert.equal(attached,1);
  guard.confirm(uploaded);assert.ok(warned());assert.equal(removed,0);
  guard.confirm(guard.revision);assert.ok(!warned());assert.equal(removed,1);
  guard.change();assert.ok(warned());
  guard.enable(false);assert.ok(!warned());assert.equal(removed,2);
});
test('idle frames leave progress unchanged, but farming, spending and accepted contracts count',()=>{
  const state=createGame(),initial=state.characters[0];
  const idle=farmProgressKey(state);initial.hp-=2;tick(state,.2);
  assert.equal(farmProgressKey(state),idle);
  const saved=savedProgressKey(state);
  assert.equal(command(state,{type:'bounty-accept',id:'harvest'}),null);
  assert.notEqual(savedProgressKey(state),saved);
  initial.exp+=5;assert.notEqual(farmProgressKey(state),idle);
  const earned=farmProgressKey(state);state.inventory.items.red_potion++;
  assert.notEqual(farmProgressKey(state),earned);
});
