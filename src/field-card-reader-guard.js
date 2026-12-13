import {ownedRoster} from './tavern-save-protocol.js';
import { CARD_STAR_COSTS } from './card-stars.js';
// Proof only. Reserve a separate revision from the server-awarded MVP ledger.
const NEW_IDS=new Set(['ferus','uzhas']);
const list=value=>Array.isArray(value)?value:[];
const keys=value=>value&&typeof value==='object'?Object.keys(value):[];
const values=value=>value&&typeof value==='object'?Object.values(value):[];
const known=id=>NEW_IDS.has(id);
const keyed=value=>keys(value).some(known);
const gearHas=item=>list(item?.cards).some(known);
export const FIELD_CARD_READER_VERSION=1;

export function saveNeedsFieldCardReader(state){
 const inv=state?.inventory;
 return keyed(inv?.cards)||keyed(inv?.rankedCards)||keyed(state?.collection?.cards)||
  keys(inv?.socketed).concat(keys(inv?.rankedSocketed)).some(key=>known(key.split('/')[1]))||
  keyed(inv?.cardAlbum?.deposits)||values(inv?.cardAlbum?.decks).some(keyed)||
  list(inv?.gearItems).some(gearHas)||ownedRoster(state).some(c=>known(c?.card)||values(c?.gear).some(gearHas));
}

// A row once marked must stay protected even if the last copy is destroyed
// or removed. Prior checks and writes remain scoped to the same checkpoint.
export function fieldCardSaveAdmission({present=null,next=null,previouslyProtected=false,reader=null}={}){
 const sticky=previouslyProtected||saveNeedsFieldCardReader(present)||saveNeedsFieldCardReader(next);
 return {allowed:!sticky||reader===FIELD_CARD_READER_VERSION,protectionRequired:sticky};
}

const rankUnits=CARD_STAR_COSTS.reduce((table,cost)=>[...table,table.at(-1)+cost],[1]);
function fieldUnits(state){
 const result=Object.fromEntries([...NEW_IDS].map(id=>[id,0]));
 const add=(card,stars,count=1)=>{
  if(!known(card))return;
  if(!Number.isInteger(stars)||!rankUnits[stars]||!Number.isSafeInteger(count)||count<0||
     !Number.isSafeInteger(result[card]+count*rankUnits[stars]))throw new RangeError('Invalid staged field card holding.');
  result[card]+=count*rankUnits[stars];
 };
 const inventory=state?.inventory??{};
 for(const card of NEW_IDS){
  if(Object.hasOwn(inventory.cards??{},card))add(card,0,inventory.cards[card]);
  for(const [rank,count] of Object.entries(inventory.rankedCards?.[card]??{})){
   if(!['1','2','3'].includes(rank))throw new RangeError('Invalid staged field card rank.');
   add(card,Number(rank),count);
  }
  if(Object.hasOwn(inventory.cardAlbum?.deposits??{},card))add(card,inventory.cardAlbum.deposits[card]);
  for(const deck of values(inventory.cardAlbum?.decks))if(Object.hasOwn(deck??{},card))add(card,deck[card]);
 }
 for(const field of ['socketed','rankedSocketed'])for(const [key,count] of Object.entries(inventory[field]??{})){
  const [,card,,stars]=key.split('/');
  add(card,field==='rankedSocketed'?Number(stars):0,count);
 }
 const gearUnits=item=>list(item?.cards).forEach((card,index)=>add(card,item.cardStars?.[index]??0));
 list(inventory.gearItems).forEach(gearUnits);
 for(const char of ownedRoster(state)){
  add(char?.card,char?.cardStars??0);
  values(char?.gear).forEach(gearUnits);
 }
 return result;
}
export function preservesStagedFieldSupply(previous,next){
 try{
  const prior=fieldUnits(previous),current=fieldUnits(next);
  return [...NEW_IDS].every(card=>
   current[card]<=prior[card]&&
   (!Object.hasOwn(next?.collection?.cards??{},card)||Object.hasOwn(previous?.collection?.cards??{},card)||prior[card]>0));
 }catch{return false;}
}
