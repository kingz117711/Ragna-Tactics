import {CARDS} from './data.js';
import {addLooseCard, looseCardCount, validCardStars} from './card-stars.js';

const deck = (id,name,cards,stat,values,label,suffix='%') => Object.freeze({
  id,name,cards:Object.freeze(cards),stat,values:Object.freeze(values),label,suffix,
});
export const CARD_DECKS = Object.freeze([
  deck('meadow-swiftness','Meadow Swiftness',['poring','fabre','lunatic'],'speed',[3,5,7,9],'Attack speed'),
  deck('grove-sorcery','Grove Sorcery',['willow','elderWillow','dokebi'],'magic',[3,5,7,9],'Magic damage'),
  deck('caravan-guard','Caravan Guard',['pupa','peco','mummy'],'guard',[4,7,10,13],'DEF and MDEF',''),
  deck('coastal-grace','Coastal Grace',['obeaune','marse','seaOtter'],'healing',[5,8,11,14],'Healing done'),
]);
export const CARD_DECK_BY_ID = Object.freeze(Object.fromEntries(CARD_DECKS.map(d=>[d.id,d])));
export const ALBUM_STAT_CAP = 12;

const owned = (object,key) => object && Object.hasOwn(object,key);
const isRecord = value => !!value && typeof value==='object' && !Array.isArray(value);
const partyInField = (s,partyId) => s.characters.some(c=>c.partyId===partyId && c.mapId);
export const albumState = inventory => inventory.cardAlbum || {deposits:{},decks:{}};
const cardIsKnown = id => typeof id==='string' && owned(CARDS,id);

export function albumDepositValue(card, stars = 0) {
  const slot = String(card.slotLabel || '').toLowerCase().split(' / ')[0];
  const stat = (slot.startsWith('weapon') || slot==='right hand') ? 'atk' : (slot.includes('accessory') || slot.startsWith('head')) ? 'matk' : 'guard';
  return {stat,value:1 + stars * .25};
}
export function deckRank(inventory, deck) {
  const slots = albumState(inventory).decks[deck.id];
  return deck.cards.every(id=>owned(slots,id) && validCardStars(slots[id])) ? Math.min(...deck.cards.map(id=>slots[id])) : null;
}

export function validateCardAlbum(s) {
  const data = s.inventory.cardAlbum;
  if (data !== undefined) {
    if (!isRecord(data) || !isRecord(data.deposits) || !isRecord(data.decks)) return false;
    if (!Object.entries(data.deposits).every(([id,stars])=>cardIsKnown(id) && validCardStars(stars))) return false;
    for (const [deckId, contents] of Object.entries(data.decks)) {
      if (!owned(CARD_DECK_BY_ID,deckId) || !isRecord(contents)) return false;
      if (!Object.entries(contents).every(([id,stars])=>CARD_DECK_BY_ID[deckId].cards.includes(id) && validCardStars(stars))) return false;
    }
  }
  const active=new Set();
  for (const party of s.parties) {
    if (party.cardDeck===undefined) continue;
    if (!owned(CARD_DECK_BY_ID,party.cardDeck) || active.has(party.cardDeck)
      || deckRank(s.inventory,CARD_DECK_BY_ID[party.cardDeck])===null) return false;
    active.add(party.cardDeck);
  }
  return true;
}

const projections=new WeakMap(), totals=new WeakMap();
const EMPTY=Object.freeze({atk:0,matk:0,guard:0,speed:0,magic:0,healing:0});
export function albumDepositTotals(inventory) {
  const data = inventory.cardAlbum;
  if (!data) return EMPTY;
  if (totals.has(data)) return totals.get(data);
  const bonus={...EMPTY};
  for (const [id,stars] of Object.entries(data.deposits)) {
    const {stat,value}=albumDepositValue(CARDS[id],stars);
    bonus[stat]=Math.min(ALBUM_STAT_CAP, bonus[stat]+value);
  }
  totals.set(data,bonus);
  return bonus;
}
export const characterAlbumBonuses = c => projections.get(c) || EMPTY;
export function syncCardAlbum(s) {
  if (!s.inventory.cardAlbum) return;
  const pool=albumDepositTotals(s.inventory);
  const active=new Map();
  for (const party of s.parties) {
    if (!party.cardDeck) continue;
    const d=CARD_DECK_BY_ID[party.cardDeck], rank=deckRank(s.inventory,d);
    if (rank!==null) active.set(party.id,{...pool,[d.stat]:pool[d.stat]+d.values[rank]});
  }
  for (const c of s.characters) projections.set(c,active.get(c.partyId)||pool);
}

export function applyAlbumCommand(s,cmd) {
  const {inventory}=s, {card,deckId,stars}=cmd;
  const data=albumState(inventory);
  const d=owned(CARD_DECK_BY_ID,deckId) ? CARD_DECK_BY_ID[deckId] : null;
  if (cmd.type==='album-deploy') {
    const party=s.parties.find(p=>p.id===cmd.partyId);
    if (!party || !s.characters.some(c=>c.partyId===party.id)) return 'Choose a party with adventurers.';
    if (partyInField(s,party.id)) return 'Return this party to camp to change its deck.';
    if (deckId===null) {delete party.cardDeck; return null;}
    if (!d || deckRank(inventory,d)===null) return 'Complete all required slots before deploying this deck.';
    if (s.parties.some(p=>p!==party && p.cardDeck===deckId)) return 'This deck is already deployed with another party.';
    party.cardDeck=deckId;
    return null;
  }
  if (!cardIsKnown(card)) return 'Choose a valid monster card.';
  const isDeposit=cmd.type==='album-deposit' || cmd.type==='album-withdraw';
  const removing=cmd.type==='album-withdraw' || cmd.type==='album-unassign';
  if (isDeposit && s.characters.some(c=>c.mapId)) return 'Return all adventurers to camp to change account-wide deposits.';
  if (!isDeposit && (!d || !d.cards.includes(card))) return 'That card does not fit this deck.';
  const holder=isDeposit ? data.deposits : data.decks[deckId] || {};
  const activeParty=!isDeposit && s.parties.find(p=>p.cardDeck===deckId);
  if (activeParty && partyInField(s,activeParty.id)) return 'Return the deployed party to camp to change this deck.';
  if (removing) {
    if (!owned(holder,card)) return 'This slot is already empty.';
    addLooseCard(inventory,card,holder[card]);
    delete holder[card];
    if (!isDeposit && !Object.keys(holder).length) delete data.decks[deckId];
    if (activeParty) delete activeParty.cardDeck;
  } else {
    if (owned(holder,card)) return 'Withdraw the card in this slot before replacing it.';
    if (!validCardStars(stars) || looseCardCount(inventory,card,stars)<1) return 'That loose card rank is not in your bag.';
    addLooseCard(inventory,card,stars,-1);
    holder[card]=stars;
    if (!isDeposit) data.decks[deckId]=holder;
  }
  inventory.cardAlbum=data;
  totals.delete(data);
  return null;
}
