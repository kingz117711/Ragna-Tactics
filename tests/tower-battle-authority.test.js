import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,stats,autoAllocationPlan} from '../src/sim.js';
import {defaultSkills} from '../src/data.js';
import {createTowerBattleAuthority} from '../cloudflare/tower/battle-authority.js';
import {planFloor,towerWeek} from '../src/challenger-tower/plan.js';

const year0=Date.parse('2026-12-13T15:59:55Z');
function setup(options={}){
  const source=createGame(7);
  const c=source.characters[0]; c.job='runeKnight';c.level=150;c.jobLevel=50;
  Object.assign(c,defaultSkills(c.job));c.attributes=autoAllocationPlan(c);c.hp=stats(c).hp;c.sp=stats(c).sp;
  const admission={source,ownerId:100,attemptId:'try',admittedRevision:21,party:[c.id],best:0,seed:9,now:year0,...options};
  return {a:createTowerBattleAuthority(admission),source,admission,id:c.id};
}
function pulse(a,t,orders=[]){return a.frame({previousRev:a.snapshot().revision,orders},year0+t);}
function clear(a){
  let t=100;
  for(;t<60000;t+=300)if(pulse(a,t).frame.phase==='cleared')return t;
  throw Error('fixture did not clear');
}
test('authoritative proof follows actual wave death, uses server time, and does not mutate the source save',()=>{
  const {a,source}=setup(),before=JSON.stringify(source);
  a.ready(year0);
  assert.equal(a.clearProof(),null);
  const t=clear(a),p=a.clearProof();
  assert.equal(p.ownerId,100);assert.equal(p.attemptId,'try');assert.equal(p.admittedRevision,21);
  assert.equal(p.clearFloor,1);assert.equal(p.rotationWeek,towerWeek(year0));assert.equal(p.payoutWeek,towerWeek(year0+t));
  assert.ok(p.payoutWeek>p.rotationWeek);
  assert.deepEqual(p.defeatedKeys,planFloor(1).waves.flatMap((wave,w)=>wave.map((_,i)=>'1:'+w+':'+i)));
  assert.equal(JSON.stringify(source),before);
  p.crew[0].after.hp=-20;assert.notEqual(a.clearProof().crew[0].after.hp,-20);
  assert.throws(()=>a.nextAfterSettlement({floor:2},year0+t),/not settled/);
  assert.equal(a.nextAfterSettlement({floor:1},year0+t).floor,2);
  assert.equal(a.clearProof(),null);
});
test('a hidden gap cannot fast-forward, stale revision or illegal order cannot claim clear',()=>{
  const {a,id}=setup();
  a.ready(year0);
  const v=a.snapshot();
  assert.equal(pulse(a,20000).frame.phase,'countdown');
  assert.equal(a.snapshot().step,0);
  assert.deepEqual(a.frame({previousRev:v.revision},year0+20000),{conflict:true,frame:a.snapshot()});
  assert.throws(()=>pulse(a,20300,[{seq:2,type:'move',ids:[id],point:{x:0,y:0}}]),/sequence/);
  for(let t=20300;t<=25400;t+=300)pulse(a,t);
  assert.equal(a.snapshot().phase,'combat');
  assert.match(pulse(a,25400,[{seq:1,type:'focus',ids:['non-roster'],targetTowerId:'1:0:0'}]).accepted[0].error,/Invalid/);
  assert.match(pulse(a,25400,[{seq:2,type:'focus',ids:[id],targetTowerId:'arbitrary'}]).accepted[0].error,/living/);
  assert.match(pulse(a,25400,[{seq:3,type:'move',ids:[id],point:{x:0,y:Infinity}}]).accepted[0].error,/position/);
  assert.match(pulse(a,25400,[{seq:4,type:'buy',ids:[id]}]).accepted[0].error,/Invalid/);
  assert.equal(a.clearProof(),null);
  assert.equal(a.leave(year0+25400).phase,'leave');
  assert.equal(a.clearProof(),null);
  assert.throws(()=>setup({floor:6,best:0}),/Locked/);
});

test('slow visible Tower polls make capped progress; explicit resume consumes no hidden time',()=>{
  const {a}=setup();
  a.ready(year0);
  let at=year0;
  const frame=(clockMode)=>a.frame({previousRev:a.snapshot().revision,clockMode},at).frame;
  for(let i=1;i<=4;i++){
    at+=2200;
    assert.equal(frame('visible').step,i*10);
  }
  at+=60_000;
  assert.equal(frame('resume').step,40);
  at+=300;
  assert.equal(frame('visible').step,43);
  at+=2200;
  assert.equal(frame().step,43);
  assert.throws(()=>frame('unsupported'),/clock mode/);
});
