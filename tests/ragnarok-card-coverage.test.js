import test from 'node:test';
import assert from 'node:assert/strict';
import {CARDS,PLACED_CARDS} from '../src/data.js';
import {normalIds,ordinaryCardDetail,ordinaryCardProfile,normalAttackFactor,normalIncomingFactor} from '../src/ordinary-card-effects.js';
import {MONSTER_CARD_TRAITS} from '../src/card-monster-traits.js';
import {createGame,stats} from '../src/sim.js';

const c=()=>createGame().characters[0];
test('complete card catalog uses verified distinct native item IDs and functional descriptions',()=>{
 assert.equal(normalIds().filter(id=>!CARDS[id].staged).length,140);
 assert.deepEqual(normalIds().filter(id=>CARDS[id].staged).sort(),['ferus','uzhas']);
 assert.ok(!PLACED_CARDS.some(id=>CARDS[id].staged));
 assert.equal(Object.keys(CARDS).length,150);
 assert.equal(new Set(Object.values(CARDS).map(x=>x.roId)).size,150);
 for(const id of normalIds()){
  assert.ok(ordinaryCardDetail(id).effect.trim(),id);
  assert.ok(ordinaryCardDetail(id).native.trim(),id);
  assert.equal(CARDS[id].atk,0,id);
  assert.equal(CARDS[id].def,0,id);
 }
 assert.equal(PLACED_CARDS.filter(id=>normalIds().includes(id)).length,137);
});
test('original race, ranged and resistance close equivalents use the matching attack type',()=>{
 const base=c(), plant=MONSTER_CARD_TRAITS.poring;
 assert.equal(plant.race,'plant');
 const scorpion=ordinaryCardProfile({...base,card:'scorpion'});
 assert.equal(normalAttackFactor(scorpion,plant),1.17);
 assert.equal(normalAttackFactor(scorpion,{...plant,magic:true}),1);
 assert.equal(normalAttackFactor(scorpion,{...plant,race:'demon'}),1);
 const ranged=ordinaryCardProfile({...base,card:'skeleton'});
 assert.equal(normalAttackFactor(ranged,{ranged:true}),1.085);
 assert.equal(normalAttackFactor(ranged,{ranged:false}),1);
 const raydric=ordinaryCardProfile({...base,card:'raydric'});
 assert.equal(normalIncomingFactor(raydric,{element:'neutral'}),.83);
 assert.equal(normalIncomingFactor(raydric,{element:'fire'}),1);
});
test('refine conditions read the equipped item rather than the adventurer level',()=>{
 const base=c(), socket=(refine)=>({...base,gear:{weapon:{itemId:'knife',refine,cards:['nineTail']}}});
 assert.equal(stats(socket(8)).roAttributes.agi.bonus,1.7);
 assert.equal(ordinaryCardProfile(socket(8)).stats.fleeScore,undefined);
 assert.equal(ordinaryCardProfile(socket(9)).stats.fleeScore,17);
});

test('card text labels inactive targets and uses Tactics terminology',()=>{
 assert.match(CARDS.crab.description,/\+5 ATK.*\+30% physical damage against Aster.*not currently in Ragna Tactics/);
 assert.match(CARDS.miGao.description,/Archer Guardian.*Sword Guardian.*not currently in Ragna Tactics/);
 assert.match(CARDS.abysmalKnight.description,/MVPs and minibosses.*\+35%/);
 assert.match(CARDS.salamander.description,/Fire Pillar damage .*effective cap: \+35%/);
 assert.match(CARDS.seaOtter.description,/2 separate rolls/);
 assert.match(CARDS.hatiiBabe.description,/landed normal attack/);
 assert.match(CARDS.cramp.description,/3% chance to gain 1.100 Zeny/);
 for(const card of Object.values(CARDS))assert.doesNotMatch(card.description,/vs [0-9]+|Playerhuman|Playerdoram|Ragnarok/);
});
test('Abysmal Knight adds matching bonuses before applying the ordinary damage cap',()=>{
 for(const [count,multiplier] of [[0,1],[1,1.2125],[2,1.35],[3,1.35],[4,1.35]]){
  const profile=ordinaryCardProfile({...c(),card:null,gear:{weapon:{cards:Array(count).fill('abysmalKnight')}}});
  assert.equal(normalAttackFactor(profile,{boss:true}),multiplier);
  assert.equal(normalAttackFactor(profile,{boss:false}),1);
  assert.equal(normalAttackFactor(profile,{boss:true,magic:true}),1);
 }
});

import {codexIndexPage} from '../src/codex-index.js';
import {grantCards} from '../src/gm.js';
import {gmGrantQuote,gmGrantSearch} from '../src/gm-targeted-grants.js';

test('held field cards are absent from public discovery and cannot be granted by GM tools',()=>{
 const s=createGame();
 for(const id of ['ferus','uzhas']){
  assert.ok(!codexIndexPage(id,'cards').entries.some(row=>row.id===id));
  assert.ok(!gmGrantSearch('card',id).some(row=>row.id===id));
  assert.throws(()=>gmGrantQuote(s,{kind:'card',id,amount:1}),/valid item/);
 }
 grantCards(s);
 assert.equal(s.inventory.cards.ferus,undefined);
 assert.equal(s.inventory.cards.uzhas,undefined);
 assert.ok(s.inventory.cards.poring>0);
});
