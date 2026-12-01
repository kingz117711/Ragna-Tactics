import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,tick,advance,settleOffline,stats,createFieldMvpFixture,MVP_MANUAL_REVIVE_COOLDOWN} from '../src/sim.js';
import {MONSTERS,monsterMaxHp} from '../src/data.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

// The test fixture injects a registry encounter explicitly; createGame never
// spawns field MVPs. This is not the future MVP balance or a production spawn.
// An encounter is placed on the map it owns in the registry, which is not
// necessarily the map the retired lookalike miniboss used to sit on.
function fixture(encounterId = 'eddga') {
  const enc = FIELD_MVP_ENCOUNTERS[encounterId];
  const s=createGame(712711),map=s.maps[enc.mapId];
  for(const c of s.characters) {
    c.level=30;c.job='swordsman';c.jobLevel=20;c.skills={bash:1,magnum_break:1};c.activeSkill='magnum_break';c.activeSkills=['magnum_break'];
    c.hp=stats(c).hp;c.sp=stats(c).sp;c.tactics.autoSkill=false;c.tactics.retreatAt=0;c.potions=0;
    assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:map.id}),null);
  }
  const injected=createFieldMvpFixture(s,encounterId,{at:s.characters[0]});
  const m=map.monsters.find(e=>e.id===injected.id);
  const normal=map.monsters.find(e=>!e.isFieldMvp&&!e.isMiniBoss&&!e.isElite);
  m.timer=99;
  const pos={x:s.characters[0].x,y:s.characters[0].y};
  for(const mob of [m,normal]) Object.assign(mob,{x:pos.x,y:pos.y,home:{...pos},spawnHome:{...pos},timer:99,targetId:null,statuses:{}});
  normal.hp=monsterMaxHp(normal);
  map.monsters=[normal,m];
  for(const c of s.characters)Object.assign(c,{x:pos.x,y:pos.y,home:{...pos},order:'hold',targetId:null,attackTimer:100});
  return {s,map,m,normal,a:s.characters[0],b:s.characters[1]};
}

test('production game does not activate incomplete field MVP prototypes',()=>{
  const s=createGame();
  assert.equal(Object.values(s.maps).flatMap(map=>map.monsters).filter(m=>m.isFieldMvp).length,0);
  // Every registered map, including the newly placed ones, stays clean.
  for(const enc of Object.values(FIELD_MVP_ENCOUNTERS))
    assert.equal(s.maps[enc.mapId].monsters.some(m=>m.isFieldMvp),false,enc.id);
});

test('ordinary farming, AoE, tank threat and taunts do not engage a nearby roaming MVP',()=>{
  const {s,m,normal,a}=fixture(), hp=m.hp;
  a.targetId=normal.id;
  assert.equal(command(s,{type:'skill',ids:['c1']}),null);
  assert.equal(m.hp,hp); assert.deepEqual(m.statuses,{}); assert.equal(m.targetId,null);
  a.activeSkill='provoke';a.skills.provoke=1;a.activeSkills=['provoke'];a.cooldown=0;a.sp=stats(a).sp;
  assert.equal(command(s,{type:'skill',ids:['c1']}),null);
  assert.equal(m.targetId,null);assert.equal(m.threatLock,undefined);
  a.targetId=null;a.order='farm';a.tactics.autoSkill=false;
  // Remove ordinary enemy so automatic acquisition has no legitimate target.
  normal.hp=0;normal.rewarded=true;normal.respawn=99;
  advance(s,5,{effects:false});
  assert.equal(m.hp,hp);assert.deepEqual(m.mvpParticipants,[]);assert.equal(m.targetId,null);
  assert.notEqual(a.targetId,m.id);
});

test('explicit focus joins only selected characters and the boss never targets bystanders',()=>{
  const {s,m,a,b}=fixture();
  assert.equal(command(s,{type:'focus',ids:['c1'],targetId:m.id}),null);
  assert.deepEqual(m.mvpParticipants,['c1']);assert.equal(a.order,'focus');
  // The nearer bystander still cannot draw aggro or AoE damage.
  const hp=m.hp;const normal=s.maps[m.mapId].monsters[0];b.targetId=normal.id;
  assert.equal(command(s,{type:'skill',ids:['c2']}),null);
  assert.equal(m.hp,hp);assert.equal(m.targetId,null);
  a.attackTimer=99;m.timer=99;tick(s);
  assert.equal(m.targetId,'c1'); assert.notEqual(m.targetId,'c2');
  assert.equal(command(s,{type:'focus',ids:['c2'],targetId:m.id}),null);
  assert.deepEqual(m.mvpParticipants,['c1','c2']);
  a.attackTimer=0;
  for(let i=0;i<30 && m.hp===hp;i++)tick(s);
  assert.ok(m.hp<hp,'participant can actually damage the MVP');
});

test('offline direct ticks and settlement reset fights before characters act and keep field farming',()=>{
  for(const mode of ['direct','settle','zero']) {
    const {s,m,normal,a}=fixture();
    assert.equal(command(s,{type:'focus',ids:['c1'],targetId:m.id}),null);
    m.hp=1;m.targetId='c1';m.statuses={burning:{remaining:2,potency:50,sourceId:'c1'}};m.contributors={c1:30};
    a.attackTimer=0;a.manualReviveReadyAt=60;
    const oldCount=s.milestones.enemiesDefeated||0,oldInventory=structuredClone(s.inventory);
    if(mode==='direct')tick(s,.1,{offline:true});
    else if(mode==='zero')settleOffline(s,0);
    else { normal.hp=1; settleOffline(s,5); }
    assert.equal(m.hp,monsterMaxHp(m));assert.deepEqual(m.mvpParticipants,[]);assert.equal(m.targetId,null);
    assert.deepEqual(m.statuses,{});assert.equal(m.contributors,undefined);
    assert.notEqual(a.targetId,m.id);assert.notEqual(a.order,'focus');
    assert.equal(a.mapId,m.mapId);assert.equal(a.manualReviveReadyAt,60);
    if(mode==='zero') {assert.equal(s.milestones.enemiesDefeated||0,oldCount);assert.deepEqual(s.inventory,oldInventory);}
    if(mode==='settle') assert.ok((s.milestones.enemiesDefeated||0)>oldCount,'normal farming continues');
  }
});

test('downed participants retain the encounter and manual cooldown, departure resets it',()=>{
  const {s,m,a}=fixture();
  assert.equal(command(s,{type:'focus',ids:['c1'],targetId:m.id}),null);m.hp/=2;
  a.hp=0;a.status='down';tick(s);assert.deepEqual(m.mvpParticipants,['c1']);
  assert.equal(command(s,{type:'revive',ids:['c1']}),null);
  assert.equal(a.manualReviveReadyAt,s.time+MVP_MANUAL_REVIVE_COOLDOWN);
  a.hp=0;a.status='down';assert.match(command(s,{type:'revive',ids:['c1']}),/cooldown/);
  // A downed member on the map is not considered a retreat/wipe reset.
  tick(s);assert.ok(m.hp<monsterMaxHp(m));
  a.mapId=null;tick(s);assert.equal(m.hp,monsterMaxHp(m));assert.deepEqual(m.mvpParticipants,[]);
  assert.ok(a.manualReviveReadyAt>s.time,'reset does not clear revive deadline');
});

test('participant state round-trips and malformed boss markers are rejected',()=>{
  const {s,m}=fixture();assert.equal(command(s,{type:'focus',ids:['c1'],targetId:m.id}),null);
  m.hp=monsterMaxHp(m)*.4;m.targetId='c1';
  const back=decodeSave(encodeSave(s)).state, restored=back.maps[m.mapId].monsters.find(e=>e.id===m.id);
  assert.deepEqual(restored.mvpParticipants,['c1']);assert.equal(restored.hp,m.hp);assert.equal(restored.targetId,'c1');
  for(const mutate of [
    e=>e.kind='poring', e=>e.mvpParticipants=['c9'], e=>e.mvpParticipants=['c1','c1'],
    e=>e.targetId='c2', e=>e.isMiniBoss=true, e=>e.isFieldMvp=false,
  ]) {
    const copy=structuredClone(back);mutate(copy.maps[m.mapId].monsters.find(e=>e.id===m.id));
    assert.throws(()=>decodeSave(encodeSave(copy)),/invalid/);
  }
});

test('prototype boss defeats fail closed and do not pay ordinary farming rewards',()=>{
  const {s,m,normal,a}=fixture();normal.hp=0;normal.respawn=99;normal.rewarded=true;
  const before=structuredClone(s.inventory), count=s.milestones.enemiesDefeated||0;
  assert.equal(command(s,{type:'focus',ids:['c1'],targetId:m.id}),null);m.hp=1;a.attackTimer=0;
  for(let i=0;i<30&&!m.rewarded;i++)tick(s);
  assert.equal(m.rewarded,true);assert.equal(m.hp,0);assert.deepEqual(s.inventory,before);
  assert.equal(s.milestones.enemiesDefeated||0,count);
  const timer=m.respawn;advance(s,10,{offline:true,effects:false});assert.equal(m.respawn,timer);
});

test('an unengaged MVP roams without acquiring a nearby farmer',()=>{
  const {s,m,normal,a,b}=fixture();
  normal.hp=0;normal.respawn=99;normal.rewarded=true;
  a.autoBattle.enabled=false;b.autoBattle.enabled=false;
  a.attackTimer=b.attackTimer=99;
  const origin={x:m.x,y:m.y};
  advance(s,18,{effects:false});
  assert.ok(Math.hypot(m.x-origin.x,m.y-origin.y)>0.25,'boss changes position over time');
  assert.equal(m.targetId,null);assert.deepEqual(m.mvpParticipants,[]);
  assert.equal(a.hp,stats(a).hp);assert.equal(b.hp,stats(b).hp);
});

test('focusing an MVP expands to the selected party but ordinary auto assists never opt in',()=>{
  const {s,m,a,b}=fixture();
  assert.equal(command(s,{type:'party',ids:['c1','c2']}),null);
  assert.equal(command(s,{type:'focus',ids:['c1'],individual:true,targetId:m.id}),null);
  assert.deepEqual(m.mvpParticipants,['c1']);
  b.order='farm';b.targetId=null;a.attackTimer=99;b.attackTimer=99;
  advance(s,1,{effects:false});assert.deepEqual(m.mvpParticipants,['c1']);assert.notEqual(b.targetId,m.id);
  assert.equal(command(s,{type:'focus',ids:['c1'],targetId:m.id}),null);
  assert.deepEqual(m.mvpParticipants,['c1','c2']);
});

test('hidden-tab catch-up suspends field MVP combat while preserving normal combat',async()=>{
  const {s,m,normal,a}=fixture();
  assert.equal(command(s,{type:'focus',ids:['c1'],targetId:m.id}),null);
  m.hp=1;a.attackTimer=0;normal.hp=1;
  const previous=globalThis.self;let response;
  try {
    globalThis.self={postMessage:data=>{response=data;}};
    await import('../src/offline-worker.js');
    globalThis.self.onmessage({data:{state:s,elapsed:5,mode:'active-tab'}});
  } finally { globalThis.self=previous; }
  assert.ok(response && !response.error,response?.error);
  assert.equal(m.hp,monsterMaxHp(m));assert.deepEqual(m.mvpParticipants,[]);
  assert.equal(a.mapId,m.mapId);assert.notEqual(a.targetId,m.id);
  assert.ok(s.milestones.enemiesDefeated>0,'ordinary farming continues in hidden-tab catch-up');
});

test('field MVP instance gets a distinct label and native challenge level',async()=>{
  const {monsterLabel,monsterLevel}=await import('../src/data.js');
  const {m}=fixture();
  assert.match(monsterLabel(m),/^\[MVP\] /);
  assert.equal(monsterLevel(m),MONSTERS[m.kind].level);
});
