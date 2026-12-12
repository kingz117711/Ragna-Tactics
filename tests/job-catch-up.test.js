import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,jobNeed,promotionRequirement} from '../src/data.js';
import {validCatchUpLedger,recordEarlyPromotion,selectCatchUp,applyCatchUpExperience,spendCatchUpPoint} from '../src/job-catch-up.js';

const empty=()=>({version:1,selected:null,stages:{}});
function early(){return recordEarlyPromotion(empty(),'gunslinger','rebellion',40);}
test('every early-promotable class records its own bounded deficit, without inventing points',()=>{
  const found=[];
  for(const [from,job] of Object.entries(JOBS)){
    const next=Object.entries(JOBS).find(([,j])=>j.parent===from)?.[0];
    if(!next||promotionRequirement(from).jobLevel>=job.jobLevelCap)continue;
    found.push(from);
    const level=promotionRequirement(from).jobLevel;
    const ledger=recordEarlyPromotion(empty(),from,next,level);
    assert.deepEqual(ledger.stages[from],{start:level,level,exp:0,points:0});
    assert.ok(validCatchUpLedger(next,ledger));
    assert.deepEqual(recordEarlyPromotion(empty(),from,next,job.jobLevelCap).stages,{});
  }
  assert.deepEqual(found.sort(),['swordsman','mage','archer','acolyte','merchant','thief','gunslinger','ninja','taekwon'].sort());
});
test('catch-up consumes XP once, earns bounded earlier-job points and returns cap overflow',()=>{
  const chosen=selectCatchUp('rebellion',early(),'gunslinger');
  const total=Array.from({length:10},(_,n)=>jobNeed(40+n,'gunslinger')).reduce((a,b)=>a+b,0);
  const result=applyCatchUpExperience('rebellion',chosen,total+123);
  assert.equal(result.earned,10);assert.equal(result.overflow,123);assert.equal(result.ledger.selected,null);
  assert.deepEqual(result.ledger.stages.gunslinger,{start:40,level:50,exp:0,points:10});
  assert.deepEqual(chosen.stages.gunslinger,{start:40,level:40,exp:0,points:0});
  assert.equal(spendCatchUpPoint('rebellion',result.ledger,'gunslinger').stages.gunslinger.points,9);
});
test('split awards match bulk and selection can pause without losing progress',()=>{
  const chosen=selectCatchUp('rebellion',early(),'gunslinger');
  const amounts=[12,jobNeed(40,'gunslinger')-1,50,jobNeed(41,'gunslinger')];
  let ledger=chosen,overflow=0;
  for(const amount of amounts){let next=applyCatchUpExperience('rebellion',ledger,amount);ledger=next.ledger;overflow+=next.overflow;}
  const bulk=applyCatchUpExperience('rebellion',chosen,amounts.reduce((a,b)=>a+b,0));
  assert.deepEqual(ledger,bulk.ledger);assert.equal(overflow,bulk.overflow);
  let paused=selectCatchUp('rebellion',ledger,null);
  let next=applyCatchUpExperience('rebellion',paused,987);
  assert.equal(next.overflow,987);assert.deepEqual(next.ledger,paused);
});
test('rejects invented points, invalid ancestors, capped selected stages and illegal promotions',()=>{
  const x=early();x.stages.gunslinger.points=1;
  assert.equal(validCatchUpLedger('rebellion',x),false);
  assert.equal(validCatchUpLedger('knight',early()),false);
  assert.equal(validCatchUpLedger('rebellion',{version:1,selected:'gunslinger',stages:{gunslinger:null}}),false);
  assert.throws(()=>selectCatchUp('rebellion',early(),'swordsman'));
  assert.throws(()=>recordEarlyPromotion(empty(),'gunslinger','rebellion',39));
  assert.throws(()=>recordEarlyPromotion(empty(),'gunslinger','knight',40));
  assert.throws(()=>spendCatchUpPoint('rebellion',early(),'gunslinger'));
  assert.throws(()=>applyCatchUpExperience('rebellion',early(),-1));
});
