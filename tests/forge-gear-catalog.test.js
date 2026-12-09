import assert from 'node:assert/strict';
import {test} from 'node:test';
import {FORGE_SOCKET_ITEM,needsForgeGearId,needsForgeGearReader,setForgeGearAdmission} from '../src/forge-gear-catalog.js';
import {progressionLootItem,progressionLootPool} from '../src/progression-loot.js';
import {addGearToBag,applySoloMvpOutcome,command,createGame,createFieldMvpFixture} from '../src/sim.js';

test('the protected catalog has exactly twelve new pieces and paused draws stay in the old pool',()=>{
 for(const challenge of [100,120,140]){
  const newIds=progressionLootPool(challenge).filter(needsForgeGearId);
  assert.equal(newIds.length,4);
  let marked=0;
  for(let n=0;n<320;n++){
   const request={challenge,rank:'boss',first:true,key:'fixture'+n,owned:()=>new Set(),compatible:()=>true};
   assert.equal(needsForgeGearId(progressionLootItem(request)),false);
   if(needsForgeGearId(progressionLootItem({...request,forgeGear:true})))marked++;
  }
  assert.ok(marked>0);
 }
});
test('bag counts, collection, wear, and a socketed Jormungand each require the reader',()=>{
 const ring='progression_90_ironward_ring';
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
 const mapId='abyss-lake';
 for(const forgeGear of [false,true]){
  const s=createGame(71),[c]=s.characters;
  Object.assign(c,{job:'warlock',level:120,mapId});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
  for(const id of progressionLootPool(120))if(!needsForgeGearId(id))addGearToBag(s,id);
  const boss=createFieldMvpFixture(s,'detardeurus',{at:c});
  s.maps[mapId].monsters=[boss];
  assert.equal(applySoloMvpOutcome(s,{mapId,bossKind:boss.kind,field:true,expectedDefeats:0,respawnSeconds:1800,
   hit:{kind:boss.kind,killer:c.id,contributors:{[c.id]:120},participants:[c.id],mvpContributors:{[c.id]:120}},
   party:[structuredClone(c)],forgeGear}),true);
  assert.equal(needsForgeGearReader(s),forgeGear);
 }
});
