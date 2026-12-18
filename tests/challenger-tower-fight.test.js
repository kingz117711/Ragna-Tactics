import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS, monsterMaxHp} from '../src/data.js';
import {command, createGame} from '../src/sim.js';
import {encodeSave, decodeSave} from '../src/persistence.js';
import {startTowerFight, readyTowerFight, stepTowerFight, nextTowerFight, towerFightOrder} from '../src/challenger-tower/fight.js';

const source = () => createGame(91, {soloMapId:'meadow'});
function start(fight) { readyTowerFight(fight); stepTowerFight(fight, 46); }
function weakenWave(fight) { for(const m of fight.s.maps[fight.mapId].monsters) if(m.hp>0) m.hp=1; }
function runUntilEnd(fight) {
  for(let i=0;i<100 && fight.run.phase !== 'cleared' && fight.run.phase !== 'wipe';i++) {
    weakenWave(fight); stepTowerFight(fight, 30);
  }
}

test('detached combat uses real simulation, exact HP budgets and no field earnings', () => {
  const original=source(), before=structuredClone(original);
  const fight=startTowerFight(original,{party:['c1','c2']});
  assert.deepEqual(original,before);
  assert.equal(fight.run.phase,'ready');
  assert.equal(fight.s.maps[fight.mapId].monsters.length,0);
  const inventory=structuredClone(fight.s.inventory), milestones=structuredClone(fight.s.milestones);
  start(fight);
  const units=fight.s.maps[fight.mapId].monsters;
  assert.equal(fight.run.phase,'combat');
  assert.equal(units.reduce((sum,m)=>sum+monsterMaxHp(m),0),fight.run.encounter.hp);
  runUntilEnd(fight);
  assert.equal(fight.run.phase,'cleared');
  assert.ok(units.every(m=>m.hp===0 && m.rewarded));
  assert.deepEqual(fight.s.inventory,inventory);
  assert.deepEqual(fight.s.milestones,milestones);
  assert.deepEqual(original,before);
  assert.equal(fight.run.best,1);
  nextTowerFight(fight);
  assert.equal(fight.run.floor,2);
  assert.equal(fight.run.phase,'ready');
  assert.deepEqual(original,before);
});

test('two-wave combat never respawns and waits through the warning', () => {
  const fight=startTowerFight(source(),{party:['c1','c2'],best:5,floor:6});
  for (let floor=6;floor<=8;floor++) {
    start(fight);
    if(floor===8) {
      for(let i=0;i<100 && fight.run.phase==='combat';i++) { weakenWave(fight); stepTowerFight(fight,1); }
      // Reach the end of wave one without advancing time through the warning.
      while(fight.run.phase==='combat') {weakenWave(fight); stepTowerFight(fight,1);}
      assert.equal(fight.run.phase,'warning');
      assert.equal(fight.run.wave,1);
      assert.ok(fight.s.maps[fight.mapId].monsters.every(m=>m.hp===0));
      stepTowerFight(fight,14);
      assert.equal(fight.run.phase,'warning');
      stepTowerFight(fight,1);
      assert.equal(fight.run.phase,'combat');
      assert.ok(fight.s.maps[fight.mapId].monsters.some(m=>m.hp>0));
    }
    runUntilEnd(fight);
    assert.equal(fight.run.phase,'cleared');
    if(floor<8)nextTowerFight(fight);
  }
});

test('wipe is terminal and no automatic field revival is possible', () => {
  const fight=startTowerFight(source(),{party:['c1']});
  start(fight);
  fight.s.characters[0].hp=0;
  stepTowerFight(fight,1);
  assert.equal(fight.run.phase,'wipe');
  stepTowerFight(fight,1000);
  assert.equal(fight.s.characters[0].hp,0);
  assert.throws(()=>nextTowerFight(fight));
});

test('instance definitions are not normal fields, deployments or accepted save assignments', () => {
  assert.ok(!Object.keys(MAPS).includes('challenger-vesper'));
  const game=source();
  assert.ok(command(game,{type:'deploy',ids:['c1'],mapId:'challenger-vesper'}));
  game.characters[0].mapId='challenger-vesper';
  assert.throws(()=>decodeSave(encodeSave(game)));
});

test('invalid parties and arbitrary orders are rejected without mutating source', () => {
  const game=source(), before=structuredClone(game);
  assert.throws(()=>startTowerFight(game,{party:['missing']}));
  game.characters[0].hp=0;
  assert.throws(()=>startTowerFight(game,{party:['c1']}));
  game.characters[0].hp=before.characters[0].hp;
  const fight=startTowerFight(game,{party:['c1']});
  assert.ok(towerFightOrder(fight,{type:'move',ids:['c1'],point:{x:0,y:0}}));
  start(fight);
  assert.ok(towerFightOrder(fight,{type:'deploy',ids:['c1'],mapId:'meadow'}));
  assert.ok(towerFightOrder(fight,{type:'move',ids:['c2'],point:{x:0,y:0}}));
  assert.deepEqual(game,before);
});

test('all chambers load isolated native combat without changing the original guild', () => {
  const original=source(), before=structuredClone(original);
  for(const [floor,hall] of [[1,'vesper'],[11,'garden'],[31,'forge'],[41,'orrery'],[91,'crown']]) {
    const fight=startTowerFight(original,{party:['c1','c2'],floor,best:floor-1});
    assert.equal(fight.mapId,'challenger-'+hall);
    start(fight);
    assert.equal(fight.run.phase,'combat');
    assert.ok(fight.s.maps[fight.mapId].monsters.length>0);
    assert.ok(fight.s.characters.every(c=>c.mapId===fight.mapId));
  }
  assert.deepEqual(original,before);
});

test('manual focus and movement use live simulation and reject blocked ground', () => {
  const original=source(), before=structuredClone(original);
  const fight=startTowerFight(original,{party:['c1','c2']});
  start(fight);
  const monster=fight.s.maps[fight.mapId].monsters[0];
  assert.equal(towerFightOrder(fight,{type:'focus',ids:['c1','c2'],targetId:monster.id}),null);
  assert.ok(fight.s.characters.every(c=>c.order==='focus' && c.targetId===monster.id));
  assert.ok(towerFightOrder(fight,{type:'move',ids:['c1','c2'],point:{x:25,y:25}}));
  assert.ok(fight.s.characters.every(c=>c.order==='focus'));
  assert.equal(towerFightOrder(fight,{type:'move',ids:['c1','c2'],point:{x:0,y:0}}),null);
  assert.ok(fight.s.characters.every(c=>c.order==='move' && c.destination));
  assert.deepEqual(original,before);
});

test('MVP warning resolves through isolated combat and cannot pay field rewards', async () => {
  const {towerEncounter} = await import('../src/challenger-tower/encounter.js');
  const original=source(), before=structuredClone(original);
  const fight=startTowerFight(original,{party:['c1'],best:5,floor:6});
  // F10 uses the same hall as F6. The test fixture bypasses intervening clears;
  // this does not expose a checkpoint in a live guild.
  fight.run={...fight.run,floor:10,best:9,encounter:towerEncounter(10)};
  fight.s.characters[0].autoBattle.enabled=false;
  start(fight);
  for(const mob of fight.s.maps[fight.mapId].monsters) mob.timer=999;
  stepTowerFight(fight,59);
  assert.equal(fight.bossPattern.warning.type,'burst');
  const hp=fight.s.characters[0].hp;
  stepTowerFight(fight,30);
  assert.ok(fight.s.characters[0].hp<hp);
  assert.equal(fight.bossPattern.warning,null);
  assert.deepEqual(original,before);
});

test('the detached review fixture can inspect a boss floor without unlocking a real guild', async () => {
  const {startTowerReviewFight}=await import('../src/challenger-tower/fight.js');
  const original=source(), before=structuredClone(original);
  const fight=startTowerReviewFight(original,{party:['c1'],floor:100});
  assert.equal(fight.run.floor,100);
  assert.equal(fight.run.encounter.rank,'mvp');
  assert.equal(fight.mapId,'challenger-crown');
  assert.deepEqual(original,before);
  assert.throws(()=>startTowerReviewFight(original,{party:['c1'],floor:101,mode:'regular'}));
});

test('MVP soft enrage uses active combat time and never changes field monsters', async () => {
  const {towerEncounter}=await import('../src/challenger-tower/encounter.js');
  const {monsterAtk}=await import('../src/data.js');
  const fight=startTowerFight(source(),{party:['c1'],best:5,floor:6});
  fight.run={...fight.run,floor:10,best:9,encounter:towerEncounter(10)};
  fight.s.characters[0].autoBattle.enabled=false;
  start(fight);
  fight.s.characters[0].hp=1e12;
  const mobs=fight.s.maps[fight.mapId].monsters;
  for(const m of mobs)m.timer=1e6;
  const boss=mobs[0], base=monsterAtk(boss);
  stepTowerFight(fight,1000);
  stepTowerFight(fight,799);
  assert.equal(boss.towerEnrageStacks,0);
  assert.equal(monsterAtk(boss),base);
  stepTowerFight(fight,150);
  assert.equal(boss.towerEnrageStacks,1);
  assert.equal(monsterAtk(boss),Math.round(base*1.1));
  const field={kind:boss.kind,mapId:'meadow',towerEnrageStacks:9};
  assert.equal(monsterAtk(field),monsterAtk({...field,towerEnrageStacks:0}));
});

test('experimental tuning changes only the tower MVP and never the source guild or field stats', async () => {
  const {startTowerReviewFight}=await import('../src/challenger-tower/fight.js');
  const {monsterAtk,monsterMaxHp}=await import('../src/data.js');
  const original=source(), before=structuredClone(original);
  const options={party:['c1'],floor:10};
  const base=startTowerReviewFight(original,options);
  const tuned=startTowerReviewFight(original,{...options,bossHpMultiplier:.1,bossAttackMultiplier:.1});
  start(base);start(tuned);
  const originalBoss=base.s.maps[base.mapId].monsters[0];
  const tunedBoss=tuned.s.maps[tuned.mapId].monsters[0];
  assert.equal(monsterMaxHp(tunedBoss),Math.round(monsterMaxHp(originalBoss)*.1));
  assert.equal(monsterAtk(tunedBoss),Math.round(monsterAtk(originalBoss)*.1));
  assert.equal(monsterMaxHp(tuned.s.maps[tuned.mapId].monsters[1]),monsterMaxHp(base.s.maps[base.mapId].monsters[1]));
  const field={kind:originalBoss.kind,mapId:'meadow',towerAttackScale:.1};
  assert.equal(monsterAtk(field),monsterAtk({...field,towerAttackScale:1}));
  assert.throws(()=>startTowerReviewFight(original,{...options,bossAttackMultiplier:0}));
  assert.throws(()=>startTowerReviewFight(original,{...options,bossHpMultiplier:2}));
  assert.deepEqual(original,before);
});

test('rotating MVPs use the same floor-based HP, attack and defense template', async()=>{
  const {startTowerReviewFight,towerMvpTemplate}=await import('../src/challenger-tower/fight.js');
  const {monsterAtk,monsterMaxHp,monsterHitDamage,encounterCombatLevel}=await import('../src/data.js');
  const original=source();
  for(const floor of [10,20,30,40,50,60,70,80,90,100]){
    let expected=null;const kinds=new Set();
    for(let week=0;week<14;week++){
      const fight=startTowerReviewFight(original,{party:['c1'],floor,week});
      const template=towerMvpTemplate(fight.run.encounter);
      start(fight);
      const boss=fight.s.maps[fight.mapId].monsters[0];kinds.add(boss.kind);
      const actual={template,attack:monsterAtk(boss),hp:monsterMaxHp(boss),
        hit:monsterHitDamage(boss,monsterAtk(boss),20),level:encounterCombatLevel(boss)};
      if(expected)assert.deepEqual(actual,expected);else expected=actual;
    }
    assert.equal(kinds.size,14);
  }
});

test('review HP curves and MVP guard templates remain isolated across floors and weeks',async()=>{
  const {startTowerReviewFight}=await import('../src/challenger-tower/fight.js');
  const {proposedFloorHpMultiplier,proposedMvpHpMultiplier}=await import('../src/challenger-tower/tuning.js');
  const {monsterAtk}=await import('../src/data.js');
  const guild=source(),snapshot=structuredClone(guild);
  for(let floor=1;floor<=100;floor++){
    assert.ok(proposedFloorHpMultiplier(floor)>0&&proposedFloorHpMultiplier(floor)<=1);
    assert.ok(proposedMvpHpMultiplier(floor)>0&&proposedMvpHpMultiplier(floor)<=1);
    const a=startTowerReviewFight(guild,{floor,week:0,party:['c1'],floorTemplate:true});
    assert.equal(a.run.encounter.hp,a.run.encounter.waves.flat().reduce((n,u)=>n+u.maxHp,0));
  }
  for(const floor of [10,50,100]){
    let expected;
    for(let week=0;week<14;week++){
      const fight=startTowerReviewFight(guild,{floor,week,party:['c1'],floorTemplate:true});start(fight);
      const guards=fight.s.maps[fight.mapId].monsters.slice(1);
      const values=guards.map(m=>[monsterAtk(m),m.towerMvpDefense,m.towerMvpLevel]);
      if(expected)assert.deepEqual(values,expected);else expected=values;
    }
  }
  assert.deepEqual(guild,snapshot);
});

test('floor template follows the attempt to the next MVP floor',async()=>{
  const {startTowerReviewFight,nextTowerFight}=await import('../src/challenger-tower/fight.js');
  const {proposedMvpHpMultiplier}=await import('../src/challenger-tower/tuning.js');
  const {towerEncounter}=await import('../src/challenger-tower/encounter.js');
  const fight=startTowerReviewFight(source(),{floor:19,party:['c1'],bossHpMultiplier:'template'});
  fight.run={...fight.run,phase:'cleared'};
  nextTowerFight(fight);
  assert.equal(fight.run.floor,20);
  assert.equal(fight.bossHpMultiplier,proposedMvpHpMultiplier(20));
  const encounter=towerEncounter(20,'regular',fight.run.week);
  assert.equal(fight.run.encounter.waves[0][0].maxHp,Math.max(1,Math.round(encounter.waves[0][0].maxHp*proposedMvpHpMultiplier(20))));
});

test('rotating mini bosses and their guards share the floor combat template',async()=>{
  const {startTowerReviewFight}=await import('../src/challenger-tower/fight.js');
  const {monsterAtk,encounterCombatLevel}=await import('../src/data.js');
  for(const floor of [5,25,55,75,95]){
    let expected=null;const species=new Set();
    for(let week=0;week<10;week++){
      const fight=startTowerReviewFight(source(),{floor,week,party:['c1'],floorTemplate:true});
      start(fight);
      const [boss,...guards]=fight.s.maps[fight.mapId].monsters;
      species.add(boss.kind);
      const observed={hp:monsterMaxHp(boss),atk:monsterAtk(boss),level:encounterCombatLevel(boss),def:boss.towerMvpDefense,
        guardHp:monsterMaxHp(guards[0]),guardAtk:monsterAtk(guards[0]),guardLevel:encounterCombatLevel(guards[0])};
      if(expected)assert.deepEqual(observed,expected);else expected=observed;
      for(const guard of guards){assert.equal(monsterAtk(guard),observed.guardAtk);assert.equal(encounterCombatLevel(guard),observed.guardLevel);}
    }
    assert.equal(species.size,10);
  }
});
