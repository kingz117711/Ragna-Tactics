import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,stats,tick} from '../src/sim.js';
import {JOBS,STEP} from '../src/data.js';

const dash='dagger_ambush', prep='stalker_chase_walk';
function setup({standing,distance=3.2}){
  const s=createGame(71),c=s.characters[0],mapId='meadow';
  Object.assign(c,{job:'stalker',level:100,jobLevel:JOBS.stalker.jobLevelCap,
    skills:{[prep]:10,[dash]:8},activeSkill:dash,activeSkills:[dash],autoBuffEnabled:false});
  c.gear.weapon={uid:'test-dagger',itemId:'knife',cards:[],refine:0,affixes:[]};
  const send=(type,extra={})=>command(s,{type,ids:[c.id],mapId,...extra});
  assert.equal(send('deploy'),null);
  const st=stats(c);
  c.hp=st.hp;c.sp=st.sp;
  c.tactics={...c.tactics,autoSkill:false};
  Object.assign(c.autoBattle,{enabled:false,wholeMap:true,target:'all',standing});
  const m=s.maps[mapId].monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
  s.maps[mapId].monsters=[m];
  const start=[c.x,c.y];
  assert.ok(st.range>distance);
  Object.assign(m,{x:c.x+distance,y:c.y,hp:100000,timer:100,targetId:null,statuses:{stun:{remaining:30,potency:0,sourceId:c.id}}});
  assert.equal(send('manual-hotbar-slot',{slot:0,skillId:prep}),null);
  assert.equal(send('manual-skill',{skillId:prep}),null);
  for(let i=0;i<30&&!c.skillTimers?.[prep];i++)tick(s,STEP);
  assert.ok(c.skillTimers?.[prep]>0);
  c.cooldown=0;c.attackFlash=0;
  const auto=()=>{
    c.tactics.autoSkill=true;c.autoBattle.enabled=true;
    for(let i=0;i<18&&!c.skillTimers?.[dash];i++)tick(s,STEP);
  };
  return {c,s,m,send,start,auto};
}

test('Stand Still prevents an automatic Dagger Ambush from making the Stalker dash',()=>{
  const {c,start,auto}=setup({standing:true});
  auto();
  assert.deepEqual([c.x,c.y],start);
  assert.ok(!c.skillTimers?.[dash]);
});
test('An automatic Dagger Ambush can strike without moving if the target is already adjacent',()=>{
  const {c,start,auto}=setup({standing:true,distance:1.8});
  auto();
  assert.deepEqual([c.x,c.y],start);
  assert.ok(c.skillTimers?.[dash]>0);
});
test('Normal hunting and explicitly ordered Ambush still perform the intended dash',()=>{
  const ordinary=setup({standing:false});
  ordinary.auto();
  assert.ok(ordinary.c.skillTimers?.[dash]>0);
  assert.notDeepEqual([ordinary.c.x,ordinary.c.y],ordinary.start);
  const manual=setup({standing:true});
  assert.equal(manual.send('manual-hotbar-slot',{slot:0,skillId:dash}),null);
  assert.equal(manual.send('manual-skill',{skillId:dash,targetId:manual.m.id}),null);
  for(let i=0;i<30&&!manual.c.skillTimers?.[dash];i++)tick(manual.s,STEP);
  assert.ok(manual.c.skillTimers?.[dash]>0);
  assert.notDeepEqual([manual.c.x,manual.c.y],manual.start);
});

test('Explicit Focus remains a movement order even with Stand Still selected',()=>{
  const {c,m,send,start,auto}=setup({standing:true});
  assert.equal(send('focus',{targetId:m.id}),null);
  auto();
  assert.ok(c.skillTimers?.[dash]>0);
  assert.notDeepEqual([c.x,c.y],start);
});
