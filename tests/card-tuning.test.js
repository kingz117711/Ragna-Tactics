import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, MONSTERS, PLACED_CARDS } from '../src/data.js';
import { activeCardCombos, command, createGame, stats } from '../src/sim.js';
import { CARD_SIGNATURES, cardSignatureBonuses } from '../src/card-tuning.js';
import {FIELD_CARDS, FIELD_CARD_SOURCES, FIELD_CARD_ALIASES, cardForMonster, encounterCardRate, fieldCardDropRoll} from '../src/field-card-expansion.js';

const slot = (itemId, cards=[]) => ({uid:'g-fixture',itemId,refine:0,affixes:[],cards});

test('normal card panel and trained stats follow adapted Ragnarok sources',()=>{
 const c=createGame().characters[0],base=stats(c);
 assert.match(CARDS.skeleton.description,/10% ranged physical damage/);
 assert.match(CARDS.scorpion.description,/20% physical damage vs Plant/);
 assert.match(CARDS.pupa.description,/154 Max HP/);
 assert.equal(stats({...c,card:'pupa'}).hp-base.hp,131);
 assert.equal(stats({...c,card:'peco'}).hp,Math.round(base.hp*1.085));
 assert.equal(stats({...c,card:'mummy'}).hitScore-base.hitScore,17);
});
test('duplicates do not activate new combos and socket rules are still enforced by the normal commands', () => {
  const state = createGame();
  const c = state.characters[0];
  c.gear.weapon=slot('knife',['skeleton','skeleton','scorpion']);
  state.inventory.cards.pupa=1;
  assert.deepEqual(activeCardCombos(c).map(x=>x.id),['desert-hunt']);
  const socket={type:'gear-card',ids:[c.id],uid:'g-fixture'};
  assert.match(command(state,{...socket,card:'pupa'}),/open socket/);
  assert.equal(state.inventory.cards.pupa,1);
  c.mapId='meadow';
  assert.match(command(state,{...socket,index:1,card:null}),/at camp/);
  c.mapId=null;
  assert.equal(command(state,{...socket,index:1,card:null}),null);
  assert.equal(state.inventory.cards.skeleton,1);
  assert.equal(command(state,{...socket,card:'pupa'}),null);
  assert.equal(state.inventory.cards.pupa,0);
  assert.deepEqual(c.gear.weapon.cards,['skeleton','scorpion','pupa']);
  assert.deepEqual(activeCardCombos(c).map(x=>x.id),['desert-hunt']);
});

test('field cards preserve unique native art IDs and stage protected additions', () => {
  const ids=Object.keys(FIELD_CARDS);
  assert.equal(ids.length,99);
  assert.equal(new Set(ids.map(id=>CARDS[id].roId)).size,99);
  assert.deepEqual(ids.filter(id=>FIELD_CARDS[id].staged).sort(),['ferus','uzhas']);
  for(const id of ids) {
    if(!FIELD_CARDS[id].staged)assert.ok(PLACED_CARDS.includes(id),id);
    assert.equal(encounterCardRate(),.001,id);
    if(FIELD_CARD_SOURCES[id]) assert.equal(FIELD_CARD_SOURCES[id].roId,CARDS[id].roId,id);
    assert.ok(CARD_SIGNATURES[id],id);
    assert.ok(CARDS[id].description);
  }
});
test('regular source effects read worn sockets and raise the intended stats',()=>{
 const c=createGame().characters[0],base=stats(c);
 assert.equal(stats({...c,card:'poring'}).roAttributes.luk.total,base.roAttributes.luk.total+1.7);
 assert.equal(stats({...c,card:'poring'}).perfectDodge,base.perfectDodge+.85);
 assert.ok(stats({...c,card:'willow'}).sp>base.sp);
});
test('a card-specific roll stays repeatable and finds rare drops without changing save RNG state',()=>{
  const count=Array.from({length:200000},(_,i)=>fieldCardDropRoll(2585165764,'m'+(i+1))).filter(v=>v<encounterCardRate()).length;
  assert.ok(count>=150&&count<=250,count);
  assert.equal(fieldCardDropRoll(42,'m17'),fieldCardDropRoll(42,'m17'));
});

test('variant mobs share their native item rather than increasing card counts',()=>{
  assert.equal(Object.keys(FIELD_CARD_ALIASES).length,4);
  for (const [mob,id] of Object.entries(FIELD_CARD_ALIASES)) {
    assert.ok(MONSTERS[mob]);
    assert.equal(cardForMonster(mob),id);
    assert.ok(PLACED_CARDS.includes(id),id);
    assert.equal(Object.hasOwn(CARDS,mob),false);
  }
});

test('approved card rates follow encounter class, with MVP and miniboss taking precedence',()=>{
  assert.equal(encounterCardRate(),.001);
  assert.equal(encounterCardRate({isElite:true}),.015);
  assert.equal(encounterCardRate({isMiniBoss:true,isElite:true}),.01);
  assert.equal(encounterCardRate({isFieldMvp:true,isElite:true}),.01);
  assert.equal(encounterCardRate({isDedicatedBoss:true}),.01);
});
