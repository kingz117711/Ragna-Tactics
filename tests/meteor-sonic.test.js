import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,stats,advance} from '../src/sim.js';
import {encodeSave,decodeSave,validateState} from '../src/persistence.js';
import {onFloor,clearFloorLine} from '../src/dungeon-navigation.js';
import {MONSTERS} from '../src/data.js';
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
  assert.ok(!s.effects.some(e=>e.kind==='skill-critical'),'Sonic Blow presents its hits through slices and the running total');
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

test('one Sonic Blow crit changes real HP once and tints its eight slices and total',()=>{
  const cast=seed=>{
    const {s,c,a}=prep('assassin','sonic_blow',1);
    c.attributes={...c.attributes,luk:100};
    assert.ok(stats(c).crit>0);
    const before=a.hp;
    s.seed=seed;
    assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
    const loss=before-a.hp, slices=s.effects.filter(e=>e.kind==='skill-slice');
    const final=s.effects.find(e=>e.kind==='skill-total');
    assert.equal(slices.length,8);
    assert.equal(slices.reduce((n,e)=>n+Number(e.text),0),loss);
    assert.equal(Number(final.text),loss);
    const after=a.hp;
    advance(s,1.3,{effects:true});
    assert.equal(a.hp,after,'the critical total is not a second damage event');
    return {loss,slices,final,def:MONSTERS[a.kind].def};
  };
  const critical=cast(8), plain=cast(1);
  assert.ok(critical.slices.every(e=>e.skillCrit) && critical.final.skillCrit);
  assert.ok(plain.slices.every(e=>!e.skillCrit) && !plain.final.skillCrit);
  assert.ok(Math.abs((critical.loss+critical.def)-1.5*(plain.loss+plain.def))<=1.25);
});

test('a Meteor Storm critical still hits only the connected victim at its landing',()=>{
  const {s,c,map,a,b}=prep('wizard','meteor_storm');
  c.attributes={...c.attributes,luk:100};
  map.monsters=[a,b];
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  advance(s,.75,{effects:true});
  assert.equal(a.hp,10000);
  s.seed=8;
  advance(s,.09,{effects:true});
  assert.ok(a.hp<10000);
  assert.equal(b.hp,10000);
  const critical=s.effects.filter(e=>e.kind==='skill-critical');
  assert.equal(critical.length,1);
  assert.equal(Number(critical[0].text),10000-a.hp);
});

test('ordinary direct skills can roll crits outside the multi-hit special cases',()=>{
  const {s,c,a}=prep('swordsman','bash');
  c.attributes={...c.attributes,luk:100};
  s.seed=8;
  const before=a.hp;
  assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
  assert.ok(a.hp<before);
  assert.ok(s.effects.some(e=>e.kind==='skill-critical'));
});

test('a critical Sonic total uses the cyan glyph row while a normal total stays gold',async()=>{
  const before=globalThis.Image;
  class LoadedImage {complete=true;naturalWidth=80;naturalHeight=77;}
  globalThis.Image=LoadedImage;
  try {
    const {drawDamageFloat}=await import('../src/damage-floats.js?crit-tints');
    const rows=[];
    const ctx={
      save(){},restore(){},translate(){},scale(){},
      drawImage(_image,_sourceX,sourceY){rows.push(sourceY);},
    };
    for(const skillCrit of [false,true])
      drawDamageFloat(ctx,{id:1,kind:'skill-total',text:'120',skillCrit},{x:0,y:0},.1,1,.5,false);
    assert.deepEqual(rows,[44,44,44,66,66,66]);
  } finally {
    if(before===undefined)delete globalThis.Image;
    else globalThis.Image=before;
  }
});

test('Wizard ground marks use the actual caster-centered damage origin, without a second hit event',()=>{
  for(const [id,radius] of [['storm_gust',4],['lord_of_vermilion',5]]){
    const {s,c,a,b}=prep('wizard',id);
    assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
    const cue=s.effects.find(e=>e.sound===id);
    assert.deepEqual(cue.castMark,{id,x:c.x,y:c.y,radius});
    assert.deepEqual([cue.nativeFx.x,cue.nativeFx.y],[c.x,c.y]);
    assert.ok(a.hp<10000);
    assert.equal(b.hp,10000);
    assert.equal(s.effects.filter(e=>e.sound===id).length,1);
  }
});

test('the two faster Acolyte buff visuals include each eligible ally and caster',()=>{
  for(const id of ['blessing','angelus']){
    const {s,c}=prep('acolyte',id);
    const ally=s.characters[1];
    assert.equal(command(s,{type:'deploy',ids:[ally.id],mapId:c.mapId}),null);
    assert.equal(command(s,{type:'party',ids:[c.id,ally.id]}),null);
    ally.x=c.x+1;ally.y=c.y+1;
    assert.equal(command(s,{type:'skill',ids:[c.id]}),null);
    const receivers=s.effects.filter(e=>e.nativeFx?.id===id);
    assert.deepEqual(receivers.map(e=>[e.nativeFx.x,e.nativeFx.y]).sort(),[[c.x,c.y],[ally.x,ally.y]].sort());
    assert.equal(s.effects.filter(e=>e.sound===id).length,1);
  }
});
