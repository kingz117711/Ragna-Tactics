import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, MONSTERS, PLACED_CARDS } from '../src/data.js';
import { activeCardCombos, command, createGame, stats } from '../src/sim.js';
import { CARD_SIGNATURES, cardSignatureBonuses } from '../src/card-tuning.js';

const slot = (itemId, cards=[]) => ({uid:'g-fixture',itemId,refine:0,affixes:[],cards});

test('five published signatures are on cards that drop, and fit the explicit buff budget', () => {
  const ids = Object.keys(CARD_SIGNATURES);
  assert.deepEqual(ids.sort(), ['mantis','mummy','peco','pupa','skeleton']);
  for (const id of ids) {
    assert.ok(PLACED_CARDS.includes(id));
    assert.match(CARDS[id].description,/once per adventurer/);
  }
  assert.deepEqual(cardSignatureBonuses([...ids,...ids,'phreeoni','scorpion','toString'], {ranged:true}), {
    atk:5, hp:60, hitScore:5, hitChance:.01,
  });
  assert.deepEqual(cardSignatureBonuses(ids), {atk:2, hp:60,hitScore:5,hitChance:.01});
  assert.equal(MONSTERS.pupa.cardChance,.02);
  assert.equal(MONSTERS.mantis.cardChance,.02);
  assert.equal(MONSTERS.mummy.cardChance,.02);
  assert.equal(MONSTERS.skeleton.cardChance,undefined);
  assert.equal(MONSTERS.peco.cardChance,undefined);
});

test('signatures work on existing legacy cards and modern sockets, once across both; base bonuses still stack', () => {
  const c = createGame().characters[0];
  const base = stats(c);
  assert.equal(stats({...c,card:'pupa'}).hp-base.hp,24);
  assert.equal(stats({...c,card:'peco'}).hp-base.hp,36);
  const withPupa = stats({...c,card:'pupa'});
  const withExtraPupas = stats({...c,card:'pupa',gear:{weapon:slot('knife',['pupa','pupa'])}});
  const emptyKnife = stats({...c,gear:{weapon:slot('knife')}});
  assert.equal(withExtraPupas.hp,withPupa.hp);
  assert.equal(withExtraPupas.equipAtk-emptyKnife.equipAtk,3);
  assert.equal(withExtraPupas.hardDef-emptyKnife.hardDef,3);
  assert.equal(stats({...c,card:'mummy'}).hitScore-base.hitScore,5);
  assert.ok(Math.abs(stats({...c,card:'mummy'}).hit-base.hit-.01)<1e-10);
  assert.equal(stats({...c,attributes:{dex:60},card:'mummy'}).hit,.99);
  assert.equal(stats({...c,card:'mantis'}).equipAtk-base.equipAtk,CARDS.mantis.atk+2);
});

test('Archer Skeleton retains old ATK for melee and adds a ranged-only signature tracked once', () => {
  const c = createGame().characters[0];
  const setup = (itemId,cards) => stats({...c,gear:{weapon:slot(itemId,cards)}});
  assert.equal(setup('knife',['skeleton']).equipAtk-setup('knife',[]).equipAtk,8);
  assert.equal(setup('bow',['skeleton']).equipAtk-setup('bow',[]).equipAtk,11);
  assert.equal(setup('bow',['skeleton','skeleton']).equipAtk-setup('bow',[]).equipAtk,19);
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
