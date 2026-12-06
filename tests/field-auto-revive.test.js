import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame, command, tick, stats, settleOffline, fieldReviveStatus, FIELD_AUTO_REVIVE_DELAY, MANUAL_REVIVE_HP_FRACTION} from '../src/sim.js';
import {EQUIPMENT_COUNT_LIMIT,bagPickupLimitReason} from '../src/bag-budget.js';
import {encodeSave, decodeSave} from '../src/persistence.js';

function setup() {
  const s=createGame(19), [c,ally]=s.characters;
  assert.equal(command(s,{type:'deploy',ids:[c.id,ally.id],mapId:'meadow'}),null);
  s.maps.meadow.monsters=[];
  for(const unit of [c,ally]){unit.hp=0;unit.status='down';}
  tick(s);
  return {s,c,ally};
}

test('the same free field revival restores exactly at ten minutes and clears the timer', () => {
  const {s,c,ally}=setup(),pos=[c.x,c.y],inventory=structuredClone(s.inventory),hp=Math.ceil(stats(c).hp*MANUAL_REVIVE_HP_FRACTION);
  for(const unit of [c,ally]) Object.assign(unit,{x:12,y:13,home:{x:12,y:13},farmCenter:{x:12,y:13},farmRadius:6});
  assert.equal(FIELD_AUTO_REVIVE_DELAY,600);
  assert.deepEqual(fieldReviveStatus(s,c),{manualSeconds:0,autoSeconds:600});
  assert.equal(command(s,{type:'revive',ids:[ally.id]}),null);
  assert.equal(ally.hp,hp);
  assert.deepEqual([ally.x,ally.y],pos);
  assert.equal(ally.farmCenter,undefined);
  assert.equal(c.hp,0);
  assert.equal(ally.autoReviveAt,undefined);
  const due=c.autoReviveAt;
  s.time=due-.2;tick(s,.1);
  assert.equal(c.hp,0);
  assert.equal(fieldReviveStatus(s,c).autoSeconds,1);
  tick(s,.1);
  assert.equal(c.hp,hp);
  assert.deepEqual([c.x,c.y],pos);
  assert.equal(c.farmCenter,undefined);
  assert.equal(c.autoReviveAt,undefined);
  assert.deepEqual(s.inventory,inventory);
  assert.equal(s.effects.filter(e=>e.text==='Auto-revived!').length,1);
  assert.match(command(s,{type:'revive',ids:[c.id]}),/defeated/);
  c.hp=0;tick(s);
  assert.equal(fieldReviveStatus(s,c).autoSeconds,600);
});

test('Resurrection clears the deadline immediately, including the same-tick path', () => {
  const {s,c,ally}=setup();
  assert.equal(command(s,{type:'revive',ids:[ally.id]}),null);
  const corpse={x:c.x+3,y:c.y}; Object.assign(c,corpse);
  Object.assign(ally,{job:'priest',jobLevel:10,skills:{heal:1,resurrection:1},activeSkill:'resurrection',activeSkills:['resurrection'],
    x:c.x,y:c.y,sp:200});
  const due=c.autoReviveAt;
  assert.equal(command(s,{type:'party',ids:[ally.id,c.id]}),null);
  assert.equal(command(s,{type:'skill',ids:[ally.id]}),null);
  assert.equal(c.autoReviveAt,undefined);
  assert.deepEqual({x:c.x,y:c.y},corpse);
  c.hp=0;s.time=due;tick(s);
  assert.equal(c.hp,0);
  assert.ok(c.autoReviveAt>=due+600);
});

test('a valid timer survives save and ordinary offline settlement; old saves start a fresh timer', () => {
  const {s,c}=setup();
  const saved=decodeSave(encodeSave(s)).state, oldDue=c.autoReviveAt;
  assert.equal(saved.characters[0].autoReviveAt,oldDue);
  saved.time=oldDue-1;
  settleOffline(saved,2);
  assert.ok(saved.characters[0].hp>0);
  delete c.autoReviveAt;
  const old=decodeSave(encodeSave(s)).state;
  tick(old);
  assert.equal(fieldReviveStatus(old,old.characters[0]).autoSeconds,600);
  c.autoReviveAt='broken';
  assert.equal(decodeSave(encodeSave(s)).state.characters[0].autoReviveAt,undefined);
});

test('an MVP cooldown is respected by both revival routes', () => {
  const {s,c}=setup();
  const boss={...s.maps.forest.monsters[0],mapId:'meadow',id:'m98765',hp:1,isFieldMvp:true,mvpParticipants:[c.id]};
  s.maps.meadow.monsters=[boss];
  s.time=c.autoReviveAt-0.1;c.manualReviveReadyAt=s.time+3;
  assert.match(command(s,{type:'revive',ids:[c.id]}),/cooldown/);
  tick(s,.1);
  assert.equal(c.hp,0);
  assert.equal(fieldReviveStatus(s,c).manualSeconds,3);
  boss.mvpParticipants=[];
  tick(s,.1);
  assert.equal(c.hp,Math.ceil(stats(c).hp*MANUAL_REVIVE_HP_FRACTION));
});

test('full gear bag does not stop the offline revive clock', () => {
  const {s,c}=setup(),savedMonster=createGame(2).maps.meadow.monsters[0];
  s.maps.meadow.monsters=[savedMonster];
  s.inventory.gearItems=Array.from({length:EQUIPMENT_COUNT_LIMIT},(_,i)=>({uid:`full-${i}`,itemId:'knife',refine:0,affixes:[]}));
  s.inventory.gear={knife:EQUIPMENT_COUNT_LIMIT};
  const gear=structuredClone(s.inventory.gearItems);
  assert.equal(bagPickupLimitReason(s),'count');
  const due=c.autoReviveAt;
  s.time=due-1;
  const report=settleOffline(s,1.2);
  assert.equal(report.seconds,1.2);assert.equal(report.bagPickupLimit,'count');
  assert.ok(c.hp>0);
  assert.deepEqual(s.inventory.gearItems,gear);
});
