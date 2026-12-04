import test from 'node:test';
import assert from 'node:assert/strict';
import {FALCON_FLIGHT_ID,falconMastered,falconCastCue,falconPose} from '../src/hunter-companion.js';

const from={id:8,x:5,y:6,direction:0,job:'hunter',skills:{falconry_mastery:1}};
const to={x:14,y:9};
const screen=p=>({x:p.x*8,y:p.y*10});
test('carrier is mastery gated; only native falcon attacks request a flight',()=>{
  assert.equal(falconMastered(from),true);
  assert.equal(falconMastered({...from,job:'sniper'}),true);
  assert.equal(falconMastered({...from,job:'archer'}),false);
  assert.equal(falconMastered({...from,skills:{}}),false);
  assert.equal(falconCastCue('double_strafe',from,to),null);
  assert.equal(falconCastCue('blitz_beat',{...from,skills:{}},to),null);
  assert.equal(falconCastCue('blitz_beat',from,to).id,FALCON_FLIGHT_ID);
});
test('flight contacts its target, flies past it, and returns to a moved master',()=>{
  const cue=falconCastCue('blitz_beat',from,to);
  const moved=screen({x:11,y:9});
  const at=(time,reduced=false)=>falconPose(cue,time,moved,0,screen,1,reduced);
  assert.equal(at(0).action,'glide');
  assert.deepEqual([at(cue.impact).x,at(cue.impact).y],[112,61]);
  assert.ok(at(cue.overshoot).x>112);
  assert.equal(at(cue.impact/2,true).action,'idle');
  assert.equal(at(cue.impact,true).action,'glide');
  assert.deepEqual(at(cue.duration),{x:53,y:-14,action:'idle',direction:0});
  assert.ok(Math.abs(at(cue.duration-1e-6).x-53)<.01);
});
