import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SKILLS} from '../src/data.js';
import {renewalReviewEntries} from '../src/skill-review-renewal.js';
import {RENEWAL_FX_PICKS} from '../src/skill-review-renewal-picks.js';
import {RENEWAL_BLENDER_FX} from '../src/renewal-blender-fx.js';
import {hasCombatAudio} from '../src/ro-combat-audio.js';

const entries=renewalReviewEntries(SKILLS);
test('every unmatched active Renewal entry has one unique checked-in Blender sheet and audio',()=>{
  const required=entries.filter(({id,match})=>!match&&SKILLS[id].shape!=='passive').map(row=>row.id).sort();
  assert.deepEqual(Object.keys(RENEWAL_BLENDER_FX).sort(),required);
  const names=new Set();
  for(const id of required){
    assert.ok(hasCombatAudio(id),id);
    const {name,seconds,size,stage}=RENEWAL_BLENDER_FX[id];
    assert.ok(!names.has(name),name);names.add(name);
    assert.match(name,/^[a-z0-9_-]+$/);
    assert.ok(seconds>0&&seconds<2&&size>0&&size<=320,id);
    assert.ok(['caster','target','line'].includes(stage),id);
    const sheet=readFileSync(new URL('../public/assets/renewal-blender/'+name+'.webp',import.meta.url));
    assert.equal(sheet.toString('ascii',8,12),'WEBP');
    assert.ok(sheet.length<200000,id);
  }
});
test('submitted visual choices preserve the 37 verified donor identities and five Tactics choices',()=>{
  const byId=new Map(entries.map(row=>[row.id,row]));
  const selected=Object.entries(RENEWAL_FX_PICKS);
  assert.equal(selected.length,42);
  assert.equal(selected.filter(([,side])=>side==='ragna').length,5);
  for(const [id,side] of selected){
    assert.ok(byId.has(id),id);
    if(side==='prontera')assert.ok(byId.get(id).match,id);
  }
  for(const [id,label] of [['rg_banishing_point','Vanishing Point'],['unlimit','Unlimit'],['gloomy_day','Gloomy Shyness']])
    assert.equal(byId.get(id).match?.name,label);
});
