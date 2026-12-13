import {ownedRoster} from './tavern-save-protocol.js';
// Standalone Worker/client vocabulary. No switches or simulation imports.
import {CARD_STAR_COSTS} from './card-stars.js';
export const MVP_CATALOG_PROTOCOL=2;
const FUTURE_CARDS=new Set(['baphomet','drake','eremesMvp','gloomUnderNight','ifrit','thanatos']);
const id=x=>FUTURE_CARDS.has(x);
const fields=x=>x&&typeof x==='object'?Object.keys(x):[];
const values=x=>x&&typeof x==='object'?Object.values(x):[];
const array=x=>Array.isArray(x)?x:[];
const keyed=x=>fields(x).some(id);
const gear=x=>array(x?.cards).some(id);
export function needsMvpCatalog(state){
 const i=state?.inventory;
 return keyed(i?.cards)||keyed(i?.rankedCards)||keyed(state?.collection?.cards)||
   fields(i?.socketed).concat(fields(i?.rankedSocketed)).some(k=>id(k.split('/')[1]))||
   keyed(i?.cardAlbum?.deposits)||values(i?.cardAlbum?.decks).some(keyed)||
   array(i?.gearItems).some(gear)||ownedRoster(state).some(c=>id(c?.card)||values(c?.gear).some(gear));
}

// Count equivalent original copies across legal holdings. A public save can
// move, upgrade or consume a reserved card, but only settlement creates one.
// These costs mirror the existing 0★→1★→2★→3★ recipe.
const rankUnits=CARD_STAR_COSTS.reduce((table,cost)=>[...table,table.at(-1)+cost],[1]);
function reservedUnits(state){
 const result=Object.fromEntries([...FUTURE_CARDS].map(id=>[id,0]));
 const add=(card,stars,count=1)=>{
  if(!id(card))return;
  if(!Number.isInteger(stars)||!rankUnits[stars]||!Number.isSafeInteger(count)||count<0||
     !Number.isSafeInteger(result[card]+count*rankUnits[stars]))throw new RangeError('Invalid reserved card holding.');
  result[card]+=count*rankUnits[stars];
 };
 const inventory=state?.inventory??{};
 for(const card of FUTURE_CARDS){
  if(Object.hasOwn(inventory.cards??{},card))add(card,0,inventory.cards[card]);
  for(const [rank,count] of Object.entries(inventory.rankedCards?.[card]??{})){
   if(!['1','2','3'].includes(rank))throw new RangeError('Invalid reserved card rank.');
   add(card,Number(rank),count);
  }
  if(Object.hasOwn(inventory.cardAlbum?.deposits??{},card))add(card,inventory.cardAlbum.deposits[card]);
  for(const deck of values(inventory.cardAlbum?.decks))if(Object.hasOwn(deck??{},card))add(card,deck[card]);
 }
 for(const field of ['socketed','rankedSocketed'])for(const [key,count] of Object.entries(inventory[field]??{})){
  const [,card,,stars]=key.split('/');
  add(card,field==='rankedSocketed'?Number(stars):0,count);
 }
 const gearUnits=item=>array(item?.cards).forEach((card,index)=>add(card,item.cardStars?.[index]??0));
 array(inventory.gearItems).forEach(gearUnits);
 for(const char of ownedRoster(state)){
  add(char?.card,char?.cardStars??0);
  values(char?.gear).forEach(gearUnits);
 }
 return result;
}
export function preservesReservedMvpSupply(previous,next){
 try{
  const prior=reservedUnits(previous),current=reservedUnits(next);
  return [...FUTURE_CARDS].every(card=>
   current[card]<=prior[card]&&
   (!Object.hasOwn(next?.collection?.cards??{},card)||Object.hasOwn(previous?.collection?.cards??{},card)||prior[card]>0));
 }catch{return false;}
}
