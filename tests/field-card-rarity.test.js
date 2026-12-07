import test from 'node:test';
import assert from 'node:assert/strict';
import {CARD_DROP_CHANCE,FIELD_CARD_RARITY,FIELD_CARD_RATES,cardForMonster,encounterCardRate,fieldCardDropOdds} from '../src/field-card-expansion.js';
import {CARDS, MAPS} from '../src/data.js';
import {createGame} from '../src/sim.js';
test('every tuned card really drops from an ordinary field species',()=>{
 const s=createGame(41);
 const field = new Set(Object.entries(s.maps).filter(([id])=>!MAPS[id].boss).flatMap(([,map])=>map.monsters
   .filter(v=>!v.isElite&&!v.isMiniBoss&&!v.isFieldMvp).map(v=>cardForMonster(v.kind))));
 assert.equal(Object.values(FIELD_CARD_RARITY).filter(x=>x==='chase').length,8);
 assert.equal(Object.values(FIELD_CARD_RARITY).filter(x=>x==='build').length,8);
 for(const cardId of Object.keys(FIELD_CARD_RARITY)){
   assert.ok(Object.hasOwn(CARDS,cardId),cardId);
   assert.ok(field.has(cardId),cardId);
 }
});
test('only selected normal and elite card opportunities become rarer',()=>{
 assert.equal(FIELD_CARD_RATES.chase.normal,.00004);
 assert.equal(FIELD_CARD_RATES.chase.elite,.0005);
 assert.equal(CARD_DROP_CHANCE.mvp,.01);
 for (const [cardId,tier] of Object.entries(FIELD_CARD_RARITY)) {
   assert.equal(encounterCardRate({cardId}),FIELD_CARD_RATES[tier].normal);
   assert.equal(encounterCardRate({cardId,isElite:true}),FIELD_CARD_RATES[tier].elite);
   assert.ok(encounterCardRate({cardId})<CARD_DROP_CHANCE.normal);
   assert.ok(encounterCardRate({cardId,isElite:true})<CARD_DROP_CHANCE.elite);
   assert.equal(encounterCardRate({cardId,isMiniBoss:true,isElite:true}),CARD_DROP_CHANCE.miniboss);
   assert.equal(encounterCardRate({cardId,isFieldMvp:true,isElite:true}),CARD_DROP_CHANCE.mvp);
   assert.equal(encounterCardRate({cardId,isDedicatedBoss:true}),CARD_DROP_CHANCE.mvp);
 }
 for(const cardId of ['poring','clock','mystCase','__proto__',undefined]){
   assert.equal(encounterCardRate({cardId}),CARD_DROP_CHANCE.normal);
   assert.equal(encounterCardRate({cardId,isElite:true}),CARD_DROP_CHANCE.elite);
 }
});
test('the field guide preserves small odds and names only the relevant tier',()=>{
 assert.equal(fieldCardDropOdds({cardId:'cecil',hasElite:true}),'0.004% per normal defeat · 0.05% per elite defeat');
 assert.equal(fieldCardDropOdds({cardId:'abysmalKnight'}),'0.004% per normal defeat');
 assert.equal(fieldCardDropOdds({cardId:'sohee',hasElite:true}),'0.05% per normal defeat · 0.6% per elite defeat');
 assert.equal(fieldCardDropOdds({cardId:'poring'}),'0.1% per normal defeat');
 assert.equal(fieldCardDropOdds({cardId:'phreeoni',isMvp:true}),'1% on eligible defeats');
});
