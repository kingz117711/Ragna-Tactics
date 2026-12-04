import assert from 'node:assert/strict';
import test from 'node:test';
import {RENEWAL_IMPACT_IDS,paintRenewalImpact,renewalImpactLead} from '../src/renewal-impact-router.js';
import {RENEWAL_BLENDER_FX} from '../src/renewal-blender-fx.js';
import {RENEWAL_FX_PICKS} from '../src/skill-review-renewal-picks.js';
import {SKILLS} from '../src/data.js';
import {createRenewalCombatReplay as replaySkill} from '../src/skill-review-renewal-combat.js';

test('all and only unmatched active Blender routes have distinct accent registrations and real cast completion',()=>{
  assert.equal(RENEWAL_IMPACT_IDS.length,36);
  assert.deepEqual([...RENEWAL_IMPACT_IDS].sort(),Object.keys(RENEWAL_BLENDER_FX).sort());
  for(const id of RENEWAL_IMPACT_IDS){
    assert.equal(RENEWAL_FX_PICKS[id],undefined,id);
    assert.notEqual(SKILLS[id].shape,'passive',id);
    const replay=replaySkill(id);
    assert.ok(replay?.events.find(e=>e.kind==='skill'&&e.text===SKILLS[id].name),id);
    if(SKILLS[id].shape==='buff'||SKILLS[id].shape==='summon'||SKILLS[id].shape==='heal')
      assert.equal(replay.damage,0,id);
  }
  assert.match(replaySkill('sre_kaute').summary,/13 actual ally SP restored/);
  assert.match(replaySkill('mado_repair').summary,/actual HP repaired/);
  assert.match(replaySkill('warg_mastery').summary,/actually called/);
});

test('all registered painters draw and clear, respect reduced motion, and restore context',()=>{
  for(const id of RENEWAL_IMPACT_IDS){
    let draws=0,depth=0;
    const ctx=new Proxy({globalAlpha:1},{get(o,k){
      if(k in o)return o[k];
      if(k==='createRadialGradient'||k==='createLinearGradient')return ()=>({addColorStop(){}});
      if(k==='save')return ()=>depth++;
      if(k==='restore')return ()=>depth--;
      if(k==='stroke'||k==='fill'||k==='fillRect')return ()=>draws++;
      return ()=>{};
    }});
    const from={x:100,y:220},to={x:350,y:205},point=RENEWAL_BLENDER_FX[id].stage==='caster'?from:to;
    const pos={point,from,to},lead=renewalImpactLead(id,pos);
    assert.equal(paintRenewalImpact(ctx,id,{...pos,age:.08}), 'impact',id);
    assert.ok(draws>0,id);
    assert.equal(depth,0,id);
    if(lead>0){
      assert.equal(paintRenewalImpact(ctx,id,{...pos,age:-lead/2}), 'delivery',id);
      assert.equal(paintRenewalImpact(ctx,id,{...pos,age:-lead/2,reduced:true}),null,id);
    }
    assert.equal(paintRenewalImpact(ctx,id,{...pos,age:.08,reduced:true}),'impact',id);
    assert.equal(paintRenewalImpact(ctx,id,{...pos,age:3}),null,id);
    assert.equal(depth,0,id);
  }
});
