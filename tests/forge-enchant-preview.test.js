import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS} from '../src/data.js';
import {enchantOptions,enchantLine} from '../src/gear-enchant-rules.js';
import {forgeEnchantPreview} from '../src/forge-enchant-preview.js';

test('Forge preview separates fixed set effects from applied and proposed ranked enchants',()=>{
  const itemId='jormungand_2020',item=GEAR_ITEMS[itemId];
  const plain={uid:'staff',itemId,refine:20,affixes:[]};
  const normal=enchantOptions(item).map(({id})=>enchantLine(item,id,0));
  const instance={...plain,enchant:{misses:12,applied:{normal,special:{id:'aether_surge',rank:4}},pending:{result:{normal,special:null}}}};
  const c={level:100,job:'warlock',gear:{weapon:instance,garment:{itemId:'dragon_breath_2527'}}};
  const preview=forgeEnchantPreview(c,item,instance);
  assert.equal(preview.chancePercent,5);
  assert.equal(preview.untilGuarantee,38);
  assert.equal(preview.applied.label,'Aether Surge · Rank 4');
  assert.deepEqual(preview.applied.effects,{magicDamagePct:4,matk:12});
  assert.equal(preview.proposed.label,null);
  assert.equal(preview.losesSpecial,true);
  const set=preview.sets.find(s=>s.set.name==='Spellscale');
  assert.equal(set.active,true);
  assert.deepEqual(set.set.bonus,{matkPct:13,magicDamagePct:9});
  assert.equal(forgeEnchantPreview({...c,gear:{weapon:plain}},item,plain).sets.find(s=>s.set.name==='Spellscale').active,false);
});

test('a paused Forge lists the old fixed types and values rather than the mixed pool',()=>{
  const item=GEAR_ITEMS.knife, instance={uid:'paused',refine:0,affixes:[],cards:[]};
  const previous=forgeEnchantPreview(null,item,instance,{legacyPool:true});
  assert.equal(previous.legacyPool,true);
  assert.deepEqual(previous.normal.map(x=>[x.id,x.range]),[['force',[3,8]],['focus',[3,8]],['reserve',[4,12]]]);
  assert.equal(forgeEnchantPreview(null,item,instance).normal.length,9);
});
