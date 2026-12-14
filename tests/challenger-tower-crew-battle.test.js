import test from 'node:test';
import assert from 'node:assert/strict';
import {applyTowerWarning,character,command,createGame,partyMembers,stats,tick} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {beginLiveTower,endLiveTower,towerSaveProjection} from '../src/challenger-tower/live-session.js';
import {stepTowerFight,readyTowerFight,startTowerReviewFight} from '../src/challenger-tower/fight.js';
import {bossWarningPaths,createBossWarning,newBossPatternState,stepBossPattern} from '../src/challenger-tower/boss-patterns.js';

function preparedCrew({automatic=false}={}){
  const s=createGame(71),[c,a]=s.characters;
  Object.assign(c,{job:'priest',level:50,skills:{resurrection:1},manualHotbar:['resurrection',null,null,null,null,null,null,null],autoBuffEnabled:false});
  Object.assign(c.tactics,{healAt:0,potionAt:0,spPotionAt:0,retreatAt:0,autoSkill:automatic});
  c.sp=stats(c).sp;c.hp=stats(c).hp;
  return {s,c,a};
}

test('manual Tower Resurrection targets the selected crew independently of real party links; save and exit preserve world affiliations',()=>{
  const {s,c,a}=preparedCrew();
  const outsider=character('c3','Outside');
  s.characters.push(outsider);s.milestones.legacyRosterLimit=3;
  assert.equal(command(s,{type:'party',ids:[c.id,outsider.id]}),null);
  const original=structuredClone(s.parties),partyIds=s.characters.map(x=>x.partyId);
  const session=beginLiveTower(s,{party:[c.id,a.id]});
  assert.deepEqual(partyMembers(s,c).map(x=>x.id),[c.id,a.id]);
  assert.deepEqual(partyMembers(s,outsider).map(x=>x.id),[c.id,outsider.id]);
  a.hp=0;a.status='down';a.x=c.x+.25;a.y=c.y;
  const issue=ally=>command(s,{type:'manual-skill',skillId:'resurrection',ids:[c.id],mapId:c.mapId,allyId:ally.id});
  assert.equal(issue(outsider),'Choose a fallen party member.');
  const sp=c.sp;assert.equal(issue(a),null);
  assert.ok(a.hp>0&&c.sp<sp);
  const decoded=decodeSave(encodeSave(towerSaveProjection(s),1000),1000).state;
  assert.deepEqual(decoded.parties,original);
  assert.deepEqual(decoded.characters.map(x=>x.partyId),partyIds);
  endLiveTower(session);
  assert.deepEqual(s.parties,original);
  assert.deepEqual(partyMembers(s,c).map(x=>x.id),[c.id,outsider.id]);
});

test('automatic Resurrection works for the checked Tower crew during combat, without the ordinary field auto-revive',()=>{
  const {s,c,a}=preparedCrew({automatic:true});
  const session=beginLiveTower(s,{party:[c.id,a.id]});
  readyTowerFight(session.fight);stepTowerFight(session.fight,46);
  assert.equal(session.fight.run.phase,'combat');
  c.cooldown=0;c.attackFlash=0;
  a.hp=0;a.status='down';a.x=c.x+.25;a.y=c.y;
  const sp=c.sp;stepTowerFight(session.fight,1);
  assert.ok(a.hp>0&&c.sp<sp);
  assert.equal(a.autoReviveAt,undefined);
  endLiveTower(session);
});

test('health-based safety retreat remains for regular fields, never silently removes a living Tower hero before Ready or during battle',()=>{
  const fixture=()=>{const s=createGame(71);const c=s.characters[0];c.hp=1;
    Object.assign(c.tactics,{healAt:0,potionAt:0,spPotionAt:0,retreatAt:.95,autoSkill:false});
    c.autoBattle.enabled=false;c.potions=0;return{s,c};};
  const {s,c}=fixture();
  const session=beginLiveTower(s,{party:[c.id]});
  stepTowerFight(session.fight,45);
  assert.equal(c.mapId,session.fight.mapId);assert.notEqual(c.order,'retreat');assert.equal(session.fight.run.phase,'ready');
  readyTowerFight(session.fight);stepTowerFight(session.fight,46);assert.equal(session.fight.run.phase,'combat');
  for(const m of s.maps[session.fight.mapId].monsters)m.timer=999;
  stepTowerFight(session.fight,40);
  assert.equal(c.mapId,session.fight.mapId);assert.notEqual(c.order,'retreat');assert.equal(session.fight.run.phase,'combat');
  endLiveTower(session);
  const field=fixture();
  assert.equal(command(field.s,{type:'deploy',ids:[field.c.id],mapId:'meadow'}),null);
  for(let i=0;i<45;i++)tick(field.s);
  assert.equal(field.c.mapId,null);assert.equal(field.c.tactics.retreatAt,.95);
});

test('Ifrit stack follows the same living mark at render and impact; regrouping splits real warning damage',()=>{
  const s=createGame(71);
  for(const c of s.characters){c.job='knight';c.level=45;c.hp=stats(c).hp;c.sp=stats(c).sp;c.autoBattle.enabled=false;}
  const f=startTowerReviewFight(s,{party:['c1','c2'],floor:10,week:5});
  readyTowerFight(f);stepTowerFight(f,46);assert.equal(f.run.phase,'combat');
  const boss=f.s.maps[f.mapId].monsters[0];
  assert.equal(boss.kind,'ifrit');
  const [mark,ally]=f.s.characters;
  Object.assign(mark,{x:0,y:0});Object.assign(ally,{x:1,y:0});
  const starting={...newBossPatternState(),warning:createBossWarning(boss,[mark,ally],newBossPatternState())};
  assert.equal(starting.warning.type,'stack');
  mark.x=6;
  const moving=stepBossPattern(starting,boss,[mark,ally],.1);
  assert.deepEqual(moving.warning.center,{x:6,y:0});
  assert.deepEqual(bossWarningPaths(moving.warning)[0][0],{x:10,y:0});
  const lone=stepBossPattern(moving,boss,[mark,ally],3).resolved;
  assert.deepEqual(lone.victims,[mark.id]);
  const before=[mark.hp,ally.hp];
  applyTowerWarning(f.s,boss,lone.victims,true);
  const soloDamage=before[0]-mark.hp;
  assert.ok(soloDamage>0);assert.equal(ally.hp,before[1]);
  mark.hp=before[0];ally.x=7;
  const stacked=stepBossPattern(moving,boss,[mark,ally],3).resolved;
  assert.deepEqual(stacked.victims,[mark.id,ally.id]);
  applyTowerWarning(f.s,boss,stacked.victims,true);
  assert.ok(Math.abs((before[0]-mark.hp)*2-soloDamage)<1.1);
  assert.ok(ally.hp<before[1]);
  const noMark=stepBossPattern(moving,boss,[ally],3);
  assert.equal(noMark.warning,null);assert.equal(noMark.resolved,undefined);
});
