import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SKILLS,STEP} from '../src/data.js';
import {command,createGame,stats,tick} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {aimedBoltStrikes,rangerTraps,wargPresent,wargPose,unlimitFactor} from '../src/ranger-skills.js';

function arrange(skills,{kind='poring',ally=false}={}){
  const s=createGame(41),[c,other]=s.characters,mapId='meadow';
  Object.assign(c,{job:'ranger',jobLevel:60,level:88,skills,activeSkill:null,activeSkills:[],
    attributes:{dex:70,agi:25,vit:25},autoBuffEnabled:false});
  if(ally)assert.equal(command(s,{type:'party',ids:[c.id,other.id]}),null);
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
  for(const [i,v]of s.characters.entries()){
    Object.assign(v,{x:-84,y:-36+i,order:'hold',hp:stats(v).hp,sp:stats(v).sp,attackTimer:90,home:{x:-84,y:-36+i}});
    v.tactics={...v.tactics,autoSkill:false,potionAt:0,spPotionAt:0,retreatAt:0};
    v.autoBattle={...v.autoBattle,enabled:false};
  }
  const [m,m2]=s.maps[mapId].monsters.filter(v=>!v.isMiniBoss&&!v.isFieldMvp&&!v.isElite);
  for(const [i,v] of [m,m2].entries())Object.assign(v,{kind,hp:8000,timer:80,x:-80+i,y:-36,home:{x:-80+i,y:-36}});
  s.maps[mapId].monsters=[m,m2];
  s.seed=82;
  c.manualHotbar=[...Object.keys(skills).filter(id=>SKILLS[id].shape!=='passive'),...Array(8)].slice(0,8).map(id=>id||null);
  const cast=(skillId,aim={})=>command(s,{type:'manual-skill',ids:[c.id],skillId,mapId,...aim});
  const idleMaps=new Set(Object.keys(s.maps).filter(id=>id!==mapId));
  const wait=seconds=>{for(let i=0;i<Math.ceil(seconds/STEP);i++)tick(s,STEP,{idleMaps});};
  return {s,c,other,m,m2,cast,wait,mapId};
}

test('Ranger learns the genuine Warg and Aimed Bolt gates; existing Strike survives',()=>{
  const s=createGame(82),[c]=s.characters;
  Object.assign(c,{job:'ranger',jobLevel:60,activeSkill:null,activeSkills:[],skills:{}});
  const learn=skillId=>command(s,{type:'skill-learn',ids:[c.id],skillId});
  assert.match(learn('warg_strike'),/Warg Teeth/);
  assert.equal(learn('warg_mastery'),null);
  assert.equal(learn('warg_teeth'),null);
  assert.equal(learn('warg_strike'),null);
  assert.equal(learn('warg_bite'),null);
  assert.match(learn('aimed_bolt'),/Ankle Snare 5/);
  assert.match(learn('cluster_bomb'),/Trap Research 3/);
  assert.match(learn('unlimit'),/Arrow Storm 5/);
  const old=arrange({warg_strike:3});
  const restored=decodeSave(encodeSave(old.s),Date.now()).state.characters[0];
  assert.equal(restored.skills.warg_strike,3);
  assert.equal(wargPresent(restored),true);
  assert.equal(old.cast('warg_strike',{targetId:old.m.id}),null);
  assert.ok(old.m.hp<8000);
});

test('Warg toggles, pounces at the hit, roots without stun, and respects dismissal',()=>{
  const {s,c,m,cast,wait}=arrange({warg_mastery:1,warg_teeth:5,warg_strike:2,warg_bite:5});
  assert.equal(wargPresent(c),false);
  assert.match(cast('warg_bite',{targetId:m.id}),/Summon/);
  const sp=c.sp;
  assert.equal(cast('warg_mastery'),null);
  assert.equal(c.sp,sp);
  assert.ok(wargPose(c,s.time));
  wait(1);
  s.seed=82;
  assert.equal(cast('warg_bite',{targetId:m.id}),null);
  assert.ok(m.statuses.immobilize?.remaining>2.8);
  assert.equal(m.statuses.stun,undefined);
  assert.deepEqual([wargPose(c,s.time+.25).x,wargPose(c,s.time+.25).y],[m.x,m.y]);
  wait(2);
  assert.equal(cast('warg_mastery'),null);
  c.autoBuffEnabled=true;c.autoBuffs=['warg_mastery'];
  wait(3);
  assert.equal(wargPresent(c),false);
  assert.equal(wargPose(c,s.time),null);
  const restored=decodeSave(encodeSave(s),Date.now()).state.characters[0];
  assert.equal(restored.wargSummoned,false);
});

test('Aimed Bolt waits one second and follows Renewal target size, not the old root bonus',()=>{
  const run=(kind,immobile)=>{
    const {s,c,m,cast,wait}=arrange({aimed_bolt:6},{kind});
    if(immobile)m.statuses={immobilize:{remaining:5,potency:0,sourceId:c.id}};
    const sp=c.sp;
    assert.equal(cast('aimed_bolt',{targetId:m.id}),null);
    assert.equal(c.cast.total,1);
    assert.equal(c.sp,sp);
    assert.equal(m.hp,8000);
    wait(.66);assert.equal(m.hp,8000);
    s.seed=82;wait(.4);
    assert.equal(c.cast,null);
    return {damage:8000-m.hp,attempts:s.effects.filter(e=>e.kind==='skill-hit'||e.kind==='miss').length};
  };
  assert.deepEqual(run('poring',false),run('poring',true));
  const small=run('hornet',false),large=run('lavaGolem',false);
  assert.ok(small.attempts>=2&&small.attempts<=3);
  assert.ok(large.attempts>=4&&large.attempts<=5);
  assert.ok(large.damage>small.damage);
  assert.equal(aimedBoltStrikes('unknown-live-species',0),3);
});

test('Cluster Bomb arms visibly and only detonates on enemies entering its trigger, then splashes',()=>{
  const {s,c,m,m2,cast,wait}=arrange({trap_research:3,cluster_bomb:5});
  const here={x:c.x+2,y:c.y};
  assert.equal(cast('cluster_bomb',{point:here}),null);
  wait(.55);
  assert.equal(rangerTraps(s).length,1);
  assert.equal(m.hp,8000);
  const placed=rangerTraps(s)[0];
  m.x=placed.x+1;m.y=placed.y;m2.x=placed.x+2.2;m2.y=placed.y;
  s.seed=82;wait(.2);
  assert.equal(rangerTraps(s).length,0);
  assert.ok(m.hp<8000&&m2.hp<8000);
  assert.ok(s.effects.some(e=>e.fx==='landMine'));
});

test('No Limits increases bow damage for its own caster only, with a DEF tradeoff and no Warg gain',()=>{
  const run=(id,boost)=>{
    const {s,c,other,m,cast,wait}=arrange({unlimit:5,warg_strike:3,arrow_storm:5,aimed_bolt:5},{ally:true});
    const def=stats(c).def,otherDef=stats(other).def;
    if(boost){
      assert.equal(cast('unlimit'),null);
      assert.ok(stats(c).def<def);
      assert.equal(stats(other).def,otherDef);
      wait(1);
      assert.ok(unlimitFactor(c)>0);
    }
    s.seed=82;
    assert.equal(cast(id,{targetId:m.id}),null);
    wait(1.1);
    const dealt=8000-m.hp;
    if(boost){wait(12);assert.equal(unlimitFactor(c),0);assert.equal(stats(c).def,def);}
    return dealt;
  };
  assert.ok(run('aimed_bolt',true)>run('aimed_bolt',false));
  assert.equal(run('warg_strike',true),run('warg_strike',false));
});

test('Detonator uses one owned armed Cluster Bomb without altering the blast or foreign traps',()=>{
 const {s,c,other,m,m2,cast,wait}=arrange({trap_research:3,cluster_bomb:5,ranger_detonator:7});
 const here={x:c.x+2,y:c.y};
 assert.equal(cast('cluster_bomb',{point:here}),null);
 c.cooldown=0;
 assert.notEqual(cast('ranger_detonator',{point:here}),null);
 wait(.9);
 const trap=rangerTraps(s)[0];
 Object.assign(m,{x:trap.x+2,home:{x:trap.x+2,y:trap.y}});
 Object.assign(m2,{x:trap.x+2.3,home:{x:trap.x+2.3,y:trap.y}});
 trap.owner=other.id;
 assert.notEqual(cast('ranger_detonator',{point:here}),null);
 assert.equal(rangerTraps(s)[0],trap);
 trap.owner=c.id;
 s.seed=82;
 assert.equal(cast('ranger_detonator',{point:here}),null);
 assert.equal(rangerTraps(s).length,0);
 assert.ok(m.hp<8000&&m2.hp<8000);
});

test('Warg Dash requires a living summoned Warg and moves only its Ranger',()=>{
 const {c,other,m,cast,wait}=arrange({warg_mastery:1,warg_strike:5,ranger_warg_dash:7},{ally:true});
 const at={x:c.x+3,y:c.y};
 assert.match(cast('ranger_warg_dash',{point:at}),/Summon/);
 assert.equal(cast('warg_mastery'),null);wait(1);
 const otherBefore=[other.x,other.y],hp=m.hp;
 assert.equal(cast('ranger_warg_dash',{point:at}),null);
 assert.deepEqual([c.x,c.y],[at.x,at.y]);
 assert.deepEqual([other.x,other.y],otherBefore);
 assert.equal(m.hp,hp);
});
