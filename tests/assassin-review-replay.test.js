import test from 'node:test';
import assert from 'node:assert/strict';
import {SOUL_DESTROYER_TRAVEL} from '../src/ro-assassin-vfx.js';
import {createCombatReplay} from '../src/skill-review-combat.js';

for(const id of ['grimtooth','soul_destroyer']){
  test(`${id} builds opposite paths from a real landed cast`,()=>{
    const right=createCombatReplay(id);
    const left=createCombatReplay(id,undefined,{reverseAim:true});
    assert.ok(right.damage>0);
    assert.equal(right.damage,left.damage);
    for(const [r,sign,direction] of [[right,1,6],[left,-1,2]]){
      assert.equal(r.direction,direction);
      const cue=r.events.find(e=>e.sound===id)?.nativeFx;
      assert.ok(cue?.from,'native cue must carry caster launch point');
      assert.equal(Math.sign(cue.x-cue.from.x),sign);
      assert.deepEqual(r.worldToStage(cue.from),r.casterPoint);
      assert.deepEqual(r.worldToStage(cue),r.targetPoint);
      if(id==='soul_destroyer'){
        const float=r.events.find(e=>e.kind==='skill-hit'||e.kind==='skill-critical');
        assert.equal(float.delay,SOUL_DESTROYER_TRAVEL);
        assert.ok(r.damage>0&&r.sceneAt(0).effects.some(e=>e.id===float.id));
      }
    }
  });
}

test('the Assassin Cross cast anchors its art on the caster, not the monster',()=>{
  const r=createCombatReplay('meteor_assault_cross');
  assert.ok(r.damage>0);
  const cue=r.events.find(e=>e.sound==='meteor_assault_cross')?.nativeFx;
  assert.ok(cue);
  assert.deepEqual(r.worldToStage(cue),r.casterPoint);
  assert.notDeepEqual(r.casterPoint,r.targetPoint);
});
