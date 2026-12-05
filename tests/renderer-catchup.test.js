import assert from 'node:assert/strict';
import test from 'node:test';
import {Renderer} from '../src/renderer.js';

function fakeRenderer(followId) {
  return {mapId:'meadow', followId, camera:{x:4,y:8,zoom:1.4}, animations:new Map([['old', {}]]),
    previousFrame:{time:1}, orderMarks:[{}], shake:2,
    surface(x,y) { return {x:x*3,y:y*2}; }, clampCamera(){ this.clamped=true; }};
}

test('catch-up resets visual history, not user zoom, and recenters an active follow target before reveal',()=>{
  const renderer=fakeRenderer('c1');
  Renderer.prototype.resetAfterCatchup.call(renderer,{characters:[{id:'c1',mapId:'meadow',x:10,y:12}]});
  assert.equal(renderer.previousFrame,null);
  assert.equal(renderer.animations.size,0);
  assert.equal(renderer.orderMarks.length,0);
  assert.equal(renderer.shake,0);
  assert.deepEqual(renderer.camera,{x:30,y:24,zoom:1.4});
  assert.equal(renderer.followId,'c1');
  assert.equal(renderer.clamped,true);
});

test('catch-up retains manual camera and follow targets outside the visible field',()=>{
  for(const follow of [null,'c1']) {
    const renderer=fakeRenderer(follow);
    Renderer.prototype.resetAfterCatchup.call(renderer,{characters:[{id:'c1',mapId:'payon',x:10,y:12}]});
    assert.deepEqual(renderer.camera,{x:4,y:8,zoom:1.4});
    assert.equal(renderer.followId,follow);
    assert.equal(renderer.clamped,undefined);
  }
});
