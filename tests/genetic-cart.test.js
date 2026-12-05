import test from 'node:test';
import assert from 'node:assert/strict';
import {SKILLS,canLearnSkill,skillPointsFor} from '../src/data.js';
import {command,createGame,advance,stats} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {reviewSkill} from '../src/skill-review-data.js';
import {drawCustomSkillFx} from '../src/custom-skill-fx.js';
const M='meadow';
const train=(s,c,skillId)=>command(s,{type:'skill-learn',ids:[c.id],skillId});
const cast=(s,c)=>command(s,{type:'skill',ids:[c.id]});
const ticks=(s,seconds)=>advance(s,seconds,{idleMaps:new Set(Object.keys(s.maps).filter(id=>id!==M))});
function setup(skillId,rank=3) {
  const s=createGame(4),[c,ally]=s.characters;
  Object.assign(c,{job:'genetic',level:88,jobLevel:40,attributes:{dex:70},skills:{cart_remodeling:rank,[skillId]:1},activeSkills:[skillId],activeSkill:skillId});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  assert.equal(command(s,{type:'deploy',ids:[c.id,ally.id],mapId:M}),null);
  for(const [i,a] of [c,ally].entries()){
    Object.assign(a,{x:-81-i*.4,y:-36,home:{x:-81-i*.4,y:-36},order:'hold',attackTimer:999});
    a.tactics.autoSkill=false;a.autoBuffEnabled=false;
  }
  const all=s.maps[M].monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&!m.areaMob).slice(0,3);
  s.maps[M].monsters=[];s.effects=[];s.seed=0;
  const spawn=(i,dx)=>{
    const m=all[i],x=c.x+dx,y=c.y;
    Object.assign(m,{x,y,home:{x,y},timer:999,hp:50000,statuses:{stun:{remaining:50,potency:0,sourceId:c.id}}});
    s.maps[M].monsters.push(m);return m;
  };
  return {s,c,ally,spawn};
}
test('Genetic cart line uses the three source prerequisites and one skill point per rank',()=>{
  const s=createGame(1),[c]=s.characters;
  Object.assign(c,{job:'genetic',jobLevel:40,skills:{},activeSkills:[],activeSkill:null});
  for(const [id,level,max] of [['cart_tornado',1,10],['cart_cannon',2,5],['cart_boost',3,5]]){
    assert.deepEqual(SKILLS[id].prereq,[['cart_remodeling',level]]);assert.equal(SKILLS[id].maxRank,max);
    assert.equal(canLearnSkill('creator',id),false);
    assert.match(train(s,c,id),/Cart Remodeling/);
    const before=skillPointsFor(c);
    assert.equal(train(s,c,'cart_remodeling'),null);assert.equal(train(s,c,id),null);
    assert.equal(skillPointsFor(c),before-2);
  }
  assert.equal(reviewSkill('cart_remodeling').visual,'intrinsic');
});
test('Tornado uses three real packets around the caster and Remodeling raises damage',()=>{
  const damage=rank=>{
    const {s,c,spawn}=setup('cart_tornado',rank);
    const near=spawn(0,1),wing=spawn(1,-1),far=spawn(2,5);
    const sp=c.sp;c.targetId=far.id;
    assert.equal(cast(s,c),null);assert.equal(c.sp,sp-18);
    assert.ok(wing.hp<50000);assert.equal(far.hp,50000);
    const hits=s.effects.filter(e=>['skill-hit','skill-critical'].includes(e.kind)&&e.x===near.x&&e.y===near.y);
    assert.deepEqual(hits.map(h=>h.delay??0),[0,.11,.22]);
    assert.equal(s.effects.find(e=>e.sound==='cart_tornado').customFx.id,'cart_tornado');
    return 50000-near.hp;
  };
  assert.ok(damage(5)>damage(1));
  const {s,c}=setup('cart_tornado',1),sp=c.sp;
  assert.ok(cast(s,c));assert.equal(c.sp,sp);
});
test('Cannon splashes around its target, while already learned ranks remain usable',()=>{
  const damage=rank=>{
    const {s,c,spawn}=setup('cart_cannon',rank);
    const allySide=spawn(0,1),target=spawn(1,6),wing=spawn(2,7);
    c.targetId=target.id;assert.equal(cast(s,c),null);
    assert.equal(allySide.hp,50000);assert.ok(wing.hp<50000);
    const event=s.effects.find(e=>e.sound==='cart_cannon');
    assert.equal(event.nativeFx.x,target.x);assert.equal(event.nativeFx.from.x,c.x);
    return 50000-target.hp;
  };
  assert.ok(damage(5)>damage(0));
});
test('Boost changes actual movement only, and its window survives save and reload',()=>{
  const control=setup('cart_boost'),boosted=setup('cart_boost');
  const {s,c,ally}=boosted, before=stats(c),allyBefore=stats(ally),sp=c.sp;
  assert.equal(cast(s,c),null);assert.equal(c.sp,sp-18);
  const after=stats(c);
  assert.equal(after.atk,before.atk);assert.equal(after.interval,before.interval);
  assert.equal(stats(ally).speed,allyBefore.speed);assert.equal(stats(ally).atk,allyBefore.atk);
  assert.ok(Math.abs(after.speed/before.speed-1.12)<1e-8);
  for(const f of [control,boosted])assert.equal(command(f.s,{type:'move',ids:[f.c.id],mapId:M,point:{x:f.c.x+8,y:f.c.y}}),null);
  ticks(control.s,.25);ticks(s,.25);
  assert.ok(Math.abs(c.x+81)>Math.abs(control.c.x+81)+.02);
  s.maps[M].monsters=createGame().maps[M].monsters;
  assert.equal(stats(decodeSave(encodeSave(s)).state.characters[0]).speed,stats(c).speed);
  ticks(s,18);assert.equal(stats(c).speed,before.speed);assert.ok(c.skillTimers.cart_boost>0);
  ticks(s,10);assert.equal(c.skillTimers.cart_boost,undefined);
});
test('Cart FX is distinctly custom, draws in normal/reduced modes, and expires',()=>{
  for(const id of ['cart_tornado','cart_boost']){
    const row=reviewSkill(id);
    assert.equal(row.visual,'custom');assert.equal(row.audio,'synthesized');
    for(const reduced of [false,true]){
      const shapes=[];const ctx={save(){},restore(){},translate(){},scale(){},beginPath(){},moveTo(){},lineTo(){},ellipse(){},stroke(){shapes.push(1);}};
      const props={x:10,y:20,elapsed:.22,camera:1,reduced};
      assert.equal(drawCustomSkillFx(ctx,id,props),true);assert.ok(shapes.length>=10);
      assert.equal(drawCustomSkillFx(ctx,id,{...props,elapsed:1.5}),false);
    }
  }
});
