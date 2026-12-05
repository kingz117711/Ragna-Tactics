import test from 'node:test';
import assert from 'node:assert/strict';
import {drawMageRelease,drawCometReleaseFloor,MAGE_RELEASE_SECONDS} from '../src/mage-release-fx.js';
import {nativeFxCue} from '../src/ro-skill-vfx.js';
import {createCombatReplay} from '../src/skill-review-combat.js';

const fakeCanvas=()=>{
  const calls=[];
  return {calls,ctx:new Proxy({},{
    get:(target,key)=>target[key]??(key==='createRadialGradient'?()=>({addColorStop(){}}):(...args)=>calls.push([key,...args])),
  })};
};
for(const [id,duration] of Object.entries(MAGE_RELEASE_SECONDS)){
  test(id+' release stage is separate from impact and does not extend combat timing',()=>{
    const replay=createCombatReplay(id),fx=replay.events.find(event=>event.nativeFx?.id===id);
    assert.ok(replay.damage>0&&fx?.at===0);
    assert.deepEqual(replay.worldToStage(fx.nativeFx.from),replay.casterPoint);
    assert.deepEqual(replay.worldToStage(fx.nativeFx),replay.targetPoint);
    assert.ok(fx.nativeFx.duration>=duration);
    assert.equal(nativeFxCue(id,{x:1,y:2},{x:3,y:4}).from.y,2);
  });
  test(id+' vector release is bounded and available with reduced motion',()=>{
    for(const reduced of [false,true]){
      const {ctx,calls}=fakeCanvas(),p={x:4,y:37};
      assert.equal(drawMageRelease(ctx,id,p,-.001,1,reduced),false);
      assert.equal(drawMageRelease(ctx,id,p,duration,1,reduced),false);
      assert.equal(drawMageRelease(ctx,id,null,0,1,reduced),false);
      assert.deepEqual(calls,[]);
      assert.equal(drawMageRelease(ctx,id,p,duration/2,1,reduced),true);
      assert.deepEqual(calls[1],['translate',p.x,p.y]);
      assert.equal(calls.filter(([name])=>name==='save').length,calls.filter(([name])=>name==='restore').length);
    }
  });
}

test('Comet ground pass only paints under the release source while active',()=>{
  const {ctx,calls}=fakeCanvas();
  assert.equal(drawCometReleaseFloor(ctx,{x:13,y:24},19/60,1),true);
  assert.deepEqual(calls[1],['translate',13,24]);
  assert.equal(drawCometReleaseFloor(ctx,{x:13,y:24},47/60,1),false);
});
