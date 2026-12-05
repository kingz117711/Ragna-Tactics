import test from 'node:test';
import assert from 'node:assert/strict';
import {APPROVED_PRONTERA_FX,approvedPronteraFx} from '../src/prontera-fx-selections.js';
import {SELECTED_FX} from '../src/skill-review-preset.js';
import {RENEWAL_FX_PICKS} from '../src/skill-review-renewal-picks.js';
import {RENEWAL_BLENDER_FX} from '../src/renewal-blender-fx.js';
import {createCombatReplay} from '../src/skill-review-combat.js';
import {pronteraFieldFrame} from '../src/prontera-field-fx.js';

test('production selects exactly the 83 approved Grind choices and no preserved cue',()=>{
  const all={...SELECTED_FX,...RENEWAL_FX_PICKS};
  assert.equal(Object.keys(APPROVED_PRONTERA_FX).length,83);
  for(const [id,choice] of Object.entries(all))assert.equal(Boolean(approvedPronteraFx(id)),choice==='prontera',id);
  for(const id of Object.keys(RENEWAL_BLENDER_FX))assert.equal(approvedPronteraFx(id),null,id);
});

test('real standard and Renewal casts carry an exact visual cue without extra damage or sound',()=>{
  for(const id of ['sonic_blow','so_earth_grave','wl_crimson_rock','wl_jack_frost','aimed_bolt']){
    const replay=createCombatReplay(id);
    const cues=replay.events.filter(e=>e.pronteraFxId===id);
    assert.equal(cues.length,1,id);
    const cue=cues[0];assert.equal(cue.kind,'skill');
    const frame=pronteraFieldFrame(cue,replay.worldToStage,0,.64,false);
    assert.equal(frame.donor,APPROVED_PRONTERA_FX[id],id);
    assert.ok(replay.events.some(e=>e.kind==='skill-hit'),id);
    if(frame.anchor==='target')assert.notDeepEqual(frame.from,frame.to,id);
  }
  const frost=createCombatReplay('wl_frost_misty');
  assert.ok(frost.events.some(e=>e.renewalFxId==='wl_frost_misty'));
  assert.ok(frost.events.every(e=>!e.pronteraFxId));
});
