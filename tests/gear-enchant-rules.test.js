import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS} from '../src/data.js';
import {enchantOptions,enchantLine,validEnchantLines,enchantMaterialYield,FIELD_ENCHANT_YIELD,BALANCED_ENCHANT_DUST_COST,specialEnchantOptions,specialEnchantLabel,specialEnchantEffects,rollEnchantProposal,resolveEnchantProposal,beginPaidEnchant,settlePaidEnchant,SPECIAL_ENCHANT_CHANCE,SPECIAL_ENCHANT_PITY} from '../src/gear-enchant-rules.js';
test('every current gear definition can fill all three distinct enchant lines',()=>{
  for(const [id,item] of Object.entries(GEAR_ITEMS)){
    const options=enchantOptions(item);
    const lines=options.slice(0,3).map(({id})=>enchantLine(item,id,.5));
    assert.ok(validEnchantLines(item,lines),id+' '+item.slot);
  }
});
test('tier depends on equipment level; higher tiers strengthen and widen flat ranges',()=>{
  const bands=[1,50,90,115,140].map(equipLevel=>enchantOptions({slot:'weapon',equipLevel}).find(x=>x.id==='force').range);
  for(let i=1;i<bands.length;i++){
    assert.ok(bands[i][0]>bands[i-1][0]);
    assert.ok(bands[i][1]-bands[i][0]>bands[i-1][1]-bands[i-1][0]);
  }
  const knife={slot:'weapon',equipLevel:1};
  assert.deepEqual(enchantLine(knife,'force',0),{id:'force',value:3});
  assert.deepEqual(enchantLine(knife,'force',1-Number.EPSILON),{id:'force',value:8});
  assert.equal(enchantLine(knife,'force',1),null);
});
test('Razor Focus is a separate fourth line with crit chance and crit damage',()=>{
  const weapon={slot:'weapon',equipLevel:140};
  const sharp={id:'razor_focus',rank:4};
  assert.deepEqual(specialEnchantEffects(weapon,sharp),{crit:4,critDamagePct:4});
  assert.equal(enchantLine(weapon,'razor_focus',.99),null);
  assert.deepEqual(specialEnchantEffects({slot:'shield'},sharp),{});
  assert.deepEqual(specialEnchantEffects(weapon,{...sharp,rank:5}),{});
  assert.deepEqual(specialEnchantOptions(weapon).map(x=>x.name),['Razor Focus','Iron Force','Farshot','Aether Surge']);
  assert.deepEqual(specialEnchantOptions({slot:'armor'}).map(x=>x.name),['Lifebloom','Stoneguard']);
});
test('a fresh roll always has three normal lines and only gains a fourth on the special draw',()=>{
  const item={slot:'weapon',equipLevel:140};
  const input={normalIds:['force','focus','reserve'],normalDraws:[0,.4,.9],specialChance:.02,gateDraw:.019,pickDraw:0,rankDraw:.99};
  const rolled=rollEnchantProposal(item,input);
  assert.equal(rolled.normal.length,3);
  assert.deepEqual(rolled.special,{id:'razor_focus',rank:4});
  const miss=rollEnchantProposal(item,{...input,gateDraw:.02});
  assert.equal(miss.normal.length,3);
  assert.equal(miss.special,null);
  assert.equal(resolveEnchantProposal(item,rolled,miss,false),rolled);
  assert.deepEqual(resolveEnchantProposal(item,rolled,miss,true),miss);
  assert.equal(rolled.special.id,'razor_focus');
  assert.equal(rollEnchantProposal(item,{...input,normalIds:['force','focus','razor_focus']}),null);
});
test('normal mobs can award dust and every rank gives more expected dust',()=>{
  const expected=Object.values(FIELD_ENCHANT_YIELD).map(([rate,qty])=>rate*qty);
  assert.ok(expected.every((x,i)=>x>0&&(!i||x>expected[i-1])));
  assert.deepEqual(['normal','elite','miniboss','mvp'].map(r=>enchantMaterialYield(r,0)),[1,2,4,12]);
  assert.equal(enchantMaterialYield('normal',.02),0);
  assert.equal(enchantMaterialYield('elite',.10),0);
  assert.equal(BALANCED_ENCHANT_DUST_COST,25);
  assert.equal(enchantMaterialYield('__proto__',0),0);
});

const pityItem={slot:'weapon',equipLevel:115};
const missDraw={normalIds:['force','focus','reserve'],normalDraws:[0,.4,.9],gateDraw:.9,pickDraw:0,rankDraw:.99};
const begin=(state,draws=missDraw,overrides={})=>beginPaidEnchant(pityItem,state,{expectedSequence:state.sequence,cost:2,draws,...overrides});
const settle=(state,accept)=>settlePaidEnchant(pityItem,state,{expectedSequence:state.sequence,accept});
test('exactly 49 dry paid attempts then guaranteed random special, even across rejected previews',()=>{
  let state={dust:100,misses:0,sequence:0,applied:null,pending:null};
  for(let i=1;i<SPECIAL_ENCHANT_PITY;i++){
    const attempt=begin(state);
    assert.equal(attempt.dust,100-2*i);
    assert.equal(attempt.misses,i);
    assert.equal(attempt.pending.guaranteed,false);
    assert.equal(attempt.pending.result.special,null);
    state=settle(attempt,false);
    assert.equal(state.misses,i);
    assert.equal(state.applied,null);
  }
  const attempt=begin(state,{...missDraw,pickDraw:.99});
  assert.equal(attempt.pending.guaranteed,true);
  assert.equal(attempt.pending.result.special.id,'aether_surge');
  assert.equal(attempt.misses,0);
  assert.equal(attempt.dust,0);
  assert.equal(settle(attempt,false).misses,0,'pity resets when a special is rolled, even if declined');
});
test('base rate is fixed, early special resets pity and accepted miss removes existing special',()=>{
  assert.equal(SPECIAL_ENCHANT_CHANCE,.05);
  const old={dust:8,misses:18,sequence:0,applied:null,pending:null};
  const paid=begin(old,{...missDraw,gateDraw:SPECIAL_ENCHANT_CHANCE-Number.EPSILON});
  assert.equal(paid.pending.result.special.id,'razor_focus');
  assert.equal(paid.misses,0);
  const equipped=settle(paid,true);
  const miss=begin(equipped,{...missDraw,gateDraw:SPECIAL_ENCHANT_CHANCE});
  assert.equal(settle(miss,true).applied.special,null);
  assert.equal(settle(miss,false).applied.special.id,'razor_focus');
});
test('stale, free, malformed and overlapping attempts cannot spend dust or advance pity',()=>{
  const initial={dust:4,misses:0,sequence:4,applied:null,pending:null};
  assert.equal(begin(initial,missDraw,{cost:0}),null);
  assert.equal(begin(initial,missDraw,{cost:5}),null);
  assert.equal(begin(initial,missDraw,{expectedSequence:3}),null);
  assert.equal(begin(initial,{...missDraw,normalIds:['force','guard','reserve']}),null);
  const paid=begin(initial);
  assert.equal(begin(paid),null);
  assert.equal(settlePaidEnchant(pityItem,paid,{expectedSequence:4,accept:true}),null);
  assert.equal(settle(settle(paid,true),true),null);
  assert.deepEqual(initial,{dust:4,misses:0,sequence:4,applied:null,pending:null});
});

test('every equipment level rolls all four special ranks with the same cutoffs and effects',()=>{
  for(const equipLevel of [1,50,90,115,140,150]){
    const min=1,max=4;
    const item={slot:'weapon',equipLevel};
    const roll=rankDraw=>rollEnchantProposal(item,{...missDraw,specialChance:1,gateDraw:0,rankDraw}).special;
    assert.deepEqual([0,.25,.5,.75].map(draw=>roll(draw).rank),[1,2,3,4]);
    const low=roll(0);
    const high=roll(1-Number.EPSILON);
    assert.equal(low.rank,min);
    assert.equal(high.rank,max);
    assert.equal(specialEnchantLabel(item,high),`Razor Focus · Rank ${max}`);
    assert.deepEqual(specialEnchantEffects(item,high),{crit:4,critDamagePct:4});
    assert.deepEqual(specialEnchantEffects(item,low),{crit:1,critDamagePct:1});
    assert.equal(specialEnchantLabel(item,{...high,rank:max+1}),null);
    assert.equal(specialEnchantLabel(item,null),null);
  }
});
