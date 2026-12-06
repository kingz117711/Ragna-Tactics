import test from 'node:test';
import assert from 'node:assert/strict';
import {command, createGame, stats} from '../src/sim.js';
import {createCombatReplay} from '../src/skill-review-combat.js';
import {combatAudioCue, RoCombatAudio} from '../src/ro-combat-audio.js';

function sandAttack({seed=41, beforeBlind=0}={}){
  const mapId='meadow', state=createGame(41), caster=state.characters[0];
  Object.assign(caster,{job:'thief',level:70,jobLevel:45,skills:{sand_attack:10},
    activeSkills:['sand_attack'],activeSkill:'sand_attack'});
  caster.hp=stats(caster).hp; caster.sp=stats(caster).sp;
  assert.equal(command(state,{type:'deploy',ids:[caster.id],mapId}),null);
  const target=state.maps[mapId].monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&!m.areaMob);
  Object.assign(caster,{x:-81,y:-36});
  Object.assign(target,{x:-80,y:-36,hp:10000,timer:70,statuses:beforeBlind
    ? {blind:{remaining:beforeBlind,potency:0,sourceId:caster.id}}
    : {}});
  state.maps[mapId].monsters=[target]; state.effects=[]; state.seed=seed;
  assert.equal(command(state,{type:'focus',ids:[caster.id],targetId:target.id}),null);
  const result=command(state,{type:'skill',ids:[caster.id]});
  if (seed===1959) assert.match(result,/Skill needs/);
  else assert.equal(result,null);
  return {state, caster, target, mapId};
}

test('a real Sand Attack hit that freshly applies Blind emits one contextual cue from its caster',()=>{
  const {state,caster,target,mapId}=sandAttack();
  assert.ok(target.hp<10000);
  assert.ok(target.statuses.blind?.remaining>0);
  const [cue,...others]=state.effects.filter(e=>e.sound==='blind-status');
  assert.equal(others.length,0);
  assert.equal(cue?.kind,'status');
  assert.equal(cue.attackAudioActorId,caster.id);
  assert.equal(combatAudioCue(cue,mapId),'blind-status');
  assert.ok(state.effects.some(e=>e.castName?.label==='Sand Attack'&&e.sound==null),'cast itself stays quiet');
});

test('refresh and miss stay quiet without changing existing Blind behavior',()=>{
  const refreshed=sandAttack({beforeBlind:1});
  assert.ok(refreshed.target.hp<10000);
  assert.ok(refreshed.target.statuses.blind?.remaining>1);
  assert.ok(!refreshed.state.effects.some(e=>e.sound==='blind-status'));
  const missed=sandAttack({seed:1959});
  assert.equal(missed.target.hp,10000);
  assert.ok(missed.state.effects.some(e=>e.kind==='miss'));
  assert.ok(missed.target.statuses.blind?.remaining>0,'legacy status application on miss is unchanged');
  assert.ok(!missed.state.effects.some(e=>e.sound==='blind-status'));
});

test('the real resolved cue obeys character and global attack mutes',()=>{
  const {state, caster, mapId}=sandAttack();
  function routed(muteAll, mutedIds){
    const audio=new RoCombatAudio(),heard=[];
    audio.play=(id, opts)=>heard.push({id, actor:opts?.attackActorId});
    const observed={nextId:state.effects[0].id,effects:[]};
    audio.observe(observed,mapId);
    audio.setAttackMutes(muteAll,mutedIds);
    Object.assign(observed,{nextId:state.nextId,effects:state.effects});
    audio.observe(observed,mapId);
    return heard;
  }
  assert.deepEqual(routed(false,[]),[{id:'blind-status',actor:caster.id}]);
  assert.deepEqual(routed(false,['another-character']),[{id:'blind-status',actor:caster.id}]);
  assert.deepEqual(routed(false,[caster.id]),[]);
  assert.deepEqual(routed(true,[]),[]);
});

test('the real Sand Attack replay recognizes the committed cast independently of its status cue',()=>{
  const replay=createCombatReplay('sand_attack');
  assert.ok(replay.damage>0);
  assert.ok(replay.events.some(e=>e.castName?.label==='Sand Attack'));
  assert.equal(replay.events.filter(e=>e.sound==='blind-status').length,1);
  assert.ok(createCombatReplay('sonic_blow').damage>0);
});
