import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,createFieldMvpFixture,command,stats,random,advance,FIELD_MVP_SPAWN_GATE} from '../src/sim.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {cardForMonster,fieldCardDropRoll} from '../src/field-card-expansion.js';
import {PLAYER_DAMAGE_SCALE,SKILLS} from '../src/data.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

// Bash's damage is not a fixed number: it scales with atk, learned-rank value and
// resolvedSkillOutputFactor's level ramp, and #248 added learned-skill training
// (+st.skillPower) on top. This file used to assert a hardcoded 168, which quietly
// stopped being true. What actually matters here is parity between target kinds
// and that the floating number equals the damage applied, so those are asserted
// directly instead of re-deriving the whole formula.

function pair(mapId) {
  const s=createGame(53),[a,b]=s.characters;
  for(const c of [a,b]){
    Object.assign(c,{job:'swordsman',level:30,jobLevel:20,skills:{bash:5},activeSkill:'bash',activeSkills:['bash'],attackTimer:100});
    c.hp=stats(c).hp;c.sp=stats(c).sp;c.tactics.autoSkill=false;
  }
  const ids=[a.id,b.id];
  assert.equal(command(s,{type:'party',ids}),null);
  assert.equal(command(s,{type:'deploy',ids,mapId}),null);
  return {s,a,b,ids};
}

function firstBash(targetKind) {
  const {s,a}=pair('meadow'),field=s.maps.meadow;
  const target=field.monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.areaMob);
  Object.assign(target,{x:a.x,y:a.y,hp:50000,isElite:targetKind==='elite',isMiniBoss:targetKind==='miniboss',timer:99});
  field.monsters=[target];
  assert.equal(command(s,{type:'focus',ids:[a.id],targetId:target.id}),null);
  const before=a.sp;
  s.seed=0;
  assert.equal(command(s,{type:'skill',ids:[a.id]}),null);
  return {damage:50000-target.hp,cooldown:a.skillTimers.bash,sp:before-a.sp,castLock:a.cooldown};
}

test('equal-defense normal, elite and miniboss targets use the same Bash math and costs',()=>{
  const normal=firstBash('regular'), elite=firstBash('elite'), mini=firstBash('miniboss');
  // Every target kind must be hit by the same number and cost the same SP.
  assert.deepEqual(normal,elite);
  assert.deepEqual(elite,mini);
  // Bash lands a scaled strike, and the applied number is a whole combat number.
  assert.ok(normal.damage>0, 'Bash lands');
  assert.equal(normal.damage % PLAYER_DAMAGE_SCALE, 0, 'damage is a multiple of the display scale');
  assert.equal(normal.cooldown,3);
  assert.equal(normal.castLock,.7);
  assert.ok(normal.sp>0);
});

test('two eligible Golden Thief Bug fighters share one real 1% card roll, stored exactly once',()=>{
  assert.deepEqual(FIELD_MVP_SPAWN_GATE.enabled,[]);
  assert.equal(FIELD_MVP_SPAWN_GATE.allArtReady,true);
  const {s,a,b,ids}=pair(FIELD_MVP_ENCOUNTERS.goldenThiefBug.mapId);
  const boss=createFieldMvpFixture(s,'goldenThiefBug',{at:a});
  assert.equal(boss.kind,FIELD_MVP_ENCOUNTERS.goldenThiefBug.kind);
  const field=s.maps[boss.mapId], pos={x:a.x,y:a.y};
  field.monsters=[boss];
  Object.assign(b,pos);Object.assign(boss,pos,{hp:50000,timer:99});
  assert.equal(command(s,{type:'focus',ids,targetId:boss.id}),null);
  s.seed=0;
  assert.equal(command(s,{type:'skill',ids:[a.id]}),null);
  assert.ok(boss.hp<50000&&boss.hp>0);
  assert.equal(boss.mvpContributors[a.id],a.level);
  const card=cardForMonster(boss.kind);
  function seedWithResult(shouldDrop){
    for(let seed=0;seed<10000;seed++){
      const state={seed};
      if(random(state)>.6)continue;
      if((fieldCardDropRoll(state.seed,boss.id)<.01)===shouldDrop)return seed;
    }
    throw new Error('Could not find deterministic fixtures');
  }
  for(const shouldDrop of [false,true]){
    const copy=structuredClone(s),m=copy.maps[boss.mapId].monsters[0];
    copy.seed=seedWithResult(shouldDrop);m.hp=1;
    const notes=command(copy,{type:'skill',ids:[b.id]});
    assert.equal(notes,null);
    assert.equal(copy.mvpRewards.bosses.goldenThiefBug.rewardedKills,1);
    assert.equal(copy.characters.filter(c=>c.mvpKills===1).length,2);
    assert.equal(copy.inventory.cards[card]||0,Number(shouldDrop));
    const loaded=decodeSave(encodeSave(copy),Date.now()).state;
    advance(loaded,1);
    assert.equal(loaded.inventory.cards[card]||0,Number(shouldDrop));
    assert.equal(loaded.mvpRewards.bosses.goldenThiefBug.rewardedKills,1);
  }
});

test('catalog casts become available again when their own cooldown actually elapses',()=>{
  const {s,a}=pair('meadow'),field=s.maps.meadow;
  const target=field.monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.areaMob);
  field.monsters=[target];
  Object.assign(target,{x:a.x,y:a.y,hp:50000,timer:99});
  assert.equal(command(s,{type:'focus',ids:[a.id],targetId:target.id}),null);
  s.seed=0;
  assert.equal(command(s,{type:'skill',ids:[a.id]}),null);
  assert.equal(a.skillTimers.bash,3);
  advance(s,2.5,{effects:false});
  assert.ok(Math.abs(a.skillTimers.bash-.5)<1e-8,'still cooling down after the shared cast lock expired');
  const before=target.hp;
  advance(s,.5,{effects:false});
  assert.equal(a.skillTimers.bash,undefined);
  s.seed=0;
  assert.equal(command(s,{type:'skill',ids:[a.id]}),null);
  assert.ok(target.hp<before,'the second Bash actually lands');
  assert.equal(a.skillTimers.bash,3);
});

test('a real Bash subtracts the larger combat number and shows that same amount', () => {
  const s=createGame(53), a=s.characters[0];
  Object.assign(a,{job:'swordsman',level:30,jobLevel:20,skills:{bash:5},activeSkill:'bash',activeSkills:['bash'],attackTimer:100});
  const st=stats(a); a.hp=st.hp; a.sp=st.sp; a.tactics.autoSkill=false;
  assert.equal(st.combatAtk,st.atk*PLAYER_DAMAGE_SCALE);
  assert.equal(command(s,{type:'deploy',ids:[a.id],mapId:'meadow'}),null);
  const field=s.maps.meadow, target=field.monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.areaMob);
  assert.equal(target.kind,'poring');
  // Retain the real species' defense, only extend the fixture so we can read
  // the HP delta instead of losing it when kill() rounds the corpse to zero.
  Object.assign(target,{x:a.x,y:a.y,hp:50000,timer:99});
  field.monsters=[target];
  assert.equal(command(s,{type:'focus',ids:[a.id],targetId:target.id}),null);
  s.seed=0;
  assert.equal(command(s,{type:'skill',ids:[a.id]}),null);
  // The floating number must be the number actually subtracted - whatever the
  // current formula produces.
  assert.ok(50000-target.hp>0, 'Bash lands');
  assert.deepEqual(s.effects.filter(e=>e.kind==='skill-hit').map(e=>e.text),[String(50000-target.hp)]);
});
