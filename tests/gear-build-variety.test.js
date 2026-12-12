import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS,SKILLS} from '../src/data.js';
import {character,stats} from '../src/sim.js';
import {gearTrait,attackTraitPct,traitText} from '../src/gear-traits.js';
import {enchantFocuses,focusedDraws,beginPaidEnchant,settlePaidEnchant,validEnchantLines} from '../src/gear-enchant-rules.js';
import {validGearEnchantSave,appliedEnchantStats} from '../src/gear-enchant-save.js';

const copy=itemId=>({itemId,uid:itemId,refine:0,affixes:[],cards:[]});
const wearer=(job,gear)=>({...character('fixture','Test'),job,level:150,gear});
test('each item offers multiple complete focuses and valid saved rolls, including rank 4 pity',()=>{
  for(const [id,item] of Object.entries(GEAR_ITEMS)){
    if(!item.slot.startsWith('accessory')){
      assert.ok(traitText(item,SKILLS),id);
      for(const skill of gearTrait(item).skills)assert.ok(SKILLS[skill]?.name,id+' '+skill);
    }
    const pools=enchantFocuses(item);
    assert.ok(pools.length>=2,id);
    for(const pool of pools){
      assert.equal(new Set(pool.normal.map(o=>o.stat)).size,6,id);
      assert.equal(pool.specials.length,2,id);
      const draws=focusedDraws(item,pool.id,[.99,.99,.99,0,.5,.99,.99,.99,.99]);
      const paid=beginPaidEnchant(item,{dust:25,misses:49,sequence:49,applied:null,version:1},{expectedSequence:49,cost:25,draws});
      assert.equal(paid.dust,0);
      const {dust,...stored}=settlePaidEnchant(item,paid,{expectedSequence:50,accept:true});
      assert.equal(stored.applied.special.rank,4);
      assert.equal(stored.applied.special.id,pool.specials[1].id);
      assert.ok(validGearEnchantSave(item,stored),id);
      assert.ok(Object.keys(appliedEnchantStats(item,{...copy(id),enchant:stored})).length>=3);
    }
  }
});
test('no duplicated lines, illegal pools or cross-slot stats',()=>{
  const weapon=GEAR_ITEMS.armory_weapon_katar_150;
  assert.equal(validEnchantLines(weapon,[{id:'precision',value:2},{id:'hunt',value:2},{id:'duel',value:2}]),false);
  assert.equal(focusedDraws(weapon,'guard',Array(9).fill(0)),null);
  const a=focusedDraws(weapon,'duelist',Array(9).fill(0));
  const b=focusedDraws(weapon,'duelist',Array(9).fill(.99));
  assert.equal(new Set([...a.normalIds,...b.normalIds]).size,6);
  assert.equal(validEnchantLines(weapon,Array(3).fill({id:'precision',value:2})),false);
  assert.equal(validEnchantLines(weapon,[{id:'ward',value:10},{id:'force',value:20},{id:'reserve',value:26}]),false);
});
test('GX skills, multi-target, basic and boss bonuses follow the attack and respect equipment rules',()=>{
  const weapon=copy('armory_weapon_katar_150');
  const c=wearer('guillotineCross',{weapon,armor:copy('armory_set_150_strike_armor'),garment:copy('armory_set_150_ranged_garment')});
  const st=stats(c);
  assert.equal(attackTraitPct(st,'skill-hit',SKILLS.sonic_blow,false),20);
  assert.equal(attackTraitPct(st,'skill-hit',SKILLS.rolling_cutter,true),17);
  assert.equal(attackTraitPct(st,'skill-hit',SKILLS.rolling_cutter,true,{cardSecondary:true}),0);
  assert.equal(attackTraitPct(st,'hit',null,true,{playerTempo:false}),0);
  assert.equal(attackTraitPct(st,'critical',null,false),0);
  assert.equal(stats({...c,level:149}).signature,null);
  assert.equal(stats({...c,job:'mage'}).signature,null);
  const dual=stats(wearer('guillotineCross',{weapon:copy('armory_weapon_dagger_150'),offhand:copy('armory_weapon_dagger_140')}));
  assert.equal(dual.basicPct,9);
});
test('role armor creates different combat outcomes without changing base stats',()=>{
  const c=wearer('archBishop',{}),bare=stats(c);
  for(const [role,key] of Object.entries({support:'healingMultiplier',strike:'strikePct',critical:'criticalHitMultiplier',guard:'hp',arcane:'magicDamageMultiplier'})){
    const st=stats({...c,gear:{armor:copy('armory_set_150_'+role+'_armor')}});
    assert.ok(st[key]>bare[key],role);
  }
  const archer=wearer('ranger',{weapon:copy('armory_weapon_bow_150'),armor:copy('armory_set_150_ranged_armor')});
  assert.equal(stats(archer).enchantPhysicalDamagePct,11);
});
