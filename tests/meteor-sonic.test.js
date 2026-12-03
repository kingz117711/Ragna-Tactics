import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,stats,advance} from '../src/sim.js';
import {encodeSave,decodeSave,validateState} from '../src/persistence.js';
import {onFloor,clearFloorLine} from '../src/dungeon-navigation.js';
import {METEOR_COUNT,METEOR_FALL,METEOR_GAP,METEOR_RADIUS,SONIC_HIT_GAP,SONIC_VISUAL_SLASHES,meteorDamageShare} from '../src/meteor-storm.js';

function prep(job,skill,rank=10){
  const s=createGame(41),c=s.characters[0],mapId='meadow';
  Object.assign(c,{job,level:70,jobLevel:45,skills:{[skill]:rank},activeSkills:[skill],activeSkill:skill,
    tactics:{...c.tactics,autoSkill:false},attackTimer:20});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
  const map=s.maps[mapId], [a,b]=map.monsters.filter(m=>!m.isMiniBoss&&!m.isFieldMvp&&!m.areaMob);
  const x=-80,y=-36;
  const place=(m,x,y)=>{
    assert.ok(onFloor(mapId,{x,y}),'fixture point should be on the map floor');
    Object.assign(m,{x,y,home:{x,y},spawnHome:{x,y},hp:10000,timer:90,statuses:{stun:{remaining:20,potency:0,sourceId:c.id}}});
  };
  Object.assign(c,{x:x-1,y,home:{x:x-1,y}});
  place(a,x,y);place(b,x,y+7);
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:a.id}),null);
  return {s,c,map,a,b,place};
}

test('each Meteor Storm cast schedules five native falls, with only landing-local HP damage',()=>{
  const {s,c,map,a,b}=prep('wizard','meteor_storm');
  const sp=c.sp;
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  assert.equal(sp-c.sp,30);
  const queue=structuredClone(s.meteorStrikes);
  assert.equal(queue.length,METEOR_COUNT);
  assert.equal(new Set(queue.map(p=>p.x+','+p.y)).size,METEOR_COUNT);
  assert.ok(queue.every((e,i)=>Math.abs(e.at-METEOR_FALL-i*METEOR_GAP)<1e-8));
  assert.ok(queue.every(e=>!clearFloorLine(map.id,e,b)||Math.hypot(e.x-b.x,e.y-b.y)>METEOR_RADIUS));
  assert.equal(a.hp,10000);assert.equal(b.hp,10000);
  assert.ok(!s.effects.some(e=>e.nativeFx?.id==='meteor_storm'),'no duplicate old single meteor');
  assert.equal(s.effects.filter(e=>e.sound==='meteor_storm').length,1);
  advance(s,.7,{effects:true});
  assert.equal(a.hp,10000);
  advance(s,.12,{effects:true});
  assert.ok(a.hp<10000,'only a landed missile applies damage');
  assert.equal(b.hp,10000);
  assert.equal(s.effects.filter(e=>e.kind==='meteor-impact').length,1);
  assert.deepEqual(s.effects.filter(e=>e.kind==='meteor-impact').map(({x,y})=>[x,y]),[[queue[0].x,queue[0].y]]);
  const hp=a.hp;
  advance(s,1,{effects:true});
  assert.ok(a.hp<hp);
  assert.equal(b.hp,10000);
  assert.equal(s.meteorStrikes,undefined);
  assert.equal(s.effects.filter(e=>e.kind==='meteor-impact').length,METEOR_COUNT);
  const budget=1003;
  assert.equal(queue.reduce((sum,_,i)=>sum+meteorDamageShare(budget,i),0),budget);
});

test('queued Meteor Storm survives save, reload and offline ticking without replaying impacts',()=>{
  const {s,c,a,b}=prep('wizard','meteor_storm',6);
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  const hydrated=decodeSave(encodeSave(s)).state;
  assert.deepEqual(hydrated.meteorStrikes,s.meteorStrikes);
  const persistedIds=[a.id,b.id];
  advance(s,2,{effects:false});
  advance(hydrated,2,{effects:false,offline:true});
  for(const id of persistedIds) assert.equal(hydrated.maps.meadow.monsters.find(m=>m.id===id).hp,s.maps.meadow.monsters.find(m=>m.id===id).hp);
  assert.equal(hydrated.meteorStrikes,undefined);
  const malformed=prep('wizard','meteor_storm');
  assert.equal(command(malformed.s,{type:'skill',ids:[malformed.c.id]}),null);
  malformed.s.meteorStrikes[0].at+=17;
  assert.throws(()=>validateState(malformed.s),/invalid/);
});

test('Sonic Blow popups match real landed hits and a cumulative total never damages twice',()=>{
  const {s,c,a}=prep('assassin','sonic_blow');
  const hp=a.hp, sp=c.sp;
  s.seed=1;
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  const hits=s.effects.filter(e=>e.kind==='skill-slice');
  assert.equal(hits.length,SONIC_VISUAL_SLASHES);
  assert.ok(hits.every((e,i)=>Math.abs((e.delay??0)-i*SONIC_HIT_GAP)<1e-8));
  const summary=s.effects.filter(e=>e.kind==='skill-total');
  assert.equal(summary.length,1);
  const actual=hp-a.hp;
  assert.equal(actual,hits.reduce((sum,e)=>sum+Number(e.text),0));
  assert.equal(summary[0].text,String(actual));
  const combo=s.effects.filter(e=>['skill-combo','skill-total'].includes(e.kind));
  let running=0;
  assert.equal(combo.length,hits.length);
  for(const [i,hit] of hits.entries()){
    running+=Number(hit.text);
    assert.equal(combo[i].text,String(running));
    assert.equal(combo[i].delay??0,hit.delay??0);
  }
  assert.ok(c.sp<sp);
  assert.ok(!s.effects.some(e=>e.kind==='skill-critical'),'display must not introduce skill critical rolls');
  advance(s,2,{effects:true});
  assert.equal(a.hp,hp-actual,'the display-only total causes no second damage');
});

test('Sonic Blow total does not count overkill or extra strikes after death',()=>{
  const {s,c,a}=prep('assassin','sonic_blow');
  a.hp=10;
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  const slashes=s.effects.filter(e=>e.kind==='skill-slice');
  assert.equal(slashes.length,4,'only the visually subdivided first roll landed');
  assert.equal(slashes.reduce((sum,e)=>sum+Number(e.text),0),10);
  assert.equal(s.effects.find(e=>e.kind==='skill-total').text,'10');
});

test('a mob walking into the last impact gets only that meteor damage',()=>{
  const {s,c,map,a,b,place}=prep('wizard','meteor_storm');
  map.monsters=[a,b];
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  advance(s,1.70,{effects:true});
  assert.equal(b.hp,10000);
  assert.equal(s.meteorStrikes.length,1);
  const last=s.meteorStrikes[0];
  place(b,last.x,last.y);
  s.seed=1;
  advance(s,.10,{effects:true});
  assert.ok(b.hp<10000&&10000-b.hp<last.power,'a late entrant receives only the last impact');
  assert.equal(s.meteorStrikes,undefined);
});


test('Sonic Blow shows eight slash marks even at rank one, suppressing zero shares',()=>{
  for(const hp of [10000,2]){
    const {s,c,a}=prep('assassin','sonic_blow',1);
    a.hp=hp;
    assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
    const slashes=s.effects.filter(e=>e.kind==='skill-slice');
    assert.equal(slashes.length,hp===2?2:SONIC_VISUAL_SLASHES);
    assert.ok(slashes.every(e=>Number(e.text)>0));
    assert.equal(slashes.reduce((sum,e)=>sum+Number(e.text),0),hp-a.hp);
    assert.equal(s.effects.find(e=>e.kind==='skill-total').text,String(hp-a.hp));
  }
});
