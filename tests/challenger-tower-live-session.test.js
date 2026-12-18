import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,tick} from '../src/sim.js';
import {savedProgressKey} from '../src/cloud-save-progress.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {readyTowerFight,stepTowerFight} from '../src/challenger-tower/fight.js';
import {beginLiveTower,endLiveTower,hasLiveTower,advanceLiveTowerFloor,towerSaveProjection} from '../src/challenger-tower/live-session.js';

const game=()=>createGame(71);

test('live admission uses real characters and restores field assignments without refunding supplies',()=>{
  const s=game();assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  const c=s.characters[0],other=structuredClone(s.characters[1]);
  const prior=structuredClone({mapId:c.mapId,x:c.x,y:c.y,home:c.home,order:c.order,status:c.status,autoBattle:c.autoBattle});
  const inventory=structuredClone(s.inventory),session=beginLiveTower(s,{party:['c1'],week:42});
  assert.equal(session.fight.s,s);assert.equal(hasLiveTower(s),true);
  assert.equal(c.mapId,'challenger-vesper');assert.deepEqual(s.characters[1],other);
  assert.throws(()=>beginLiveTower(s,{party:['c2']}));
  assert.throws(()=>decodeSave(encodeSave(s)),/./);
  c.potions=0;c.hp=Math.max(1,c.hp-3);
  const hp=c.hp;assert.equal(endLiveTower(session),true);
  assert.equal(hasLiveTower(s),false);assert.equal(endLiveTower(session),false);
  assert.deepEqual({mapId:c.mapId,x:c.x,y:c.y,home:c.home,order:c.order,status:c.status,autoBattle:c.autoBattle},prior);
  assert.equal(c.potions,0);assert.equal(c.hp,hp);assert.deepEqual(s.inventory,inventory);
  assert.equal(Object.hasOwn(s.maps,'challenger-vesper'),false);
  assert.doesNotThrow(()=>decodeSave(encodeSave(s)));
});

test('world continues once per step in ready, warning and combat while the instance runs',()=>{
  const s=game();const session=beginLiveTower(s,{party:['c1']});
  let t=s.time;stepTowerFight(session.fight,10);assert.ok(Math.abs(s.time-t-1)<1e-6);
  readyTowerFight(session.fight);t=s.time;stepTowerFight(session.fight,46);
  assert.ok(Math.abs(s.time-t-4.6)<1e-6);assert.equal(session.fight.run.phase,'combat');
  assert.ok(session.fight.s.maps[session.fight.mapId].monsters.length>0);
  endLiveTower(session);
});

test('invalid entry is atomic, floor transition never moves unrelated guild members, and wipe cannot revive',()=>{
  const s=game(),before=structuredClone(s);assert.throws(()=>beginLiveTower(s,{party:['missing']}));assert.deepEqual(s,before);
  const session=beginLiveTower(s,{party:['c1']}),other=structuredClone(s.characters[1]);
  session.fight.run={...session.fight.run,phase:'cleared'};
  advanceLiveTowerFloor(session);assert.equal(session.fight.run.floor,2);assert.deepEqual(s.characters[1],other);
  s.characters[0].hp=0;s.characters[0].status='down';endLiveTower(session);
  assert.equal(s.characters[0].hp,0);assert.equal(s.characters[0].status,'down');
  assert.doesNotThrow(()=>decodeSave(encodeSave(s)));
});

test('live tower clears grant no tower loot and preserve other field state',()=>{
  const s=game(),session=beginLiveTower(s,{party:['c1']}),inventory=structuredClone(s.inventory),milestones=structuredClone(s.milestones);
  readyTowerFight(session.fight);stepTowerFight(session.fight,46);
  for(let i=0;i<120&&session.fight.run.phase==='combat';i++){
    for(const mob of s.maps[session.fight.mapId].monsters)if(mob.hp>0)mob.hp=1;
    stepTowerFight(session.fight,10);
  }
  assert.equal(session.fight.run.phase,'cleared');
  assert.deepEqual(s.inventory,inventory);assert.deepEqual({...s.milestones,towerWeekly:undefined},{...milestones,towerWeekly:undefined});
  endLiveTower(session);assert.doesNotThrow(()=>decodeSave(encodeSave(s)));
});

test('save projection restores fields on a copy without ending the live attempt',async()=>{
  const {towerSaveProjection}=await import('../src/challenger-tower/live-session.js');
  const s=game();assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  const c=s.characters[0],session=beginLiveTower(s,{party:['c1']});c.potions=0;
  const projected=towerSaveProjection(s);
  assert.notEqual(projected,s);assert.equal(c.mapId,session.fight.mapId);
  assert.equal(projected.characters[0].mapId,'meadow');assert.equal(projected.characters[0].potions,0);
  assert.equal(Object.hasOwn(projected.maps,session.fight.mapId),false);
  const loaded=decodeSave(encodeSave(projected)).state;
  assert.equal(loaded.characters[0].mapId,'meadow');assert.equal(loaded.characters[0].potions,0);
  assert.equal(hasLiveTower(s),true);endLiveTower(session);
});

test('Regular clears are saved across rotations without unlocking unearned checkpoints',async()=>{
  const {towerSaveProjection}=await import('../src/challenger-tower/live-session.js');
  const s=game(),session=beginLiveTower(s,{party:['c1'],week:17});
  readyTowerFight(session.fight);stepTowerFight(session.fight,46);
  for(let i=0;i<120&&session.fight.run.phase==='combat';i++){
    for(const m of s.maps[session.fight.mapId].monsters)if(m.hp>0)m.hp=1;
    stepTowerFight(session.fight,10);
  }
  assert.equal(session.fight.run.phase,'cleared');
  assert.deepEqual(s.milestones.towerWeekly,{week:17,best:1});
  const decoded=decodeSave(encodeSave(towerSaveProjection(s))).state;
  assert.deepEqual(decoded.milestones.towerWeekly,{week:17,best:1});
  endLiveTower(session);
  assert.throws(()=>beginLiveTower(s,{party:['c1'],week:18,floor:6,best:100}));
  const next=beginLiveTower(s,{party:['c1'],week:18});assert.equal(next.fight.run.best,1);endLiveTower(next);
  decoded.milestones.towerWeekly.best=101;
  assert.throws(()=>decodeSave(encodeSave(decoded)));
});

test('Infinite has independent persistent progress and crosses floor 100',async()=>{
  const {towerSaveProjection}=await import('../src/challenger-tower/live-session.js');
  const s=game();s.milestones.towerEndlessBest=100;
  const session=beginLiveTower(s,{party:['c1'],mode:'endless',floor:101,week:20});
  assert.equal(session.fight.run.floor,101);
  assert.equal(session.fight.run.best,100);
  assert.equal(session.fight.run.mode,'endless');
  assert.equal(decodeSave(encodeSave(towerSaveProjection(s))).state.milestones.towerEndlessBest,100);
  endLiveTower(session);
  const weekly=beginLiveTower(s,{party:['c1'],week:20});assert.equal(weekly.fight.run.best,0);endLiveTower(weekly);
});

test('tower group orders cannot move party members still farming another map',()=>{
  const s=game();assert.equal(command(s,{type:'party',ids:['c1','c2']}),null);
  assert.equal(command(s,{type:'deploy',ids:['c1','c2'],mapId:'meadow'}),null);
  const session=beginLiveTower(s,{party:['c1']});
  readyTowerFight(session.fight);stepTowerFight(session.fight,46);
  const fieldMember=structuredClone(s.characters[1]);
  assert.equal(command(s,{type:'move',ids:['c1'],individual:false,mapId:session.fight.mapId,point:{x:0,y:0}}),null);
  assert.deepEqual(s.characters[1],fieldMember);
  endLiveTower(session);
});

test('tactics changed during a run persist, but original field range is restored',()=>{
  const s=game(),c=s.characters[0],priorWholeMap=c.autoBattle.wholeMap;
  const session=beginLiveTower(s,{party:['c1']});
  c.autoBattle={...c.autoBattle,target:'nearest',wholeMap:true};
  endLiveTower(session);
  assert.equal(c.autoBattle.target,'nearest');assert.equal(c.autoBattle.wholeMap,priorWholeMap);
});

test('Tower effects from earlier rooms never leak into projected saves or the field on exit',async()=>{
  const {towerSaveProjection}=await import('../src/challenger-tower/live-session.js');
  const s=game(),session=beginLiveTower(s,{party:['c1']});
  const keep={mapId:'meadow',text:'field'},old={mapId:'challenger-garden',text:'old tower'},current={mapId:session.fight.mapId,text:'tower'};
  s.effects.push(keep,old,current);
  assert.deepEqual(towerSaveProjection(s).effects.filter(e=>[keep,old,current].includes(e)),[keep]);
  assert.ok(s.effects.includes(old));
  endLiveTower(session);
  assert.ok(s.effects.includes(keep));assert.ok(!s.effects.includes(old));assert.ok(!s.effects.includes(current));
});

test('changing chambers removes the previous room and its effects without touching field effects',()=>{
  const s=game(),session=beginLiveTower(s,{party:['c1']});
  const original=session.fight.mapId;
  const old={mapId:original,text:'old room'},field={mapId:'meadow',text:'field'};
  s.effects.push(old,field);
  for(let i=0;i<4&&session.fight.mapId===original;i++){
    session.fight.run={...session.fight.run,phase:'cleared'};
    advanceLiveTowerFloor(session);
  }
  assert.notEqual(session.fight.mapId,original);
  assert.equal(Object.hasOwn(s.maps,original),false);
  assert.ok(!s.effects.includes(old));assert.ok(s.effects.includes(field));
  assert.equal(s.characters[0].mapId,session.fight.mapId);
  endLiveTower(session);
});

test('visiting the Tower cannot finish the starter field-deployment goal',()=>{
  const s=game();
  const session=beginLiveTower(s,{party:['c1','c2'],week:17});
  stepTowerFight(session.fight,1);
  assert.equal(s.milestones.expeditionStep,0);
  const loaded=decodeSave(encodeSave(towerSaveProjection(s))).state;
  assert.equal(loaded.milestones.expeditionStep,0);
  assert.ok(loaded.characters.every(c=>!c.mapId));
  endLiveTower(session);
  assert.equal(command(s,{type:'deploy',ids:['c1','c2'],mapId:'meadow'}),null);
  tick(s);
  assert.equal(s.milestones.expeditionStep,1);
});

test('floor-entry recovery stays in Tower; a save and actual exit agree',()=>{
  const s=game();
  assert.equal(command(s,{type:'deploy',ids:['c1','c2'],mapId:'meadow'}),null);
  const [a,b]=s.characters;
  Object.assign(a,{hp:5,sp:1});
  Object.assign(b,{hp:7,sp:2});
  s.milestones.towerWeekly={week:17,best:5};
  const session=beginLiveTower(s,{party:['c1','c2'],week:17});
  a.hp=0;a.status='down';
  for(let i=0;i<5;i++){
    session.fight.run={...session.fight.run,phase:'cleared'};
    advanceLiveTowerFloor(session);
  }
  assert.equal(session.fight.run.floor,6);
  assert.ok(a.hp>5&&a.sp>1,'floor 6 still restores Tower combat vitals');
  b.hp=3;b.sp=0;b.potions=0;
  const loaded=decodeSave(encodeSave(towerSaveProjection(s))).state;
  assert.deepEqual(loaded.characters.map(c=>[c.mapId,c.hp,Math.round(c.sp)]),[['meadow',5,1],['meadow',3,0]]);
  assert.equal(loaded.characters[1].potions,0);
  endLiveTower(session);
  assert.deepEqual(s.characters.map(c=>[c.mapId,c.hp,Math.round(c.sp)]),loaded.characters.map(c=>[c.mapId,c.hp,Math.round(c.sp)]));
});

test('active Tower cloud comparison uses the durable field projection without overlooking new progress',()=>{
  const s=game();
  assert.equal(command(s,{type:'deploy',ids:['c1'],mapId:'meadow'}),null);
  const session=beginLiveTower(s,{party:['c1'],week:17});
  const display=decodeSave(encodeSave(towerSaveProjection(s))).state;
  assert.notEqual(savedProgressKey(s),savedProgressKey(display));
  assert.equal(savedProgressKey(towerSaveProjection(s)),savedProgressKey(display));
  s.inventory.zeny++;
  assert.notEqual(savedProgressKey(towerSaveProjection(s)),savedProgressKey(display));
  assert.equal(hasLiveTower(s),true);
  endLiveTower(session);
});

test('a new weekly encounter rotation keeps Regular checkpoints without unlocking Infinite',()=>{
  const s=game();
  s.milestones.towerWeekly={week:17,best:25};
  const restored=decodeSave(encodeSave(s)).state;
  assert.throws(()=>beginLiveTower(restored,{party:['c1'],mode:'endless',floor:26,week:18}),/Locked tower checkpoint/);
  const session=beginLiveTower(restored,{party:['c1'],floor:26,week:18});
  assert.equal(session.fight.run.week,18);
  assert.equal(session.fight.run.floor,26);
  assert.equal(session.fight.run.best,25);
  endLiveTower(session);
  assert.deepEqual(restored.milestones.towerWeekly,{week:17,best:25});
});


test('stair presentation follows both chamber stairs without changing battle positions',async()=>{
  const {towerStairWalk,towerStairPose}=await import('../src/challenger-tower/stair-walk.js');
  const {towerLayout,toPlan}=await import('../src/challenger-tower/layout.js');
  const c={id:'hero',hp:10,...towerLayout('forge').anchors.party[0]}, dead={...c,id:'dead',hp:0};
  const entry=towerStairWalk([c,dead],'forge','entry');
  const at=t=>{entry.time=t;return towerStairPose(entry,c);};
  const foot=at(0),walk=at(.6);
  assert.ok(toPlan(foot)[1]>toPlan(walk)[1]);
  assert.ok(foot.height<0&&walk.height<=0);
  assert.equal(walk.stance,'walk');
  assert.equal(towerStairPose(entry,dead),null);
  assert.equal(at(entry.duration),null);
  const ascent=towerStairWalk([c],'forge','ascent');
  ascent.time=ascent.duration;
  const gate=towerStairPose(ascent,c);
  assert.ok(toPlan(gate)[1]<-ascent.lip&&gate.height>0);
  assert.deepEqual({x:c.x,y:c.y},towerLayout('forge').anchors.party[0]);
});
