import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS,SKILLS} from '../src/data.js';
import {character,stats} from '../src/sim.js';
import {gearTrait,attackTraitPct,traitText} from '../src/gear-traits.js';
import {normalEnchantOptions,advancedEnchantOptions,forgeDraws,beginPaidEnchant,settlePaidEnchant,validEnchantLines,needsMixedEnchantReader} from '../src/gear-enchant-rules.js';
import {validGearEnchantSave,appliedEnchantStats} from '../src/gear-enchant-save.js';

const copy=itemId=>({itemId,uid:itemId,refine:0,affixes:[],cards:[]});
const wearer=(job,gear)=>({...character('fixture','Test'),job,level:150,gear});
test('each item offers one normal pool and valid saved rolls, including rank 4 pity',()=>{
  for(const [id,item] of Object.entries(GEAR_ITEMS)){
    if(!item.slot.startsWith('accessory')){
      assert.ok(traitText(item,SKILLS),id);
      for(const skill of gearTrait(item).skills)assert.ok(SKILLS[skill]?.name,id+' '+skill);
    }
    const normal=normalEnchantOptions(item),specials=advancedEnchantOptions(item);
    assert.deepEqual(normal.map(o=>o.stat),['str','agi','vit','int','dex','luk','atk','matk','def'],id);
    assert.ok(specials.length>=2,id);
    const draws=forgeDraws(item,[.99,.99,.99,0,.5,.99,.99,.99,.99]);
    const paid=beginPaidEnchant(item,{dust:25,misses:49,sequence:49,applied:null,version:1},{expectedSequence:49,cost:25,draws});
    assert.equal(paid.dust,0);
    const {dust,...stored}=settlePaidEnchant(item,paid,{expectedSequence:50,accept:true});
    assert.equal(stored.applied.special.rank,4);
    assert.equal(stored.applied.special.id,specials.at(-1).id);
    assert.ok(validGearEnchantSave(item,stored),id);
    assert.ok(Object.keys(appliedEnchantStats(item,{...copy(id),enchant:stored})).length>=3);
  }
});
test('no duplicated lines, illegal pools or cross-slot stats',()=>{
  const weapon=GEAR_ITEMS.armory_weapon_katar_150;
  assert.equal(validEnchantLines(weapon,[{id:'precision',value:2},{id:'hunt',value:2},{id:'duel',value:2}]),false);
  assert.equal(forgeDraws(weapon,Array(9).fill(1)),null);
  const a=forgeDraws(weapon,Array(9).fill(0));
  const b=forgeDraws(weapon,Array(9).fill(.99));
  assert.equal(new Set([...a.normalIds,...b.normalIds]).size,6);
  assert.equal(validEnchantLines(weapon,Array(3).fill({id:'precision',value:2})),false);
  assert.equal(validEnchantLines(weapon,[{id:'ward',value:10},{id:'force',value:20},{id:'reserve',value:26}]),false);
});
test('GX skills, multi-target, basic and boss bonuses follow the attack and respect equipment rules',()=>{
  const weapon=copy('armory_weapon_katar_150');
  const c=wearer('guillotineCross',{weapon,armor:copy('armory_set_150_strike_armor'),garment:copy('armory_set_150_ranged_garment')});
  const st=stats(c);
  assert.equal(attackTraitPct(st,'skill-hit',SKILLS.sonic_blow,false),23);
  assert.equal(attackTraitPct(st,'skill-hit',SKILLS.rolling_cutter,true),20);
  assert.equal(attackTraitPct(st,'skill-hit',SKILLS.rolling_cutter,true,{cardSecondary:true}),0);
  assert.equal(attackTraitPct(st,'hit',null,true,{playerTempo:false}),0);
  assert.equal(attackTraitPct(st,'critical',null,false),0);
  assert.equal(stats({...c,level:149}).signature,null);
  assert.equal(stats({...c,job:'mage'}).signature,null);
  const dual=stats(wearer('guillotineCross',{weapon:copy('armory_weapon_dagger_150'),offhand:copy('armory_weapon_dagger_140')}));
  assert.equal(dual.basicPct,20);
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

test('legacy primary-only view preserves its range; percentages stay on line four',()=>{
  const primary=['str','agi','vit','int','dex','luk'];
  assert.ok(advancedEnchantOptions(GEAR_ITEMS.armory_weapon_bow_150).some(o=>o.effectsPerRank.rangedDamagePct));
  assert.ok(advancedEnchantOptions(GEAR_ITEMS.armory_weapon_staff_150).some(o=>o.effectsPerRank.castCutPct));
  for(const [level,min,max] of [[1,2,4],[10,2,4],[30,2,4],[50,3,6],[80,3,6],[100,4,7],[120,5,9],[140,6,10],[150,6,10]]){
    const item=level===1?GEAR_ITEMS.knife:GEAR_ITEMS['armory_weapon_katar_'+level];
    for(const draw of [0,.9999]){
      const draws=forgeDraws(item,[draw,draw,draw,draw,draw,draw,.9,.4,.3],{mixed:false});
      const paid=beginPaidEnchant(item,{version:1,dust:25,sequence:0,misses:0,applied:null},{expectedSequence:0,cost:25,draws});
      const roll=paid.pending.result;
      assert.equal(roll.special,null);
      assert.equal(new Set(roll.normal.map(o=>o.id)).size,3);
      assert.ok(roll.normal.every(o=>primary.includes(o.id)&&o.value===(draw?max:min)));
    }
  }
});
test('old and focused saves remain readable but mixed historical and new stats are invalid',()=>{
  const item=GEAR_ITEMS.armory_weapon_katar_150;
  const legacy=[{id:'force',value:40},{id:'focus',value:18},{id:'reserve',value:22}];
  const earlier=[{id:'force',value:40},{id:'duel',value:2},{id:'haste',value:3}];
  assert.ok(validGearEnchantSave(item,{version:1,sequence:2,misses:2,applied:{normal:legacy,special:null},
    pending:{sequence:2,guaranteed:false,result:{normal:earlier,special:null}}}));
  assert.equal(validEnchantLines(item,[legacy[0],earlier[1],{id:'str',value:5}]),false);
  assert.ok(validEnchantLines(item,[{id:'str',value:5},{id:'agi',value:4},{id:'precision',value:3}]));
  assert.equal(validEnchantLines(item,[{id:'str',value:8},{id:'agi',value:7},{id:'precision',value:3}]),false);
  assert.equal(validEnchantLines(item,[{id:'str',value:11},{id:'agi',value:7},{id:'luk',value:6}]),false);
});

test('mixed rolls have three distinct flat options; caps do not clip the result',()=>{
  const levels=[[10,[2,4],[4,10],[1,4]],[50,[3,6],[7,17],[2,6]],[100,[4,7],[12,26],[4,10]],[120,[5,9],[17,36],[6,13]],[150,[6,10],[22,48],[9,18]]];
  for(const [level,primary,attack,defense] of levels){
    const item=GEAR_ITEMS['armory_weapon_katar_'+level], opts=normalEnchantOptions(item);
    assert.deepEqual(opts.slice(0,6).map(o=>o.range),Array(6).fill(primary));
    assert.deepEqual(opts.slice(6).map(o=>[o.id,o.range]),[['force',attack],['focus',attack],['guard',defense]]);
    const normalIds=forgeDraws(item,[0,.66,.999,0,0,0,0,0,0]).normalIds;
    assert.deepEqual(normalIds,['str','force','guard']);
    assert.ok(validEnchantLines(item,normalIds.map(id=>({id,value:opts.find(o=>o.id===id).range[1]}))));
  }
  const ids=['armory_weapon_katar_150','armory_set_150_strike_armor','armory_set_150_strike_garment',
    'armory_set_150_strike_footwear','armory_field_150_head','armory_trinket_150_trinket1','armory_trinket_150_trinket2'];
  const slots=['weapon','armor','garment','footwear','head','accessory1','accessory2'];
  const gear=Object.fromEntries(ids.map((id,i)=>[slots[i],{...copy(id),
    enchant:{version:1,sequence:1,misses:1,applied:{normal:[{id:'str',value:10},{id:'force',value:40},{id:'guard',value:15}],special:null},pending:null}}]));
  assert.ok(ids.every(id=>GEAR_ITEMS[id]));
  const c=wearer('guillotineCross',gear), s=stats(c);
  assert.equal(s.roAttributes.str.bonus,70);
  assert.ok(needsMixedEnchantReader({characters:[c]},GEAR_ITEMS));
  assert.ok(s.equipAtk-stats(wearer('guillotineCross',Object.fromEntries(ids.map((id,i)=>[slots[i],copy(id)])))).equipAtk>=280);
});
test('all 22 Armory trinkets grant intrinsic roles while named hunt trinkets keep their identity',()=>{
  const trinkets=Object.entries(GEAR_ITEMS).filter(([id])=>id.startsWith('armory_trinket_'));
  assert.equal(trinkets.length,22);
  for(const [id,item] of trinkets){
    const trait=gearTrait(item);
    assert.ok(item.accessoryRole&&Object.keys(trait.stats).length>=1,id);
    assert.equal(trait.skillPct,0,id);
    assert.ok(traitText(item,SKILLS),id);
  }
  for(const level of [10,30,50,80,100,120,140,150]){
    const a=gearTrait(GEAR_ITEMS['armory_trinket_'+level+'_trinket1']);
    const b=gearTrait(GEAR_ITEMS['armory_trinket_'+level+'_trinket2']);
    assert.notDeepEqual(a.stats,b.stats);
  }
  const c=wearer('warlock',{}), bare=stats(c);
  assert.ok(stats({...c,gear:{accessory1:copy('armory_trinket_150_trinket1')}}).skillDamagePct>bare.skillDamagePct);
  assert.deepEqual(gearTrait(GEAR_ITEMS.critical_ring_2616).stats,{crit:3,critDamagePct:5});
});
