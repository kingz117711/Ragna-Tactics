import test from 'node:test';
import assert from 'node:assert/strict';
import {refineCost,refineSuccessPercent,refineSafeLimit} from '../src/data.js';
test('risky attempt fees rise without charging new players more for safe levels',()=>{
 const weapon={slot:'weapon',weaponLevel:4,refineable:true};
 const armor={slot:'armor',refineable:true};
 assert.equal(refineSafeLimit(weapon),4);
 assert.equal(refineCost(weapon,3).zeny,20000);
 assert.equal(refineCost(weapon,4).zeny,35000);
 assert.equal(refineCost(armor,4).zeny,8000);
 assert.equal(refineSuccessPercent(weapon,3),100);
 assert.equal(refineSuccessPercent(weapon,9),9);
 assert.equal(refineSuccessPercent(weapon,19),6);
 assert.deepEqual(refineCost(weapon,10),{zeny:150000,material:'bradium',amount:1});
 assert.deepEqual(refineCost(armor,10),{zeny:150000,material:'carnium',amount:1});
});

test('protected endgame milestones retain the modeled fifteen-day spend',()=>{
 const checkpoints=[10,14,17], weapon={slot:'weapon',weaponLevel:4,refineable:true};
 const odds=Array.from({length:10},(_,i)=>refineSuccessPercent(weapon,i+10));
 assert.deepEqual(odds,[26,23,20,17,15,13,11,11,8,6]);
 let total=0,last=0;
 for(const [i,rate] of odds.entries()){
   if(checkpoints.includes(i+10))last=0;
   const p=rate/100;
   last=(refineCost(weapon,i+10).zeny+50_000+(1-p)*last)/p;
   total+=last;
 }
 assert.ok(total>585_000_000&&total<587_000_000,total);
});

test('maximum gear ranks have no quote while +19 still quotes a legal attempt',()=>{
 const weapon={slot:'weapon',weaponLevel:4,refineable:true};
 assert.equal(refineCost(weapon,20),null);
 assert.equal(refineCost(weapon,21),null);
 assert.equal(refineCost(weapon,19).material,'bradium');
 assert.equal(refineCost({...weapon,refineable:false},0),null);
});
