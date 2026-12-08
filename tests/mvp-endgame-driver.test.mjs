import assert from 'node:assert/strict';
import {test} from 'node:test';
import {endgameDriver} from './fixtures/mvp-endgame-driver.mjs';

const mapId='thanatos-tower';
const crew=Array.from({length:5},(_,i)=>({id:'c'+i,hp:100,mapId,order:'hold'}));
const snapshot=(seconds,{occupied=0,phase='shielded',alive=5}={})=>({
 seconds,s:{maps:{[mapId]:{}},characters:crew.map((c,index)=>({...c,hp:index<alive?100:0}))},
 runtime:{seals:{occupied,required:4,phase}},
});
const assignments=orders=>orders.filter(order=>order.type==='thanatos-assign-seals').length;

test('manual seal retry experiment leaves the original first assignment intact',()=>{
 for(const retrySeals of [false,true]){
  const drive=endgameDriver(mapId,{retrySeals});
  assert.equal(assignments(drive(snapshot(50))),1);
  assert.equal(assignments(drive(snapshot(59))),0);
  assert.equal(assignments(drive(snapshot(60))),Number(retrySeals));
 }
});
test('seal retry does not reset increasing occupancy or a full hold',()=>{
 const drive=endgameDriver(mapId,{retrySeals:true});
 assert.equal(assignments(drive(snapshot(50))),1);
 assert.equal(assignments(drive(snapshot(59,{occupied:1}))),0);
 assert.equal(assignments(drive(snapshot(60,{occupied:1}))),0);
 assert.equal(assignments(drive(snapshot(69,{occupied:1,alive:3}))),0);
 assert.equal(assignments(drive(snapshot(70,{occupied:4}))),0);
 assert.equal(assignments(drive(snapshot(80,{phase:'broken'}))),0);
});
