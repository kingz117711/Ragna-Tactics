import test from 'node:test';
import assert from 'node:assert/strict';
import {FORGE} from '../src/data.js';
import {command,createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
const cases=[
 ['volcanic_emblem','Flame Mane',73000, 201000],
 ['dragon_emblem','Dragon_Canine',131000, 430000],
];
for(const [item,material,oldCost,expected] of cases)test(item+' uses the new bottleneck but keeps existing items and stock',()=>{
 const now=1700000000000;
 const s=createGame(240);
 const {materials,zeny}=FORGE[item];
 assert.equal(zeny,0);
 assert.equal(materials[material],expected);
 s.inventory.equipment[item]=1;
 s.inventory.zeny=248100;
 s.inventory.materials={...materials,[material]:oldCost};
 let state=decodeSave(encodeSave(s,now),now).state;
 assert.equal(state.inventory.equipment[item],1);
 assert.equal(state.inventory.materials[material],oldCost);
 const forge=()=>command(state,{type:'forge',item});
 for(const amount of [oldCost,expected-1]){
  state.inventory.materials[material]=amount;
  const before=structuredClone(state.inventory);
  assert.match(forge(),/Gather the required materials/);
  assert.deepEqual(state.inventory,before);
 }
 Object.assign(state.inventory.materials,materials);
 state=decodeSave(encodeSave(state,now),now).state;
 assert.equal(forge(),null);
 assert.equal(state.inventory.equipment[item],2);
 assert.equal(state.inventory.zeny,248100);
 for(const name of Object.keys(materials))assert.equal(state.inventory.materials[name],0);
 assert.match(forge(),/Gather the required materials/);
 assert.equal(decodeSave(encodeSave(state,now),now).state.inventory.equipment[item],2);
});
