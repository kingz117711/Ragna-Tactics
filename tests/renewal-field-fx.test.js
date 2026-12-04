import test from 'node:test';
import assert from 'node:assert/strict';
import {createRenewalCombatReplay} from '../src/skill-review-renewal-combat.js';
import {fieldRenewalFrame} from '../src/renewal-field-fx.js';

const project=({x,y})=>({x:x*22,y:y*11});
for(const [id,stage] of [['rl_anti_material_blast','target'],['wl_frost_misty','caster'],['so_cloud_kill','target'],['sre_kaute','target']]){
  test(id+' carries one real cast cue at the right field position',()=>{
    const replay=createRenewalCombatReplay(id);
    const cues=replay.events.filter(e=>e.renewalFxId===id);
    assert.equal(cues.length,1);
    assert.equal(cues[0].sound,id);
    const fx=fieldRenewalFrame(cues[0],project,.64,0,false);
    assert.ok(fx);
    if(stage==='caster')assert.deepEqual(fx.path.point,fx.path.from);
    else assert.ok(Math.hypot(fx.path.point.x,fx.path.point.y)>10);
    const reduced=fieldRenewalFrame(cues[0],project,.64,.05,true);
    assert.equal(reduced.clock,.05);
  });
}
test('invalid and preview-only strings are not scheduled as battlefield effects',()=>{
  assert.equal(fieldRenewalFrame({renewalFxId:'invalid'},project,.64,0),null);
  assert.equal(fieldRenewalFrame({kind:'hit',fx:'bolt'},project,.64,0),null);
});
