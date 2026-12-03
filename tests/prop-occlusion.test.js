import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {actorOcclusionRect, foregroundOpacity, stepForegroundOpacity} from '../src/prontera-visuals.js';

const rocker=JSON.parse(readFileSync(new URL('../public/assets/index.json',import.meta.url))).monsters[1052];
const tree={x:-100,y:-155,w:65,h:155};

test('a stationary Rocker swing does not change nearby tree opacity',()=>{
  const fromAttackFrame=rocker.actions[16].frames.map(i=>{
    const f=rocker.frames[i];
    return foregroundOpacity(tree,[{x:f.left*1.2,y:f.top*1.2,w:f.width*1.2,h:f.height*1.2}]);
  });
  assert.ok(fromAttackFrame.includes(1)&&fromAttackFrame.includes(.23),'native frames reproduce the old blink');
  assert.equal(foregroundOpacity(tree,[actorOcclusionRect({x:0,y:0},1.2,rocker)]),1);
  assert.equal(foregroundOpacity(tree,[actorOcclusionRect({x:-24,y:0},1.2,rocker)]),.23);
});

test('real occlusion eases in and recovers smoothly',()=>{
  const fading=stepForegroundOpacity(1,.23,1/60);
  assert.ok(fading<1&&fading>.23);
  assert.equal(stepForegroundOpacity(fading,.23,.10),.23);
  const recovering=stepForegroundOpacity(.23,1,1/60);
  assert.ok(recovering>.23&&recovering<1);
  assert.ok(recovering-.23<1-fading);
  assert.equal(stepForegroundOpacity(recovering,1,.24),1);
});
