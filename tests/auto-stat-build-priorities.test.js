import test from 'node:test';
import assert from 'node:assert/strict';
import {JOBS,GEAR_ITEMS,jobIsSelectable,classBuilds} from '../src/data.js';
import {createGame,autoAllocationPlan,availablePoints,spentStatPoints,statRaiseCost,statAllocationFocus,stats} from '../src/sim.js';
import {statAllocationReview} from '../src/stat-allocation-review.js';
import {attributeCapForLevel} from '../src/advanced-stat-caps.js';

const character=(job,buildId,level=50,more={})=>({id:'fixture',job,buildId,level,attributes:{},skills:{},gear:{},...more});
const plan=(...args)=>autoAllocationPlan(character(...args));
test('bow Archer/advanced bow builds put DEX first and never suggest STR',()=>{
 for(const job of ['archer','hunter','sniper','ranger'])for(const {id} of classBuilds(job))for(const level of [1,20,50,98,99,150]){
  const a=plan(job,id,level);
  assert.equal(a.str,undefined,job+'/'+id);
  assert.ok(a.dex>=Math.max(a.agi??0,a.int??0,a.luk??0,a.vit??0),job+'/'+id);
 }
 assert.equal(statAllocationFocus(character('archer',null)).key,'ranged');
 assert.equal(statAllocationFocus(character('archer','deleted-legacy-id')).key,'ranged');
 // Valid bow preset is not retargeted by wearing a temporary dagger.
 assert.deepEqual(plan('archer','archer-volley',20,{gear:{weapon:{itemId:'knife'}}}),plan('archer','archer-volley',20));
});
test('Katar Crit prioritizes STR AGI LUK and preserves manual VIT or DEX',()=>{
 const c=character('assassin','assassin-katar',50,{skillTrainingPreset:'assassin-crit'});
 const p=autoAllocationPlan(c);
 assert.deepEqual(Object.keys(p),['str','agi','luk']);
 assert.ok(p.str>=p.agi&&p.agi>=p.luk);
 assert.equal(statAllocationFocus(c).buildName,'Katar Crit');
 const review=statAllocationReview(c,{vit:3,dex:2});
 assert.equal(review.buildName,'Katar Crit');
 assert.deepEqual(review.priorities,['str','agi','luk']);
 for(const [id,amount] of [['vit',3],['dex',2]])assert.deepEqual(review.rows.find(x=>x.id===id),{id,before:1,after:amount+1,manual:amount,automatic:0,cost:amount*2});
 assert.notEqual(statAllocationReview({...c,skillTrainingPreset:null}).key,statAllocationReview(c).key);
 assert.deepEqual(autoAllocationPlan({...c,skillTrainingPreset:null}),p);
 const poison={...c,buildId:'assassin-poison'};
 assert.deepEqual(autoAllocationPlan(poison),autoAllocationPlan({...poison,skillTrainingPreset:null}));
 assert.equal(statAllocationFocus(poison).buildName,'Assassin Dagger Poison');
 assert.deepEqual(Object.keys(plan('guillotineCross','gc-sustain',100)),['agi','str','luk']);
 assert.deepEqual(plan('guillotineCross','assassin-poison',100),plan('guillotineCross','gc-sustain',100));
 assert.ok(plan('guillotineCross','gc-wound',100).vit>0);
 assert.deepEqual(plan('assassin','assassin-katar',50),p);
 assert.equal(statAllocationFocus(character('archer','archer-volley',50,{skillTrainingPreset:'assassin-crit'})).key,'ranged');
});
test('selected role changes stat priorities; skill reach never makes a melee weapon DEX-based',()=>{
 for(const [job,id,lead] of [['knight','knight-dragon','str'],['runeKnight','knight-dragon','str'],['crusader','crusader-spear','str'],['paladin','crusader-spear','int'],['kagerou','kagerou-blade','str'],['rogue','rogue-copy','str'],
 ['rogue','rogue-bow','dex'],['archBishop','priest-support','int'],['acolyte','acolyte-striker','int'],['swordsman','swordsman-guard','vit'],['swordsman','swordsman-vanguard','str']]){
  const p=plan(job,id);
  assert.equal(Object.keys(p)[0],lead,job+' '+id);
  assert.ok(p[lead]>=Math.max(...Object.values(p)),job+' '+id);
 }
 assert.ok(plan('sniper','sniper-falcon').luk>plan('sniper','sniper-auto').luk);
 assert.ok(plan('archer','archer-trapper').int>0);
});
test('planner gains actual bow ATK and supplies crit/attack speed from allocated points without gear changes',()=>{
 const base=createGame(7).characters[0];
 const archer={...base,...character('archer','archer-volley',20,{gear:{weapon:{itemId:'bow'}}})};
 assert.equal(GEAR_ITEMS.bow.kind,'Bow');
 const bowBefore=stats(archer,{legacyVitals:true});
 assert.equal(bowBefore.isRangedAtk,true);
 const bowAfter=stats({...archer,attributes:autoAllocationPlan(archer)},{legacyVitals:true});
 assert.ok(bowAfter.atk>bowBefore.atk);
 const assassin={...base,...character('assassin','assassin-katar',50)};
 const baseline=stats(assassin,{legacyVitals:true});
 const allocated=stats({...assassin,attributes:autoAllocationPlan(assassin)},{legacyVitals:true});
 assert.ok(allocated.atk>baseline.atk&&allocated.crit>baseline.crit&&allocated.interval<baseline.interval);
});
test('Soul Reaper Curse Support and Spirit Burst follow distinct stat roles',()=>{
 for(const id of ['sr-curse','soul-linker-support']){
  const c=character('soulReaper',id,120);
  assert.deepEqual(statAllocationFocus(c).priorities,['int','vit','dex']);
  assert.ok(autoAllocationPlan(c).vit>autoAllocationPlan(c).dex);
 }
 for(const id of ['sr-drain','soul-linker-spirit']){
  const c=character('soulReaper',id,120);
  assert.deepEqual(statAllocationFocus(c).priorities,['int','dex','vit']);
  assert.ok(autoAllocationPlan(c).dex>autoAllocationPlan(c).vit);
 }
});
test('Ranger Arrow Storm keeps DEX primary with AGI and enough VIT for field pressure',()=>{
 for(const id of ['sniper-auto','ranger-arrowstorm']){
  const c=character('ranger',id,100);
  const p=autoAllocationPlan(c);
  assert.deepEqual(statAllocationFocus(c).priorities,['dex','agi','vit','luk']);
  assert.ok(p.dex>p.agi&&p.agi>p.vit&&p.vit>p.luk&&p.vit>=35);
  assert.equal(p.str,undefined);
 }
});
test('all selectable builds, fallback jobs and cap crossing produce deterministic legal plans',()=>{
 let builds=0,checks=0;
 for(const job of Object.keys(JOBS).filter(jobIsSelectable))for(const id of [...classBuilds(job).map(b=>b.id),null,'retired-build']){
  builds++;
  for(const level of [1,20,30,50,98,99,100,120,150]){
   const c=character(job,id,level),plan=autoAllocationPlan(c),available=availablePoints(c);
   assert.deepEqual(plan,autoAllocationPlan(c));
   assert.ok(spentStatPoints(plan)<=available);
   for(const value of Object.values(plan))assert.ok(Number.isInteger(value)&&value>0&&value<=attributeCapForLevel(level));
   const remaining=available-spentStatPoints(plan);
   assert.ok(statAllocationFocus(c).priorities.every(stat=>{
    const n=plan[stat]??0;return n>=attributeCapForLevel(level)||statRaiseCost(1+n)>remaining;
   }));
   checks++;
  }
 }
 assert.equal(builds,299);
 assert.equal(checks,2691);
});
