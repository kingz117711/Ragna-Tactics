// Unit tests of research-only examples: NOT tests of the game's sim/commands.
import test from 'node:test';
import assert from 'node:assert/strict';
import {shares,levelMultiplier} from './v3-party-model.mjs';
import {manualRevive,supportRevive} from './v3-revival-policy.mjs';
const char=(id,level)=>({id,level,active:true});
test('party share keeps 20-level gap but rejects 21',()=>{
 let low=char('low',50),high=char('high',70);
 assert.deepEqual(shares(1000,60,[high,low],[high,low]).map(v=>v.exp),[450,600]);
 high=char('high',71);
 assert.deepEqual(shares(1000,60,[high,low],[high,low]).map(v=>v.exp),[750,0]);
});
test('monster level modifier independently blocks an allowed 20-level party',()=>{
 const high=char('high',70),low=char('low',50);
 assert.deepEqual(shares(1000,70,[high,low],[high,low]).map(v=>v.exp),[1000,0]);
 assert.equal(levelMultiplier(50,65),.5);assert.equal(levelMultiplier(50,66),0);
});
test('a non-party contributor is considered for anti-carry',()=>{
 const helper=char('helper',100),low=char('low',20);
 assert.deepEqual(shares(1000,20,[helper,low],[low]).map(v=>v.exp),[0]);
});
const fallen=()=>({id:'c1',hp:0,maxHp:1000,status:'down',mapId:'forest',partyId:'p1',x:2,y:2});
const cleric=()=>({id:'c2',hp:100,maxHp:100,status:'farming',mapId:'forest',partyId:'p1',x:3,y:2,knowsRevive:true,sp:100});
test('free manual field revive retains position, works even if alone, and is idempotent',()=>{
 const c=fallen();assert.equal(manualRevive(c,10),true);assert.equal(c.hp,300);assert.equal(c.mapId,'forest');assert.equal(c.x,2);assert.equal(manualRevive(c,11),false);
});
test('manual MVP revive uses per-character cooldown in the illustrative model',()=>{
 const c=fallen();assert.equal(manualRevive(c,10,{mvpActive:true}),true);c.hp=0;c.status='down';
 assert.equal(manualRevive(c,69,{mvpActive:true}),false);assert.equal(manualRevive(c,70,{mvpActive:true}),true);
});
test('support revive requires alive learned caster, same party/map, distance, SP and cooldown',()=>{
 const a=cleric(),b=fallen();assert.equal(supportRevive(a,b,0),true);assert.equal(a.sp,60);assert.equal(b.hp,300);
 b.hp=0;b.status='down';assert.equal(supportRevive(a,b,44),false);assert.equal(supportRevive(a,b,45),true);
 const c=cleric(),d=fallen();d.partyId='other';assert.equal(supportRevive(c,d,0),false);d.partyId='p1';d.x=100;assert.equal(supportRevive(c,d,0),false);
 d.x=2;c.sp=39;assert.equal(supportRevive(c,d,0),false);c.sp=100;c.knowsRevive=false;assert.equal(supportRevive(c,d,0),false);
});
