import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, MONSTERS, PLACED_CARDS } from '../src/data.js';
import { activeCardCombos, command, createGame, stats } from '../src/sim.js';
import {scaledCardEffect as atZero} from '../src/card-stars.js';
import { CARD_SIGNATURES, cardSignatureBonuses } from '../src/card-tuning.js';
import {FIELD_CARDS, FIELD_CARD_SOURCES, FIELD_CARD_ALIASES, cardForMonster, encounterCardRate, fieldCardDropRoll} from '../src/field-card-expansion.js';

const eq = (actual,expected) => assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
const slot = (itemId, cards=[]) => ({uid:'g-fixture',itemId,refine:0,affixes:[],cards});

test('five published signatures are on cards that drop, and fit the explicit buff budget', () => {
  const ids = Object.keys(CARD_SIGNATURES).filter(id=>!Object.hasOwn(FIELD_CARDS,id));
  assert.deepEqual(ids.sort(), ['mantis','mummy','peco','pupa','skeleton']);
  for (const id of ids) {
    assert.ok(PLACED_CARDS.includes(id));
    assert.match(CARDS[id].description,/once per adventurer/);
  }
  assert.deepEqual(cardSignatureBonuses([...ids,...ids,'phreeoni','scorpion','toString'], {ranged:true}), {
    atk:atZero(2)+atZero(3), hp:atZero(24)+atZero(36), hitScore:atZero(5), hitChance:atZero(.01),
  });
  assert.deepEqual(cardSignatureBonuses(ids), {atk:atZero(2), hp:atZero(24)+atZero(36),hitScore:atZero(5),hitChance:atZero(.01)});
  assert.equal(MONSTERS.pupa.cardChance,.02);
  assert.equal(MONSTERS.mantis.cardChance,.02);
  assert.equal(MONSTERS.mummy.cardChance,.02);
  assert.equal(MONSTERS.skeleton.cardChance,undefined);
  assert.equal(MONSTERS.peco.cardChance,undefined);
});

test('signatures work on existing legacy cards and modern sockets, once across both; base bonuses still stack', () => {
  const c = createGame().characters[0];
  const base = stats(c);
  assert.equal(stats({...c,card:'pupa'}).hp-base.hp,Math.round(atZero(24)));
  assert.equal(stats({...c,card:'peco'}).hp-base.hp,Math.round(atZero(36)));
  const withPupa = stats({...c,card:'pupa'});
  const withExtraPupas = stats({...c,card:'pupa',gear:{weapon:slot('knife',['pupa','pupa'])}});
  const emptyKnife = stats({...c,gear:{weapon:slot('knife')}});
  assert.equal(withExtraPupas.hp,withPupa.hp);
  eq(withExtraPupas.equipAtk-emptyKnife.equipAtk,atZero(1)+atZero(1)+atZero(1));
  eq(withExtraPupas.hardDef-emptyKnife.hardDef,atZero(1)+atZero(1)+atZero(1));
  assert.ok(Math.abs(stats({...c,card:'mummy'}).hitScore-base.hitScore-atZero(5))<1e-10);
  assert.ok(Math.abs(stats({...c,card:'mummy'}).hit-base.hit-atZero(.01))<1e-10);
  assert.equal(stats({...c,attributes:{dex:60},card:'mummy'}).hit,.99);
  eq(stats({...c,card:'mantis'}).equipAtk-base.equipAtk,atZero(CARDS.mantis.atk)+atZero(2));
});

test('Archer Skeleton retains old ATK for melee and adds a ranged-only signature tracked once', () => {
  const c = createGame().characters[0];
  const setup = (itemId,cards) => stats({...c,gear:{weapon:slot(itemId,cards)}});
  eq(setup('knife',['skeleton']).equipAtk-setup('knife',[]).equipAtk,atZero(8));
  eq(setup('bow',['skeleton']).equipAtk-setup('bow',[]).equipAtk,atZero(8)+atZero(3));
  eq(setup('bow',['skeleton','skeleton']).equipAtk-setup('bow',[]).equipAtk,2*atZero(8)+atZero(3));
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

test('97 new cards drop from placed species with distinct native art IDs', () => {
  const ids=Object.keys(FIELD_CARDS);
  assert.equal(ids.length,97);
  assert.equal(new Set(ids.map(id=>CARDS[id].roId)).size,97);
  for(const id of ids) {
    assert.ok(PLACED_CARDS.includes(id),id);
    assert.equal(encounterCardRate(),.001,id);
    if(FIELD_CARD_SOURCES[id]) assert.equal(FIELD_CARD_SOURCES[id].roId,CARDS[id].roId,id);
    assert.ok(CARD_SIGNATURES[id],id);
    assert.match(CARDS[id].description,/once per adventurer/);
  }
});
test('new cards apply meaningful bonuses once across modern and legacy cards',()=>{
  const c=createGame().characters[0], base=stats(c);
  assert.equal(stats({...c,card:'poring'}).roAttributes.luk.total,base.roAttributes.luk.total+atZero(1));
  assert.equal(stats({...c,card:'willow',gear:{weapon:slot('knife',['willow','willow'])}}).sp,base.sp+Math.round(atZero(16)));
  assert.equal(stats({...c,card:'martin'}).def,base.def+Math.round(atZero(2)));
  assert.equal(stats({...c,card:'marse'}).mdef,base.mdef+atZero(2));
  assert.ok(Math.abs(stats({...c,card:'zombie'}).hpRegen-base.hpRegen-atZero(.12))<1e-10);
  assert.ok(Math.abs(stats({...c,card:'poporing'}).regen-base.regen-atZero(.08))<1e-10);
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
