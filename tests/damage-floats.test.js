import test from 'node:test';
import assert from 'node:assert/strict';
import { damageFloatPose, drawDamageFloat, isDamageFloat } from '../src/damage-floats.js';

const p = { x: 320, y: 260 };
const evt = (kind, text = '4800') => ({ kind, id: 493, text });
const recorder = () => {
  let path = [];
  const events = [];
  const ctx = {
    events, globalAlpha: 1, save(){}, restore(){}, translate(){}, scale(){},
    beginPath(){path = [];}, moveTo(x,y){path.push([x,y]);}, lineTo(x,y){path.push([x,y]);}, closePath(){},
    ellipse(){path.push([]);},
    measureText(text){return {width: text.length*18};},
    createLinearGradient(){return {colorStops: [], addColorStop(t,c){this.colorStops.push([t,c]);}};},
    fill(){events.push(['shape', this.fillStyle, path]);},
    stroke(){events.push(['stroke',this.strokeStyle,path]);},
    strokeText(text){events.push(['rim',text]);},
    fillText(text){events.push(['digits',text,this.fillStyle]);},
  };
  return ctx;
};

test('only damage text kinds enter the dedicated renderer', () => {
  for (const k of ['hit','skill-hit','critical','skill-critical']) assert.ok(isDamageFloat(k));
  for (const k of ['incoming','heal','skill','cast','fx','boss-hit','toString']) assert.ok(!isDamageFloat(k));
});

test('warm autos and cyan skill criticals use distinct chip-free layered bursts', () => {
  const expected = [['critical','#a01608','#ffcf4d','#fff3c8','#fff3b0',9],['skill-critical','#16324f','#4fd8ff','#eaffff','#eafaff',8]];
  for (const [kind,outer,inner,core,top,lines] of expected) {
    const ctx = recorder();
    drawDamageFloat(ctx,evt(kind),p,.21,1.1,.75,false);
    const fills = ctx.events.filter(e=>e[0]==='shape');
    assert.deepEqual(fills.map(e=>[e[1],e[2].length]),[[outer,24],[inner,16],[core,1]]);
    const strokes = ctx.events.filter(e=>e[0]==='stroke' && typeof e[1]==='object');
    assert.equal(strokes.length,lines);
    const digits = ctx.events.filter(e=>e[0]==='digits');
    assert.equal(digits.length,1);
    assert.equal(digits[0][1],'4800');
    assert.equal(digits[0][2].colorStops[0][1],top);
  }
});

test('burst expands to wide numbers; normal skills stay plain', () => {
  const criticalWidth = text => {
    const ctx = recorder();
    drawDamageFloat(ctx,evt('critical',text),p,.21,1.1,.75,false);
    return Math.max(...ctx.events.find(e=>e[0]==='shape')[2].map(([x])=>Math.abs(x)));
  };
  assert.ok(criticalWidth('1,240,000') > 2 * criticalWidth('800'));
  const ctx = recorder();
  drawDamageFloat(ctx,evt('skill-hit'),p,.21,1.1,.75,false);
  assert.ok(!ctx.events.some(e=>e[0]==='shape'));
  assert.deepEqual(ctx.events.at(-1),['digits','4800','#c9f1ff']);
});

test('motion is held then fades; reduced motion leaves a recognizable static burst', () => {
  assert.equal(damageFloatPose(evt('critical'),p,.7,1,.5,false).opacity,1);
  assert.ok(Math.abs(damageFloatPose(evt('critical'),p,.9,1,.5,false).opacity-.4)<1e-12);
  const start = damageFloatPose(evt('skill-critical'),p,0,1,.5,true);
  const late = damageFloatPose(evt('skill-critical'),p,.7,1,.5,true);
  assert.deepEqual([start.x,start.y,start.punch],[late.x,late.y,late.punch]);
  const ctx = recorder();
  drawDamageFloat(ctx,evt('skill-critical'),p,.17,1.1,.75,true);
  assert.equal(ctx.events.filter(e=>e[0]==='shape').length,3);
  assert.equal(ctx.events.filter(e=>e[0]==='stroke'&&typeof e[1]==='object').length,0);
});
