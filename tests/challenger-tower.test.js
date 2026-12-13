import test from 'node:test';
import assert from 'node:assert/strict';
import {MONSTERS,PLACED_MONSTERS} from '../src/data.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {halls,towerLayout,walkable,toWorld,toPlan} from '../src/challenger-tower/layout.js';
import {planFloor,resumeFloor} from '../src/challenger-tower/plan.js';

for(const id of Object.keys(halls))test(id+' has one connected floor and accessible sockets',()=>{
  const l=towerLayout(id);
  const {walk,anchors}=l;
  for(const p of Object.values(anchors).flat()){
    assert.ok(walkable(l,p));
    const q=toWorld(toPlan(p));
    assert.ok(Math.hypot(q.x-p.x,q.y-p.y)<1e-9);
  }
  assert.equal(anchors.party.length,5);
  const cells=walk.join('').split('.').length-1;
  assert.ok(cells>3400&&cells<4200);
  const open=walk.map(row=>[...row]);
  const queue=[[52,52]];
  open[52][52]='#';
  for(const [x,y] of queue)for(const [i,j] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
    if(open[j]?.[i]==='.'){open[j][i]='#';queue.push([i,j]);}
  }
  assert.equal(queue.length,cells);
  assert.equal(walkable(l,{x:25,y:25}),false);
});

test('floor book uses placed species and the fourteen existing MVPs at the correct cadence',()=>{
  const field=new Set(Object.values(FIELD_MVP_ENCOUNTERS).map(m=>m.kind));
  const bosses=new Set(),minis=new Set(),rooms=new Set();
  for(const mode of ['regular','endless']){
    const last={};
    for(let f=1;f<=(mode==='regular'?100:500);f++){
      const p=planFloor(f,mode),a=towerLayout(p.hall).anchors;
      rooms.add(p.hall);
      assert.equal(p.rank,f%10===0?'mvp':f%5===0?'mini':'normal');
      if(last[p.rank])assert.ok(last[p.rank].hp<p.hp&&last[p.rank].attack<p.attack);
      last[p.rank]=p;
      assert.equal(p.waves.flat().filter(u=>u.group==='boss').length,Number(f%5===0));
      for(const wave of p.waves){
        const used=new Set();
        for(const {kind,group,socket} of wave){
          const mob=MONSTERS[kind];
          assert.ok(mob?.sprite);
          const pos=group==='boss'?a.boss:a[group][socket];
          assert.ok(pos&&!used.has(pos));used.add(pos);
          if(group==='boss'&&p.rank==='mvp'){
            assert.ok(mob.mvp||field.has(kind));bosses.add(kind);
          }else{
            assert.ok(PLACED_MONSTERS.includes(kind)&&!mob.mvp&&!field.has(kind));
            assert.equal(Boolean(mob.miniBoss),group==='boss');
            if(mob.miniBoss)minis.add(kind);
          }
        }
      }
    }
  }
  assert.equal(minis.size,10);assert.equal(bosses.size,14);assert.equal(rooms.size,5);
  assert.equal(planFloor(100).boss,'thanatos');
  assert.equal(planFloor(100).level,150);
});

test('five-floor restarts, completion and invalid inputs',()=>{
  assert.deepEqual([0,4,5,25,26,27,99,100].map(f=>resumeFloor(f)),[1,1,6,26,26,26,96,null]);
  assert.equal(resumeFloor(100,'endless'),101);
  assert.equal(planFloor(10001,'endless').floor,10001);
  for(const bad of [0,1.5,-1,101,Infinity,NaN])assert.throws(()=>planFloor(bad),RangeError);
  assert.throws(()=>planFloor(1,'challenge'),RangeError);
  assert.throws(()=>resumeFloor(-1),RangeError);
});

test('first-clear budgets and repeatable material proposals stay separate',()=>{
  function sum(n,mode){
    const t={dust:0,ore:0,zeny:0};
    for(let f=1;f<=n;f++){
      const reward=planFloor(f,mode).reward;
      for(const key in t)t[key]+=reward[key];
    }
    return t;
  }
  assert.deepEqual(sum(100,'regular'),{dust:510,ore:90,zeny:2070000});
  assert.deepEqual(sum(10,'endless'),{dust:15,ore:1,zeny:0});
});

test('perspective camera and inverse picking agree on all floor anchors at orbit limits',async()=>{
  const {towerCamera}=await import('../src/challenger-tower/camera.js');
  for(const yaw of [-40,-16,0,40])for(const pitch of [24,36,54])for(const zoom of [.8,1,1.65]){
    const camera=towerCamera({yaw,pitch,zoom});
    const anchors=towerLayout('vesper').anchors;
    for(const unit of Object.values(anchors).flat()){
      const {x,y,k}=camera.project(unit);
      const pick=camera.pick(x,y);
      assert.ok(k>0&&Math.hypot(pick.x-unit.x,pick.y-unit.y)<1e-8);
    }
    const base=camera.project(anchors.gate);
    assert.ok(camera.project(anchors.gate,100).y<base.y);
    assert.ok(camera.project(anchors.entry).k>base.k);
  }
});

test('all five chambers build indexed, textured architecture above and below the fight plane',async()=>{
  const {buildChamber}=await import('../src/challenger-tower/chambers.js');
  const {stride}=await import('../src/challenger-tower/geometry.js');
  for(const id in halls){
    const {vertices,indices,lights}=buildChamber(id);
    assert.equal(lights.length,6);
    assert.equal(indices.length%3,0);
    assert.equal(vertices.length%stride,0);
    assert.ok(vertices.every(Number.isFinite));
    assert.ok(indices.every(i=>i<vertices.length/stride));
    let low=0,high=0,turns=false;
    for(let i=0;i<vertices.length;i+=stride){
      low=Math.min(low,vertices[i+2]);high=Math.max(high,vertices[i+2]);
      if(vertices[i+15])turns=true;
    }
    assert.ok(low< -300&&high>300);
    assert.equal(turns,['forge','orrery','crown'].includes(id));
  }
});

test('only Regular MVP floors propose normal-table drops; Endless keeps Dust but no MVP drop rolls',()=>{
  for(let floor=1;floor<=200;floor++) {
    const endless=planFloor(floor,'endless');
    assert.equal(endless.mvpDropPolicy,'none');
    assert.ok(endless.reward.dust>0);
    if(floor<=100){
      const regular=planFloor(floor,'regular');
      assert.equal(regular.mvpDropPolicy,floor%10===0?'normal-table':'none');
    }
  }
});

test('weekly roster rotates every floor deterministically without changing floor budgets',async()=>{
  const {towerWeek}=await import('../src/challenger-tower/plan.js');
  const before=Date.parse('2026-12-13T15:59:59.999Z'),after=Date.parse('2026-12-13T16:00:00.000Z');
  assert.equal(towerWeek(after),towerWeek(before)+1);
  assert.equal(towerWeek(after+6*86400000),towerWeek(after));
  assert.throws(()=>towerWeek(NaN),RangeError);
  for(const mode of ['regular','endless'])for(let week=0;week<14;week++)for(let floor=1;floor<=100;floor++){
    const a=planFloor(floor,mode,week),b=planFloor(floor,mode,week+1);
    assert.deepEqual(planFloor(floor,mode,week),a);
    assert.equal(a.hp,b.hp);assert.equal(a.attack,b.attack);assert.equal(a.level,b.level);
    assert.equal(a.rank,b.rank);assert.equal(a.hall,b.hall);assert.deepEqual(a.reward,b.reward);
    const first=a.waves.flat(),second=b.waves.flat();
    assert.equal(first.length,second.length);
    first.forEach((unit,i)=>assert.notEqual(unit.kind,second[i].kind));
  }
  assert.throws(()=>planFloor(1,'regular',1.5),RangeError);
});
