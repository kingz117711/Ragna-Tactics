import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCards,buildsFor} from '../src/skills-ui.js';
import {playerBuildGuide} from '../src/build-guides.js';

test('Priest has caster, healer, and mace paths with different player guidance',()=>{
  const variants=buildsFor('archBishop');
  const g=id=>playerBuildGuide('archBishop',variants.find(v=>v.id===id));
  assert.match(g('ab-exorcist').gear,/MATK/);
  assert.match(g('ab-covenant').approach,/Praefatio/);
  assert.match(g('ab-duple').gear,/Mace/);
  assert.ok(g('ab-duple').buffs.includes('Duple Light'));
  const html=buildCards('archBishop');
  assert.match(html,/<\/article>\s*<details class="build-guide-details">/);
  assert.match(html,/Attack priority/);
  assert.match(g('ab-exorcist').gearProgression,/Spellweave/);
  assert.match(g('ab-covenant').gearProgression,/Dawnkeeper/);
  assert.match(g('ab-duple').gearProgression,/Ironwind/);
});

test('Tetra training and Auto-Buff advice is built from real skill rows',()=>{
  const v=buildsFor('warlock').find(b=>b.id==='wl-tetra'),g=playerBuildGuide('warlock',v);
  assert.equal(g.buffs.length,4);
  assert.ok(g.rotation.includes('Tetra Vortex'));
  const index=id=>g.training.findIndex(v=>v.id===id);
  assert.ok(index('wl_summon_water_ball')>=0&&index('wl_summon_water_ball')<index('wl_tetra_vortex'));
  assert.ok(index('wl_jack_frost')>=0&&index('wl_jack_frost')<index('wl_tetra_vortex'));
  assert.equal(g.training[index('wl_jack_frost')].rank,5);
});

test('performer guide gives the correct alternate prerequisite for the selected class',()=>{
  const b={id:'performer-demo',skills:['reverberation']};
  const g=playerBuildGuide('wanderer',b);
  assert.ok(g.training.some(x=>x.id==='ugly_dance'&&x.rank===5));
  assert.ok(!g.training.some(x=>x.id==='dissonance'));
});
