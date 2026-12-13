import test from 'node:test';
import assert from 'node:assert/strict';
import {createBossWarning, inBossWarning, bossWarningPaths, newBossPatternState, stepBossPattern} from '../src/challenger-tower/boss-patterns.js';

const boss=(kind,hp=100)=>({kind,x:0,y:0,hp,towerMaxHp:100});
const targets=[{id:'c1',x:0,y:8,hp:100},{id:'c2',x:2,y:8,hp:100}];
const warning=(kind,sequence=0,hp=100,lastType)=>createBossWarning(boss(kind,hp),targets,{sequence,lastType});

test('all MVPs receive their designed warning shape',()=>{
  for(const [kind,type] of Object.entries({goldenThiefBugBoss:'burst',drake:'lane',osirisBoss:'ring',orcLordBoss:'lane',darkLord:'burst',ifrit:'stack',detaleBoss:'cone',gloomUnderNight:'ring',eremesMvp:'pursuit',baphomet:'ring',pharaohBoss:'lane',eddgaBoss:'burst',phreeoni:'cone'})) {
    const w=warning(kind);
    assert.equal(w.type,type);
    assert.equal(w.total,3);
    assert.ok(bossWarningPaths(w).every(path=>path.length>=3 && path.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))));
  }
});

test('lane, cone, ring, burst and stack hit tests match their geometry',()=>{
  const lane=warning('drake');
  assert.equal(inBossWarning(lane,{x:2,y:10}),true);
  assert.equal(inBossWarning(lane,{x:4,y:10}),false);
  assert.equal(inBossWarning(lane,{x:0,y:-1}),false);
  const cone=warning('detaleBoss');
  assert.equal(inBossWarning(cone,{x:3,y:10}),true);
  assert.equal(inBossWarning(cone,{x:8,y:10}),false);
  const ring=warning('osirisBoss');
  assert.equal(inBossWarning(ring,{x:0,y:0}),false);
  assert.equal(inBossWarning(ring,{x:0,y:7}),true);
  assert.equal(inBossWarning(ring,{x:0,y:11}),false);
  assert.equal(bossWarningPaths(ring).length,2);
  const stack=warning('ifrit');
  assert.equal(inBossWarning(stack,targets[0]),true);
  assert.equal(inBossWarning(stack,{x:20,y:20}),false);
});

test('Thanatos phase changes use non-overlapping lane, ring and stack warnings',()=>{
  assert.equal(warning('thanatos',1,80).type,'lane');
  assert.equal(warning('thanatos',1,60,'lane').type,'ring');
  assert.equal(warning('thanatos',2,60,'ring').type,'lane');
  assert.equal(warning('thanatos',1,30,'lane').type,'ring');
  assert.equal(warning('thanatos',2,30,'ring').type,'stack');
  assert.equal(warning('thanatos',3,30,'stack').type,'lane');
});

test('warning lasts three seconds, resolves once, then provides regroup time',()=>{
  const b=boss('ifrit');let state=newBossPatternState();
  state=stepBossPattern(state,b,targets,5.9);assert.equal(state.warning,null);
  state=stepBossPattern(state,b,targets,.1);assert.equal(state.warning.type,'stack');
  state=stepBossPattern(state,b,targets,2.99);assert.ok(state.warning);
  state=stepBossPattern(state,b,targets,.01);
  assert.deepEqual(state.resolved,{type:'stack',victims:['c1','c2']});
  state=stepBossPattern(state,b,targets,1.99);assert.equal(state.warning,null);assert.equal(state.resolved,undefined);
  state=stepBossPattern(state,b,targets,.01);assert.ok(state.warning);
  state=stepBossPattern(state,{...b,hp:0},targets,.1);assert.equal(state.warning,null);
});

test('pursuit follows its marked target while other warnings stay fixed',()=>{
  let state={timer:0,sequence:0,warning:warning('eremesMvp')};
  const moving=[{...targets[0],x:7,y:9},targets[1]];
  state=stepBossPattern(state,boss('eremesMvp'),moving,.1);
  assert.deepEqual(state.warning.center,{x:7,y:9});
  state={timer:0,sequence:0,warning:warning('goldenThiefBugBoss')};
  state=stepBossPattern(state,boss('goldenThiefBugBoss'),moving,.1);
  assert.deepEqual(state.warning.center,{x:0,y:8});
});

test('native orthographic chamber projection agrees with the main field and ground picking',async()=>{
  const {towerCamera}=await import('../src/challenger-tower/camera.js');
  const {toPlan}=await import('../src/challenger-tower/layout.js');
  const camera=towerCamera({yaw:0,pitch:30,zoom:1/.84,distance:1e9});
  for(const point of [{x:0,y:0},{x:12,y:-8},{x:-18,y:15}]){
    const [u,v]=toPlan(point),p=camera.project(point),picked=camera.pick(p.x,p.y);
    assert.ok(Math.abs(p.x-800-u)<.001);assert.ok(Math.abs(p.y-camera.cy-v/2)<.001);
    assert.ok(Math.abs(picked.x-point.x)<1e-7&&Math.abs(picked.y-point.y)<1e-7);
  }
});
