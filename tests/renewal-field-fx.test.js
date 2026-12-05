import test from 'node:test';
import assert from 'node:assert/strict';
import {createRenewalCombatReplay} from '../src/skill-review-renewal-combat.js';
import {drawFieldRenewalFx,fieldRenewalFrame} from '../src/renewal-field-fx.js';

const project=({x,y})=>({x:x*22,y:y*11});
for(const [id,stage] of [['rl_anti_material_blast','target'],['wl_frost_misty','caster'],['so_cloud_kill','target'],['sre_kaute','target']]){
  test(id+' carries one real cast cue at the right field position',()=>{
    const replay=createRenewalCombatReplay(id);
    const cues=replay.events.filter(e=>e.renewalFxId===id);
    assert.equal(cues.length,1);
    assert.equal(cues[0].sound,id);
    const fx=fieldRenewalFrame(cues[0],project,.64,0,false);
    assert.ok(fx);
    assert.equal(fx.clock,0,'arrival starts on the committed frame');
    if(stage==='caster')assert.deepEqual(fx.path.point,fx.path.from);
    else assert.ok(Math.hypot(fx.path.point.x,fx.path.point.y)>10);
    const reduced=fieldRenewalFrame(cues[0],project,.64,.05,true);
    assert.equal(reduced.clock,.05);
    assert.equal(reduced.lead,0);
  });
}
test('invalid and preview-only strings are not scheduled as battlefield effects',()=>{
  assert.equal(fieldRenewalFrame({renewalFxId:'invalid'},project,.64,0),null);
  assert.equal(fieldRenewalFrame({kind:'hit',fx:'bolt'},project,.64,0),null);
});


test('instant delivery cues and real damage/resupply share the field clock',()=>{
  for(const id of ['so_cloud_kill','rl_anti_material_blast','sl_esma','sre_kaute']){
    const replay=createRenewalCombatReplay(id);
    const cue=replay.events.find(e=>e.renewalFxId===id);
    const first=replay.events.find(e=>e.kind==='skill-hit'||e.kind==='heal');
    assert.equal(cue.at,first.at,id);
    const frame=fieldRenewalFrame(cue,replay.worldToStage,.64,0);
    assert.equal(frame.clock,0,id);
    assert.ok(frame.lead>0,id);
  }
});

test('an unavailable field atlas retries once after a cooldown without dropping fallback',async()=>{
  const cue=createRenewalCombatReplay('sre_soul_collection').events.find(e=>e.renewalFxId==='sre_soul_collection');
  const frame=fieldRenewalFrame(cue,project,.64,.80);
  let attempts=0,images=0;
  const load=()=>++attempts===1?Promise.resolve(null):Promise.resolve({width:768,height:768});
  const ctx=new Proxy({globalAlpha:1},{get:(o,k)=>k in o?o[k]:k==='drawImage'?()=>images++:()=>{}});
  const draw=now=>drawFieldRenewalFx(ctx,frame,load,now);
  assert.equal(draw(50),false);
  assert.equal(draw(51),false);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(attempts,1,'coalesces calls while loading');
  assert.equal(draw(100),false);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(attempts,1,'does not retry every render frame');
  assert.equal(draw(2551),false);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(attempts,2);
  assert.equal(draw(2552),true);
  assert.equal(images,1);
});
