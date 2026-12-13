import test from 'node:test';
import assert from 'node:assert/strict';
import {autoCatalogHealThreshold,combatNumberUnit,resolvedSkillOutputFactor,skillDamageRole,weaponSkillGearFactor} from '../src/combat-tuning.js';
import {combatFinisherImpulse} from '../src/combat-finisher-feedback.js';
import {MAPS,SKILLS,MONSTERS,monsterMaxHp,encounterNumberUnit,ordinaryFieldDurability} from '../src/data.js';
import {createGame,command,settleOffline} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {COMBAT_TUNING_ROWS} from '../src/combat-tuning-rows.js';

test('attack profile is role-specific and preserves onboarding',()=>{
 const original=SKILLS.aimed_bolt;
 assert.equal(resolvedSkillOutputFactor(original,1,29,'ranger'),1);
 assert.ok(resolvedSkillOutputFactor(original,5,100,'ranger')>1);
 assert.ok(resolvedSkillOutputFactor(SKILLS.rolling_cutter,5,150,'guillotineCross')>
   resolvedSkillOutputFactor(original,5,150,'ranger'));
 assert.equal(resolvedSkillOutputFactor(SKILLS.praefatio,5,150,'archBishop'),1);
 assert.notEqual(skillDamageRole(SKILLS.sr_tiger_cannon),skillDamageRole(SKILLS.holy_light));
 assert.equal(combatNumberUnit(29),1);
 assert.ok(combatNumberUnit(145)>combatNumberUnit(100));
 assert.ok(weaponSkillGearFactor({slot:'weapon',equipLevel:80},5)<weaponSkillGearFactor({slot:'weapon',equipLevel:100},9));
 assert.ok(weaponSkillGearFactor({slot:'weapon',equipLevel:100},9)<weaponSkillGearFactor({slot:'weapon',equipLevel:100},15));
});
test('manual heal still works; auto heal respects thresholds and disabling',()=>{
 const heal=(configured,manual=false,legacyPriority=false)=>autoCatalogHealThreshold({manual,legacyPriority,configured});
 assert.equal(heal(.65),.65);assert.equal(heal(0),0);assert.equal(heal(.80,false,true),.77);
 assert.equal(heal(.40,false,true),.40);assert.equal(heal(0,true),1);
});
test('ordinary map rows never replace bosses; tuning uses fixed encounter HP',()=>{
 assert.ok(Object.keys(COMBAT_TUNING_ROWS).length>=50);
 for(const [map,rows] of Object.entries(COMBAT_TUNING_ROWS)){
  assert.equal(MAPS[map].boss,false);
  for(const [kind,[hp,attack]] of Object.entries(rows)){
   assert.equal(Boolean(MONSTERS[kind].mvp),false);assert.ok(Number.isInteger(hp)&&hp>=1&&attack>=1);
   const m={mapId:map,kind};
   assert.equal(monsterMaxHp(m),Math.round(hp*encounterNumberUnit(m)*ordinaryFieldDurability(m)));
  }
 }
});
test('checkpoint damage fractions survive both normal field and boss round trips',()=>{
 const s=createGame(63);
 const snapshots=['magma-2f','biolabs-3f'].map(map=>s.maps[map].monsters[0]);
 for(const m of snapshots)m.hp=Math.round(monsterMaxHp(m)*.423);
 const restored=decodeSave(encodeSave(s,1000),1000).state;
 for(const m of snapshots){
  const saved=restored.maps[m.mapId].monsters.find(n=>n.id===m.id);
  assert.ok(Math.abs(m.hp-saved.hp)<1.1,[m.kind,m.hp,saved.hp]);
 }
});
test('offline worker and foreground use identical tuned combat rows and outcomes',async()=>{
 const compat=await import('../src/farm-worker-compat/sim.js');
 const s=createGame(12);
 const c=s.characters[0];c.level=100;c.job='ranger';c.jobLevel=60;c.skills={aimed_bolt:5};c.activeSkills=['aimed_bolt'];c.activeSkill='aimed_bolt';
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'magma-2f'}),null);
 const a=structuredClone(s),b=structuredClone(s);
 assert.deepEqual(settleOffline(a,60),compat.settleOffline(b,60));
 assert.deepEqual(a,b);
});
test('finisher motion is short, bounded and cosmetic',()=>{
 assert.equal(combatFinisherImpulse(-.01,2),0);
 assert.ok(Math.abs(combatFinisherImpulse(.023,4))<=2.2);
 assert.equal(combatFinisherImpulse(.16,2),0);
});
test('same-level weapons get the same skill progression credit regardless of source',()=>{
 const armory={slot:'weapon',armoryTier:140,equipLevel:140,atk:373};
 const exalted={slot:'weapon',equipLevel:140,atk:296};
 assert.equal(weaponSkillGearFactor(armory,15),weaponSkillGearFactor(exalted,15));
 assert.equal(weaponSkillGearFactor({slot:'garment',equipLevel:150},20),1);
 assert.equal(weaponSkillGearFactor({slot:'weapon',equipLevel:25},20),1);
});
test('Crucible pressure patch changes the attack basis but not its fixed HP',()=>{
 assert.deepEqual(COMBAT_TUNING_ROWS['biolabs-crucible'],{
  kathryne:[226917,610],cecil:[226985,593],seyren:[212950,690],
 });
});
test('Thanatos keeps its old relative HP without throwing away the shared high-number unit',()=>{
 const s=createGame(41);
 const b=s.maps['thanatos-tower'].monsters.find(m=>m.kind===MAPS['thanatos-tower'].monster);
 assert.ok(b&&b.hp>1e9);
 assert.ok(Math.abs(b.hp/encounterNumberUnit(b)-266666667)<2);
 assert.equal(b.hp,monsterMaxHp(b));
});
test('Eremes retains live relative HP while continuing to use the larger damage unit',()=>{
 const s=createGame(83);
 const b=s.maps['biolabs-3f'].monsters.find(m=>m.kind==='eremesMvp');
 assert.ok(b && b.hp>1e9);
 assert.ok(Math.abs(b.hp/encounterNumberUnit(b)-250000000)<2);
});
