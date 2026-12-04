import test from 'node:test';
import assert from 'node:assert/strict';
import {RoSkillVfx,nativeFxCue} from '../src/ro-skill-vfx.js';
import {createCombatReplay} from '../src/skill-review-combat.js';
import {reviewSkill} from '../src/skill-review-data.js';
import {COUNTER_KICK_FX,COUNTER_KICK_FLOOR,COUNTER_KICK_UPPER,FOCUSED_ARROW_PREP,FOCUSED_ARROW_TRAVEL,
  drawCounterKickFloor,drawCounterKickUpper} from '../src/source-timed-fx.js';

function auditContext(){
  const calls=[],record=method=>(...args)=>calls.push([method,...args]);
  const gradient=()=>({addColorStop:record('stop')});
  const methods=['translate','scale','rotate','save','restore','fillRect','beginPath','ellipse','arc','stroke',
    'moveTo','lineTo','bezierCurveTo','closePath','fill'];
  return {calls,ctx:{...Object.fromEntries(methods.map(k=>[k,record(k)])),createLinearGradient:gradient,createRadialGradient:gradient}};
}

test('Focused Arrow paints its procedural ring only at the caster before loading the arrow trajectory',()=>{
  const archer={x:130,y:150},target={x:415,y:204};
  const cue=nativeFxCue('focused_arrow_strike',archer,target),paint=new RoSkillVfx();
  assert.deepEqual(cue.from,archer);assert.deepEqual({x:cue.x,y:cue.y},target);
  const {ctx,calls}=auditContext(),blits=[];
  paint.layer=(ctx,book,frame,x,y)=>{blits.push({book,x,y});return true;};
  assert.ok(paint.draw(ctx,'focused_arrow_strike',cue,.08,.42,false,42,1,cue.from));
  assert.deepEqual(calls.find(c=>c[0]==='translate'),['translate',archer.x,archer.y]);
  assert.equal(blits.length,0,'no arrow during ring window');
  calls.length=0;
  assert.ok(paint.draw(ctx,'focused_arrow_strike',cue,.24,.42,false,42,1,cue.from));
  assert.equal(blits[0].book,'classic-arrow');
  assert.ok(blits[0].x>archer.x&&blits[0].x<target.x);
  assert.ok(!calls.some(c=>c[0]==='stop'));
  blits.length=0;
  assert.equal(paint.draw(ctx,'focused_arrow_strike',cue,.24,.42,true,42,1,cue.from),false);
  assert.ok(paint.draw(ctx,'focused_arrow_strike',cue,.38,.42,true,42,1,cue.from));
  assert.deepEqual(blits.map(v=>v.book),['classic-lens']);
});

test('Counter Kick keeps original floor and upper lifetimes, with independent paired crescents',()=>{
  const {ctx,calls}=auditContext(),p={x:225,y:149};
  assert.equal(drawCounterKickFloor(ctx,p,COUNTER_KICK_FLOOR,1),false);
  assert.equal(drawCounterKickUpper(ctx,p,COUNTER_KICK_UPPER,1),false);
  assert.equal(calls.length,0);
  assert.ok(drawCounterKickFloor(ctx,p,.10,1));
  assert.equal(calls.filter(c=>c[0]==='ellipse').length,4);
  calls.length=0;
  assert.ok(drawCounterKickUpper(ctx,p,.31,1));
  assert.equal(calls.filter(c=>c[0]==='bezierCurveTo').length,4,'two independent crescents with two edges each');
});

test('real casts keep the original arrow and switch Counter Kick to the procedural adaptation',()=>{
  const a=createCombatReplay('focused_arrow_strike');
  const hit=a.events.find(e=>e.kind==='skill-hit'||e.kind==='skill-critical');
  assert.ok(a.damage>0);
  assert.equal(hit.at,FOCUSED_ARROW_PREP+FOCUSED_ARROW_TRAVEL);
  assert.ok(a.events.some(e=>e.nativeFx?.id==='focused_arrow_strike'&&e.nativeFx.from));
  const b=createCombatReplay('tk_counter'),cast=b.events.find(e=>e.sound==='tk_counter');
  assert.ok(b.damage>0);
  assert.equal(cast.fx,COUNTER_KICK_FX);
  assert.equal(cast.nativeFx,undefined);
  assert.deepEqual(b.worldToStage(cast),b.targetPoint);
  assert.match(reviewSkill('focused_arrow_strike').note,/procedural art/);
  assert.equal(reviewSkill('tk_counter').visual,'fallback');
  assert.match(reviewSkill('tk_counter').note,/No original animation or bitmap/);
});
