import test from 'node:test';
import assert from 'node:assert/strict';
import {SKILLS,JOBS,skillPoints,defaultSkills} from '../src/data.js';
import {command,createGame,stats,tick,manualSkillAim} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
const M='meadow';
function setup(job,ids,passive={}){
  const s=createGame(17),[c,ally]=s.characters;
  Object.assign(c,{job,level:88,jobLevel:48,attributes:{dex:70},skills:{...passive,...Object.fromEntries(ids.map(id=>[id,1]))}});
  for(const a of [c,ally]){
    assert.equal(command(s,{type:'deploy',mapId:M,ids:[a.id]}),null);
    Object.assign(a,{x:-81,y:-36,home:{x:-81,y:-36},order:'hold',attackTimer:500,
      hp:stats(a).hp,sp:stats(a).sp,tactics:{...a.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0},
      autoBattle:{...a.autoBattle,enabled:false},autoBuffEnabled:false});
  }
  const mobs=s.maps[M].monsters.filter(m=>!m.areaMob&&!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp).slice(0,4);
  s.maps[M].monsters=[];
  s.seed=0;
  const put=(i,dx,dy=0)=>{
    const m=mobs[i],x=-81+dx,y=-36+dy;
    Object.assign(m,{x,y,home:{x,y},hp:50000,timer:90,statuses:{stun:{remaining:90,potency:0,sourceId:c.id}}});
    if(!s.maps[M].monsters.includes(m))s.maps[M].monsters.push(m);
    return m;
  };
  const t=(dt=.1)=>tick(s,dt,{idleMaps:new Set(Object.keys(s.maps).filter(m=>m!==M))});
  ids.forEach((id,slot)=>assert.equal(command(s,{type:'manual-hotbar-slot',ids:[c.id],slot,skillId:id}),null,id));
  const cast=(skillId,opt={})=>{
    s.seed=0;
    const err=command(s,{type:'manual-skill',ids:[c.id],mapId:M,skillId,...opt});if(err)return err;
    for(let i=0;i<50&&c.cast?.kind==='manual-skill';i++)t();
    return null;
  };
  return {s,c,ally,put,t,cast};
}
test('the Mechanic and Geneticist Renewal branches have real rank and point requirements',()=>{
  for(const [job,parent,skill,rank] of [['mechanic','axe_mastery','axe_tornado',1],['mechanic','axe_boomerang','power_swing',3],
    ['mechanic','mado_license','boost_knuckle',1],['genetic','cart_remodeling','cart_boost',3],['genetic','special_pharmacy','spore_explosion',4]]){
    const s=createGame(),c=s.characters[0];c.job=job;c.jobLevel=JOBS[job].jobLevelCap;
    c.skills=parent==='axe_boomerang'?{axe_mastery:1}:{};c.activeSkills=[];c.activeSkill=null;
    const learn=id=>command(s,{type:'skill-learn',ids:[c.id],skillId:id});
    assert.deepEqual(SKILLS[skill].prereq,[[parent,rank]]);
    assert.ok(learn(skill),skill);
    const before=skillPoints(c.jobLevel,c.skills);
    for(let i=0;i<rank;i++)assert.equal(learn(parent),null,parent);
    assert.equal(learn(skill),null,skill);
    assert.equal(skillPoints(c.jobLevel,c.skills),before-rank-1,skill);
  }
  assert.equal(defaultSkills('genetic').activeSkill,null);
  assert.equal(defaultSkills('mechanic').activeSkill,'mado_gear');
  assert.deepEqual(SKILLS.arm_cannon.prereq,[['flame_launcher',2],['cold_slower',2]]);
});
test('axe requirement, real ranged knockback, and caster-centred multihit',()=>{
  const f=setup('mechanic',['axe_boomerang','axe_tornado'],{axe_mastery:1});
  const m=f.put(0,4), near=f.put(1,1);
  const before=f.c.sp;
  assert.match(f.cast('axe_boomerang',{targetId:m.id}),/axe/);assert.equal(f.c.sp,before);
  f.c.gear.weapon={uid:'g800',itemId:'axe_1301',refine:0,affixes:[],cards:[]};
  const dx=m.x;
  assert.equal(f.cast('axe_boomerang',{targetId:m.id}),null);
  assert.ok(m.hp<50000);assert.ok(m.x>dx);
  for(let i=0;i<10;i++)f.t();
  assert.equal(manualSkillAim(f.c,'axe_tornado'),'self');
  const hp=m.hp;f.c.targetId=m.id;
  assert.equal(f.cast('axe_tornado'),null);
  assert.equal(m.hp,hp);assert.ok(near.hp<50000);
});
test('Madogear powers gated arms and Repair is self-only',()=>{
  const f=setup('mechanic',['mado_gear','boost_knuckle','mado_repair','flame_launcher','arm_cannon'],{mado_license:2});
  const target=f.put(0,2), behind=f.put(1,-1), side=f.put(2,4);
  assert.match(f.cast('arm_cannon',{targetId:target.id}),/Activate/);
  assert.equal(f.cast('mado_gear',{targetId:target.id}),null);
  for(let i=0;i<10;i++)f.t();
  assert.ok(f.c.skillTimers.mado_gear>5);
  const h=target.hp, h2=behind.hp;
  assert.equal(f.cast('flame_launcher',{targetId:target.id}),null);
  assert.ok(target.hp<h);assert.equal(behind.hp,h2);
  for(let i=0;i<10;i++)f.t();
  f.ally.hp=100;f.c.hp=100;
  assert.equal(f.cast('mado_repair'),null);assert.ok(f.c.hp>100);assert.equal(f.ally.hp,100);
  for(let i=0;i<10;i++)f.t();
  const old=side.hp;
  assert.equal(f.cast('arm_cannon',{targetId:target.id}),null);assert.ok(side.hp<old);
});
test('Cart Boost raises movement alone and legacy learned Cannon still aims its splash',()=>{
  const f=setup('genetic',['cart_boost','cart_cannon']);
  const near=f.put(0,-1), target=f.put(1,5), splash=f.put(2,6);
  const before=stats(f.c),ally=stats(f.ally);
  assert.equal(f.cast('cart_boost'),null);
  assert.ok(Math.abs(stats(f.c).speed/before.speed-1.12)<1e-8);
  assert.equal(stats(f.c).atk,before.atk);assert.equal(stats(f.c).interval,before.interval);assert.equal(stats(f.ally).speed,ally.speed);
  for(let i=0;i<10;i++)f.t();
  assert.equal(f.cast('cart_cannon',{targetId:target.id}),null);
  assert.equal(near.hp,50000);assert.ok(splash.hp<50000);
});
test('Thorn Trap persists until entry; Spore Explosion follows its carrier and saves safely',()=>{
  const f=setup('genetic',['thorn_trap','spore_explosion'],{special_pharmacy:4});
  const carrier=f.put(0,2), far=f.put(1,6), initial=f.put(2,-1.5);
  assert.equal(f.cast('thorn_trap',{point:{x:-75,y:-36}}),null);
  assert.equal(f.s.alchemicalFields.length,1);
  f.t();assert.ok(far.statuses.immobilize?.remaining>0);assert.ok(far.statuses.bleeding?.remaining>0);
  assert.equal(f.s.alchemicalFields.length,0);
  for(let i=0;i<10;i++)f.t();
  const before=carrier.hp, nearHp=initial.hp;
  assert.equal(f.cast('spore_explosion',{targetId:carrier.id}),null);
  assert.equal(carrier.hp,before);
  carrier.x=-75.3;
  for(let i=0;i<14;i++)f.t();
  assert.ok(carrier.hp<before);assert.ok(far.hp<50000);assert.equal(initial.hp,nearHp);
  assert.equal(f.s.effects.filter(e=>e.kind==='skill-hit'&&e.x===carrier.x&&e.y===carrier.y).length,2);
  // Use a valid generated save fixture rather than the oversized test targets.
  const s=createGame(2),c=s.characters[0];c.job='genetic';c.jobLevel=40;
  c.skills={special_pharmacy:2,thorn_trap:1};c.activeSkills=['thorn_trap'];c.activeSkill='thorn_trap';
  command(s,{type:'deploy',mapId:M,ids:[c.id]});
  s.alchemicalFields=[{skillId:'thorn_trap',rank:1,casterId:c.id,mapId:M,x:c.x,y:c.y,at:s.time+8}];
  assert.deepEqual(decodeSave(encodeSave(s)).state.alchemicalFields,s.alchemicalFields);
});
