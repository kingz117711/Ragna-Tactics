import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,STEP,SKILLS,SKILL_BUILDS,canLearnSkill,selectedBuild} from '../src/data.js';
import {command,createGame,stats,tick,advance} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {clearFloorLine,onFloor,sameFloorRoom} from '../src/dungeon-navigation.js';
import {runtimeImportedFields} from '../src/native-world-scale.js';
import {DARK_ILLUSION_CUE,darkIllusionLanding,darkIllusionRange,venomMultiplier,VENOM_STATUS} from '../src/gx-venom.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function fieldFor(id,rank=1,{mapId='meadow',gap=2,seed=0,autoSkill=false}={}){
  const s=createGame(24),[c]=s.characters;
  Object.assign(c,{job:'guillotineCross',level:100,jobLevel:40,skills:{[id]:rank},activeSkill:id,activeSkills:[id],
    buildId:'gc-venom',gear:{weapon:{uid:'gx_test_katar',itemId:'infiltrator_1267',refine:0,affixes:[]}},
    tactics:{...c.tactics,autoSkill,retreatAt:0,spPotionAt:0},autoBuffEnabled:false});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
  const field=s.maps[mapId],m=field.monsters.find(x=>!x.isElite&&!x.isMiniBoss&&!x.isFieldMvp&&!x.areaMob);
  assert.ok(m);
  c.order='hold';c.targetId=m.id;c.attackTimer=22;
  Object.assign(m,{x:c.x+gap,y:c.y,hp:5000,timer:60,targetId:null,statuses:{stun:{remaining:7,potency:0,sourceId:c.id}}});
  m.home={x:m.x,y:m.y};
  field.monsters=[m];s.seed=seed;s.effects=[];
  const cast=()=>command(s,{type:'skill',ids:[c.id]});
  const idleMaps=new Set(Object.keys(s.maps).filter(k=>k!==mapId));
  const tickHere=(sec=STEP)=>advance(s,sec,{idleMaps});
  return {c,m,s,cast,tickHere,idleMaps};
}

test('Dark Illusion closes a learned-rank gap and spends SP only when committed',()=>{
  assert.equal(darkIllusionRange(1),3);assert.equal(darkIllusionRange(5),7);
  const {s,c,m,cast}=fieldFor('dark_illusion',1,{gap:2.9});
  const start={x:c.x,y:c.y},allyBefore=JSON.stringify(s.characters[1]),sp=c.sp,range=stats(c).range;
  assert.ok(distance(c,m)>range);
  assert.equal(cast(),null);
  assert.ok(distance(c,start)>.4&&distance(c,m)<range);
  assert.ok(clearFloorLine(c.mapId,start,c)&&clearFloorLine(c.mapId,c,m));
  assert.equal(c.sp,sp-SKILLS.dark_illusion.sp);
  assert.equal(c.order,'hold');assert.equal(JSON.stringify(s.characters[1]),allyBefore);
  assert.ok(m.hp<5000);
  assert.equal(s.effects.filter(e=>e.kind==='skill-hit'||e.kind==='skill-critical').length,1);
  assert.ok(s.effects.some(e=>e.sound==='dark_illusion'&&!e.nativeFx));
});

test('out-of-range and unavailable targets cause no Dark Illusion movement, expense, or fallback damage',()=>{
  const {c,m,s,cast}=fieldFor('dark_illusion',1,{gap:3.1}),start=[c.x,c.y,c.sp];
  assert.ok(cast());assert.deepEqual([c.x,c.y,c.sp],start);
  m.x=c.x+2.75;m.isFieldMvp=true;m.mvpParticipants=[];
  assert.ok(cast());assert.deepEqual([c.x,c.y,c.sp],start);
  assert.equal(s.effects.length,0);assert.equal(m.hp,5000);
});

test('Dark Illusion never crosses a wall or room doorway',()=>{
  const id='labyrinth-outer',{c,m,cast}=fieldFor('dark_illusion',5,{mapId:id}),reach=stats(c).range;
  const tiles=[];
  for(const center of [MAPS[id].deploy,...MAPS[id].zones])for(let dx=-8;dx<=8;dx++)for(let dy=-8;dy<=8;dy++){
    const p={x:center.x+dx,y:center.y+dy};if(onFloor(id,p))tiles.push(p);
  }
  let pair;
  for(const a of tiles){
    const b=tiles.find(v=>distance(a,v)>reach&&distance(a,v)<=7&&sameFloorRoom(id,a,v)&&!clearFloorLine(id,a,v));
    if(b){pair=[a,b];break;}
  }
  assert.ok(pair);Object.assign(c,pair[0]);Object.assign(m,pair[1]);
  const sp=c.sp;assert.ok(cast());assert.deepEqual({x:c.x,y:c.y},pair[0]);assert.equal(c.sp,sp);
  const room='sunken-captain',map=runtimeImportedFields[room],door=map.portals[0];
  const toWorld=([x,y])=>({x:map.origin[0]+x*map.step,y:map.origin[1]+y*map.step});
  const a=toWorld(door.from),b=toWorld(door.to);
  assert.equal(sameFloorRoom(room,a,b),false);
  assert.equal(darkIllusionLanding(room,a,b,reach,5),null);
});

test('auto gap close respects skill slots, Auto Skill, and Hold orders',()=>{
  const yes=fieldFor('dark_illusion',5,{gap:4.8,autoSkill:true});
  const no=fieldFor('dark_illusion',5,{gap:4.8,autoSkill:false});
  const unslotted=fieldFor('dark_illusion',5,{gap:4.8,autoSkill:true});
  const holding=fieldFor('dark_illusion',5,{gap:3.5,autoSkill:true});
  unslotted.c.activeSkills=[];unslotted.c.activeSkill=null;
  for(const run of [yes,no,unslotted,holding]){
    run.c.order=run===holding?'hold':'focus';
    const at={x:run.c.x,y:run.c.y};
    run.tickHere(STEP*1.05);
    assert.equal(run.s.effects.some(e=>e.sound==='dark_illusion'),run===yes);
    assert.equal(distance(at,run.c)>2,run===yes);
  }
});

test('Venom Impression applies poison-only vulnerability without direct damage or holds and survives saving',()=>{
  const {s,c,m,cast}=fieldFor('venom_impression',5,{gap:3});
  const sp=c.sp,timer=m.timer;
  assert.equal(cast(),null);assert.equal(c.sp,sp-SKILLS.venom_impression.sp);
  assert.equal(m.hp,5000);assert.equal(m.timer,timer);
  assert.deepEqual(m.statuses[VENOM_STATUS],{remaining:16,potency:30,sourceId:c.id});
  assert.equal(venomMultiplier(m,'poison'),1.3);
  for(const e of ['fire','water','neutral','bleeding',null])assert.equal(venomMultiplier(m,e),1,e);
  const effect=s.effects.find(e=>e.sound==='venom_impression');
  assert.equal(effect.fx,null);assert.equal(effect.customFx?.id,'venom_impression');assert.equal(effect.x,m.x);assert.equal(effect.nativeFx,undefined);
  const decoded=decodeSave(encodeSave(s)).state.maps.meadow.monsters.find(e=>e.id===m.id);
  assert.deepEqual(decoded.statuses[VENOM_STATUS],m.statuses[VENOM_STATUS]);
});

test('Envenom physical hit is unchanged but poison ticks are stronger; bleeding is unchanged',()=>{
  function run(mark){
    const {s,c,m,cast,idleMaps}=fieldFor(mark?'venom_impression':'envenom',5,{gap:1});
    if(mark){assert.equal(cast(),null);c.cooldown=0;c.attackFlash=0;}
    c.skills.venom_impression=5;c.skills.envenom=5;
    c.activeSkill='envenom';c.activeSkills=['envenom'];
    s.seed=0;assert.equal(cast(),null);
    const direct=5000-m.hp,hp=m.hp;
    m.statuses.bleeding={remaining:4,potency:5,sourceId:c.id};
    tick(s,STEP,{idleMaps});
    return {direct,tick:hp-m.hp};
  }
  const normal=run(false),marked=run(true);
  assert.equal(normal.direct,marked.direct);
  assert.ok(Math.abs((marked.tick-normal.tick)-15*STEP*.30)<1e-8);
});

test('Venom Impression expires and does not replace the existing Katar Storm build',()=>{
  const {m,cast,tickHere}=fieldFor('venom_impression',1,{gap:1});
  assert.equal(cast(),null);m.statuses[VENOM_STATUS].remaining=STEP/2;
  tickHere(STEP*1.05);assert.equal(venomMultiplier(m,'poison'),1);
  assert.ok(canLearnSkill('guillotineCross','venom_impression'));
  assert.equal(canLearnSkill('assassinCross','venom_impression'),false);
  assert.deepEqual(SKILL_BUILDS.guillotineCross.find(b=>b.id==='gc-crit').skills,['rolling_cutter','cross_ripper_slasher']);
  assert.deepEqual(selectedBuild('guillotineCross','gc-venom').skillIds,['venom_impression','envenom','grimtooth','dark_illusion']);
});

test('actual gallery replays show the gap close and report the zero-damage mark',async()=>{
  const {createCombatReplay}=await import('../src/skill-review-combat.js');
  const lunge=createCombatReplay('dark_illusion');
  assert.ok(lunge.damage>0);
  assert.equal(lunge.events.find(e=>e.kind==='skill-hit'||e.kind==='skill-critical').at,DARK_ILLUSION_CUE);
  assert.ok(distance(lunge.casterPointAt(0),lunge.casterPointAt(.2))>70);
  assert.ok(distance(lunge.targetPoint,lunge.casterPointAt(.2))<110);
  const mark=createCombatReplay('venom_impression');
  assert.equal(mark.damage,0);assert.match(mark.summary,/Poison Vulnerable applied/);
  assert.ok(mark.events.some(e=>e.customFx?.id==='venom_impression'&&!e.nativeFx));
});
