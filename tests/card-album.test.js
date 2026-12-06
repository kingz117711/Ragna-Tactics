import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,stats,tick} from '../src/sim.js';
import {CARDS,PLACED_CARDS} from '../src/data.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {addLooseCard,looseCardCount} from '../src/card-stars.js';
import {ALBUM_STAT_CAP,albumDepositTotals,CARD_DECKS,CARD_DECK_BY_ID,deckRank,validateCardAlbum} from '../src/card-album.js';
import {cardAlbumMarkup} from '../src/card-album-ui.js';

function invite(s,ids=['c1','c2']) {
  assert.equal(command(s,{type:'party',ids}),null);
  return s.parties.at(-1).id;
}
function insert(s,deck,stars) {
  for (const [i, card] of deck.cards.entries()) {
    addLooseCard(s.inventory,card,stars[i]);
    assert.equal(command(s,{type:'album-assign',deckId:deck.id,card,stars:stars[i]}),null);
  }
}
const choose=(state,deckId,partyId)=>command(state,{type:'album-deploy',deckId,partyId});
const meadow=CARD_DECK_BY_ID['meadow-swiftness'];

test('deck requirements refer to collectible monster cards and never reuse an id between decks',()=>{
  const all=CARD_DECKS.flatMap(d=>d.cards);
  assert.equal(new Set(all).size,all.length);
  for(const card of all) assert.ok(PLACED_CARDS.includes(card),card);
});
test('a deposit consumes one loose copy, applies a capped roster bonus, and returns its own star rank',()=>{
  const state=createGame(), c=state.characters[0], atk=stats(c).equipAtk;
  addLooseCard(state.inventory,'fabre',2);
  const deposit={type:'album-deposit',card:'fabre',stars:2};
  assert.equal(command(state,deposit),null);
  assert.equal(looseCardCount(state.inventory,'fabre',2),0);
  assert.equal(stats(c).equipAtk,atk+1.5);
  assert.equal(stats(state.characters[1]).equipAtk,atk+1.5);
  assert.match(command(state,deposit),/before replacing/);
  assert.match(command(state,{...deposit,type:'album-assign',deckId:meadow.id}),/not in your bag/);
  assert.equal(command(state,{type:'card-upgrade',card:'fabre',stars:2,confirmed:true})===null,false);
  assert.equal(command(state,{...deposit,type:'album-withdraw'}),null);
  assert.equal(looseCardCount(state.inventory,'fabre',2),1);
  assert.equal(stats(c).equipAtk,atk);
  const entries=Object.keys(CARDS).filter(id=>CARDS[id].slotLabel==='Weapon' || CARDS[id].slotLabel==='Right Hand').slice(0,18);
  state.inventory.cardAlbum={deposits:Object.fromEntries(entries.map(id=>[id,3])),decks:{}};
  assert.equal(albumDepositTotals(state.inventory).atk,ALBUM_STAT_CAP);
});
test('the lowest star sets the unlocked effect, and active deck swaps never stack',()=>{
  const state=createGame(), c=state.characters[0], base=stats(c), partyId=invite(state);
  assert.match(choose(state,meadow.id,partyId),/Complete/);
  insert(state,meadow,[3,2,1]);
  assert.equal(deckRank(state.inventory,meadow),1);
  assert.equal(choose(state,meadow.id,partyId),null);
  assert.ok(Math.abs(stats(c).interval - base.interval*.95)<1e-8);
  const grove=CARD_DECK_BY_ID['grove-sorcery'];
  insert(state,grove,[3,3,3]);
  assert.equal(choose(state,grove.id,partyId),null);
  assert.equal(stats(c).interval,base.interval);
  assert.equal(stats(c).magicDamageMultiplier,1.09);
  assert.equal(command(state,{type:'album-unassign',card:grove.cards[0],deckId:grove.id}),null);
  assert.equal(looseCardCount(state.inventory,grove.cards[0],3),1);
  assert.equal(stats(c).magicDamageMultiplier,1);
  assert.equal(state.parties[0].cardDeck,undefined);
});
test('live party and offline after clone use the same deck; leaving the party removes its bonus',()=>{
  const state=createGame(), partyId=invite(state), base=stats(state.characters[0]);
  insert(state,meadow,[0,0,0]);
  assert.equal(choose(state,meadow.id,partyId),null);
  const loaded=decodeSave(encodeSave(state,1000),1000).state;
  assert.equal(stats(loaded.characters[0]).interval,stats(state.characters[0]).interval);
  const cloned=structuredClone(state);
  tick(loaded,.1,{offline:true}); tick(cloned,.1,{offline:true});
  assert.equal(stats(loaded.characters[0]).interval,stats(cloned.characters[0]).interval);
  assert.equal(command(loaded,{type:'split',ids:['c1']}),null);
  assert.equal(stats(loaded.characters[0]).interval,base.interval);
  assert.ok(stats(loaded.characters[1]).interval<base.interval);
});
test('unknown card, rank, deck, duplicate deployment and field edits are rejected',()=>{
  const s=createGame(), partyId=invite(s);
  assert.match(command(s,{type:'album-deposit',card:'__proto__',stars:1}),/valid monster/);
  addLooseCard(s.inventory,'poring',0);
  assert.match(command(s,{type:'album-deposit',card:'poring',stars:7}),/not in your bag/);
  assert.match(command(s,{type:'album-assign',card:'poring',deckId:'__proto__',stars:0}),/does not fit/);
  insert(s,meadow,[2,2,3]);
  assert.equal(choose(s,meadow.id,partyId),null);
  const syntheticParty={id:'p99999',name:'Other',leaderId:null,cardDeck:meadow.id};
  s.parties.push(syntheticParty);
  assert.equal(validateCardAlbum(s),false);
  s.parties.pop();
  s.characters[0].mapId='meadow';
  assert.match(choose(s,null,partyId),/Return/);
  assert.match(command(s,{type:'album-unassign',card:'poring',deckId:meadow.id}),/Return/);
  assert.match(command(s,{type:'album-deposit',card:'poring',stars:0}),/Return all/);
  assert.equal(deckRank(s.inventory,meadow),2);
});
test('Codex markup shows rank options, exact rank values and the explicit deposit/activate control',()=>{
  const s=createGame(), partyId=invite(s);
  addLooseCard(s.inventory,'poring',2);
  let markup=cardAlbumMarkup(s,'deposits',x=>String(x));
  assert.match(markup,/Deposited Cards/);
  assert.match(markup,/2★ · ×1/);
  assert.match(markup,/data-album-action="deposit"/);
  insert(s,meadow,[3,3,2]);
  markup=cardAlbumMarkup(s,'decks',x=>String(x));
  assert.match(markup,/2★ · \+7% Attack speed/);
  assert.match(markup,/data-album-action="deploy"/);
  assert.match(markup,new RegExp(partyId));
});
