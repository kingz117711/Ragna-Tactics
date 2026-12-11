import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,MAX_ASPD,STEP} from '../src/data.js';
import {createGame,command,tick,settleOffline,stats} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {animationState} from '../src/renderer.js';

const close=(actual,expected,tolerance=1e-6)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} is not within ${tolerance} of ${expected}`);
function field({job='thief',level=150,agi=119,dex=0,dummy=true}={}){
  const s=createGame(177),c=s.characters[0];
  Object.assign(c,{job,level,attributes:{agi,dex},autoBuffEnabled:false});
  c.tactics.autoSkill=false;
  const st=stats(c); c.hp=st.hp; c.sp=st.sp;
  const id=dummy?'meadow':'biolabs-crucible';
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:id}),null);
  const map=s.maps[id],enemy=map.monsters.find(m=>!m.isMiniBoss&&!m.isElite&&!m.isFieldMvp);
  Object.assign(c,{x:enemy.x,y:enemy.y,home:{x:enemy.x,y:enemy.y}});
  map.monsters=map.monsters.filter(e=>e===enemy||e.isMiniBoss||e.isElite||e.isFieldMvp);
  if(dummy){
    map.monsters=[enemy]; enemy.hp=1e8;
    enemy.timer=1e7;
  }
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:enemy.id}),null);
  const idleMaps=new Set(Object.keys(MAPS).filter(v=>v!==id));
  return {s,c,enemy,idleMaps,map};
}
function step(ctx,dt=STEP,options={}){
  const {s,c,idleMaps}=ctx, prev=c.attackSwing||0;
  tick(s,dt,{effects:false,idleMaps,...options});
  const swings=(c.attackSwing||0)-prev;
  assert.ok(swings<=1,'a fixed step must never replay missed attacks');
  return swings;
}

test('192 cap averages the advertised 6.25 basic swings per second, including misses',()=>{
  const ctx=field(),st=stats(ctx.c),times=[];
  assert.equal(st.aspd,MAX_ASPD);assert.equal(st.aspdExact,192);assert.equal(st.interval,.16);
  let feedback=null;
  for(let i=0;i<601;i++){
    const swung=step(ctx);
    // Each attackSwing change restarts animation even when another fast swing
    // arrives before the previous authored sprite animation finishes.
    const view=animationState(feedback,ctx.c,ctx.s.time,300,true);
    if(swung){times.push(ctx.s.time);assert.equal(view.swungAt,ctx.s.time);}
    feedback=view;
  }
  close((times.length-1)/(times.at(-1)-times[0]),6.25,.02);
  const intervals=times.slice(1).map((t,i)=>Math.round((t-times[i])*10)/10);
  assert.deepEqual([...new Set(intervals)].sort(),[.1,.2]);
  assert.equal(ctx.c.attackSwing,times.length);
});

test('regular class basic attacks keep their distinct advertised intervals',()=>{
  const jobs=[{job:'novice',level:1,agi:0},{job:'archer',level:20,agi:8,dex:18},{job:'mage',level:23,agi:0,dex:12}];
  const rates=[];
  for(const profile of jobs){
    const ctx=field(profile), advertised=stats(ctx.c).interval, times=[];
    for(let i=0;i<261;i++)if(step(ctx))times.push(ctx.s.time);
    const measured=(times.at(-1)-times[0])/(times.length-1);
    close(measured,advertised,.01);
    rates.push(1/measured);
  }
  assert.ok(rates[1]>rates[0]&&rates[0]>rates[2]);
});

test('idle, explicit movement, retargeting and elapsed steps do not carry attack credit',()=>{
  const ctx=field(),{s,c,enemy,map}=ctx;
  assert.equal(step(ctx),1);assert.equal(step(ctx),0);
  const replacement={...enemy,id:'m090900',statuses:{},targetId:null};map.monsters.push(replacement);
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:replacement.id}),null);
  assert.equal(step(ctx),1);
  close(c.attackTimer,.16);
  assert.equal(c.basicCadenceTargetId,replacement.id);
  // Lose the target and wait for the prior swing to become ready.
  const hp=replacement.hp;replacement.hp=0;replacement.respawn=1000;enemy.hp=0;enemy.respawn=1000;
  for(let i=0;i<51;i++) assert.equal(step(ctx),0);
  replacement.hp=hp;
  assert.equal(command(s,{type:"focus",ids:[c.id],targetId:replacement.id}),null);
  assert.equal(step(ctx),1);close(c.attackTimer,.16);
  assert.equal(command(s,{type:'move',ids:[c.id],mapId:map.id,point:{x:c.x,y:c.y}}),null);
  for(let i=0;i<5;i++)step(ctx);
  assert.equal(command(s,{type:'focus',ids:[c.id],targetId:replacement.id}),null);
  assert.equal(step(ctx,1),1);close(c.attackTimer,.16);
});

test('save/load preserves an in-flight basic cadence and invalid optional markers are ignored',()=>{
  const ctx=field({dummy:false}),{s,c}=ctx;
  for(let i=0;i<3;i++)step(ctx);
  assert.equal(c.basicCadenceTargetId,ctx.enemy.id);
  const saved=decodeSave(encodeSave(s,1700000000000)).state;
  assert.equal(saved.characters[0].basicCadenceTargetId,c.basicCadenceTargetId);
  close(saved.characters[0].attackTimer,c.attackTimer);
  const clean=structuredClone(s);delete clean.characters[0].basicCadenceTargetId;
  assert.equal(decodeSave(encodeSave(clean)).state.characters[0].basicCadenceTargetId,undefined);
  c.basicCadenceTargetId={legacy:'broken'};
  assert.equal(decodeSave(encodeSave(s)).state.characters[0].basicCadenceTargetId,undefined);
});

test('ordinary offline settlement resolves the same basic attacks as a continuous run',()=>{
  const live=field(), away=structuredClone(live.s);
  for(let i=0;i<120;i++)step(live,STEP,{offline:true});
  settleOffline(away,12);
  const c=away.characters[0],enemy=away.maps.meadow.monsters[0];
  assert.equal(c.attackSwing,live.c.attackSwing);
  close(c.attackTimer,live.c.attackTimer);
  close(enemy.hp,live.enemy.hp);
  assert.equal(away.seed,live.s.seed);
  assert.equal(c.basicCadenceTargetId,live.c.basicCadenceTargetId);
});

test('a basic attack in progress is never cancelled by the melee step-back',()=>{
  // Regression: the "#248" anti-kiting step-out held the turn ahead of the swing
  // code, so a ranged unit parked on the enemy it was shooting oscillated in and
  // out of reach. Every other attack was dropped and the advertised interval
  // inflated to one full sim step. The unit must stay in 'fighting' and keep the
  // fractional carry that lets an 0.83s interval be served by 0.9/0.8 steps.
  const ctx=field({job:'archer',level:20,agi:8,dex:18}),{s,c,enemy}=ctx;
  const advertised=stats(c).interval;
  const times=[];
  let movingWhileSwinging=0;
  for(let i=0;i<261;i++){
    const prev=c.attackSwing||0;
    step(ctx);
    if(c.attackTimer>1e-6&&c.status==='moving')movingWhileSwinging++;
    if((c.attackSwing||0)-prev)times.push(s.time);
  }
  assert.equal(movingWhileSwinging,0,'a unit must not be marked moving mid-cadence');
  assert.equal(c.status,'fighting','a unit that keeps attacking is still fighting');
  // 1e-6 is too tight: sampling the first/last swing of a 260-step window leaves
  // a sub-step boundary bias. 0.01 still catches a dropped swing (>=0.07 off).
  close((times.at(-1)-times[0])/(times.length-1),advertised,.01);
  // The measured cadence must be served by the delivered interval, not by the
  // coarse 0.1s step: both fractional steps have to appear.
  const gaps=[...new Set(times.slice(1).map((t,i)=>Math.round((t-times[i])*10)/10))].sort();
  assert.deepEqual(gaps,[.8,.9]);
  assert.equal(enemy.hp<1e8,true);
});

test('a ranged unit still closes on a target it cannot reach',()=>{
  // The step-back suspension must not resurrect the "#248" freeze: a target out
  // of reach is still approached, which is the behaviour that fix protected.
  const ctx=field({job:'archer',level:20,agi:8,dex:18}),{c,enemy}=ctx;
  // Approach from the north: on the meadow dummy the monster sits near the map
  // edge, so an east/west offset is unwalkable and would test the terrain, not
  // the chase.
  c.x=enemy.x;c.y=enemy.y-12;c.home={x:c.x,y:c.y};
  const start=Math.hypot(c.x-enemy.x,c.y-enemy.y);
  // A Lv. 20 archer is slow, so give it enough steps to actually walk in.
  for(let i=0;i<300;i++)step(ctx);
  const now=Math.hypot(c.x-enemy.x,c.y-enemy.y);
  assert.ok(now<start-.5,`expected to close the gap, ${start} -> ${now}`);
  assert.ok(now<=stats(c).range+1e-6,`expected to reach weapon range, stopped at ${now}`);
  assert.equal(c.status,'fighting');
});

test('ASPD convergence only rewards AGI invested on top of the level 99 unlock',()=>{
  const at=(level,agi)=>{
    const s=createGame(177),c=s.characters[0];
    Object.assign(c,{job:'warlock',level,attributes:{agi,dex:0},autoBuffEnabled:false});
    return stats(c).aspdExact;
  };
  // No free speed: below the 192 unlock the convergence term must be inert.
  close(at(98,119),at(60,119));
  // A character holding no AGI must not be carried upward by the level ramp.
  close(at(150,0),at(1,0));
  // With AGI and level both invested, the slowest magic class closes the gap
  // that used to be a job privilege (it started 25 short of the cap).
  assert.ok(at(150,119)>176,'expected a warlock to gain the run of the ramp');
  assert.ok(at(150,119)<192,'but not to be handed the cap for free');
  assert.ok(at(150,119)>at(120,119),'the ramp must still pay out between 99 and 150');
  assert.ok(at(120,119)>at(98,119));
});
