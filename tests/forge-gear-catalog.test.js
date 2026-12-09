import assert from 'node:assert/strict';
import {test} from 'node:test';
import {FORGE_SOCKET_ITEM,needsForgeGearId,needsForgeGearReader,setForgeGearAdmission} from '../src/forge-gear-catalog.js';
import {armoryLootItem,armoryLootPool} from '../src/armory.js';
import {addGearToBag,applySoloMvpOutcome,command,createGame} from '../src/sim.js';
import {soloTestPartySave} from './fixtures/mvp-native-replay.mjs';

test('the protected catalog has exactly six new pieces and paused draws stay in the old pool',()=>{
 for(const tier of [100,120,140]){
  const newIds=armoryLootPool(tier,{forgeGear:true}).filter(needsForgeGearId);
  assert.equal(newIds.length,2,tier);
  let marked=0;
  for(let n=0;n<400;n++){
   const request={tier,rank:'boss',first:true,key:'fixture'+n,owned:()=>new Set(),compatible:()=>true};
   assert.equal(needsForgeGearId(armoryLootItem(request)),false);
   if(needsForgeGearId(armoryLootItem({...request,forgeGear:true})))marked++;
  }
  assert.ok(marked>0);
 }
 // Lower rungs never carry a Forge piece at all.
 for(const tier of [10,30,50,80,150])
  assert.equal(armoryLootPool(tier,{forgeGear:true}).filter(needsForgeGearId).length,0);
});
test('bag counts, collection, wear, and a socketed Jormungand each require the reader',()=>{
 const ring='armory_trinket_100_forge1';
 for(const state of [
  {inventory:{gear:{[ring]:1}}},
  {collection:{items:{[ring]:true}}},
  {inventory:{gearItems:[{itemId:ring}]}},
  {characters:[{gear:{accessory1:ring}}]},
  {characters:[{gear:{weapon:{itemId:FORGE_SOCKET_ITEM,cards:['drops']}}}]}
 ])assert.equal(needsForgeGearReader(state),true);
 assert.equal(needsForgeGearReader({inventory:{gearItems:[{itemId:FORGE_SOCKET_ITEM,cards:[]}]}}),false);
});
test('opening a staff socket is gated, but an existing card can always be removed',()=>{
 const s=createGame(1),[c]=s.characters;
 Object.assign(c,{job:'warlock',level:120});
 const staff=addGearToBag(s,FORGE_SOCKET_ITEM);
 assert.equal(command(s,{type:'gear-equip',item:FORGE_SOCKET_ITEM,uid:staff.uid,slot:'weapon',ids:[c.id]}),null);
 s.inventory.cards.drops=1;
 const order={type:'gear-card',uid:staff.uid,card:'drops',ids:[c.id]};
 try{
  assert.match(command(s,order),/compatible cloud save/);
  assert.equal(s.inventory.cards.drops,1);
  setForgeGearAdmission(true);
  assert.equal(command(s,order),null);
  assert.equal(needsForgeGearReader(s),true);
  setForgeGearAdmission(false);
  assert.equal(command(s,{...order,card:null,index:0}),null);
  assert.equal(s.inventory.cards.drops,1);
 }finally{setForgeGearAdmission(false);}
});
test('native boss payout cannot introduce catalog items until the handoff opts in',()=>{
 const mapId='thanatos-tower';
 for(const forgeGear of [false,true]){
  const s=soloTestPartySave('thanatos');
  for(const id of armoryLootPool(140,{forgeGear:true}))if(!needsForgeGearId(id))addGearToBag(s,id);
  const boss=s.maps[mapId].monsters.find(m=>m.kind==='thanatos');
  assert.equal(applySoloMvpOutcome(s,{mapId,bossKind:'thanatos',field:false,expectedDefeats:0,respawnSeconds:1800,
   hit:{kind:boss.kind,killer:'c1',contributors:{c1:150}},party:structuredClone(s.characters),forgeGear}),true);
  assert.equal(needsForgeGearReader(s),forgeGear);
 }
});
