import assert from 'node:assert/strict';
import test from 'node:test';
import {command,createGame} from '../src/sim.js';
import {restockBatchQuote} from '../src/restock.js';
import {carriedSupply,supplyStock,TRAVEL_PACK_PROTOCOL} from '../src/travel-supplies.js';
const lines=[{item:'red_potion',target:500},{item:'blue_potion',target:500}];
const fixture=()=>{
 const s=createGame(),[c]=s.characters;
 Object.assign(s.inventory,{items:{red_potion:10,blue_potion:10},zeny:1000000});
 const q=()=>restockBatchQuote(s.inventory,c,lines,true,true);
 const buy=expected=>command(s,{type:'supply-restock',ids:[c.id],lines,expected,potionCarryProtocol:1,travelPackProtocol:TRAVEL_PACK_PROTOCOL});
 return {s,c,q,buy};
};
test('one validated quote packs HP and SP in the same transaction',()=>{
 const {s,c,q,buy}=fixture(), quote=q(), before=s.inventory.zeny;
 assert.equal(buy(quote.key),null);
 assert.deepEqual(lines.map(({item})=>carriedSupply(c,item)),[500,500]);
 assert.deepEqual(lines.map(({item})=>supplyStock(s.inventory,item)),[0,0]);
 assert.equal(s.inventory.zeny,before-quote.cost);
 const saved=structuredClone(s);
 assert.match(buy(quote.key),/Supplies changed/);
 assert.deepEqual(s,saved);
});
test('a stale second line or unaffordable total changes neither line',()=>{
 const {s,q,buy}=fixture(), quote=q();
 s.inventory.items.blue_potion=0;
 let snapshot=structuredClone(s);
 assert.match(buy(quote.key),/Supplies changed/);
 assert.deepEqual(s,snapshot);
 s.inventory.zeny=q().cost-1;
 snapshot=structuredClone(s);
 assert.match(buy(q().key),/Not enough Zeny/);
 assert.deepEqual(s,snapshot);
});
test('legacy shared capacity is projected and duplicate items are rejected',()=>{
 const {s,c}=fixture();
 const request=[{item:'red_potion',target:60},{item:'blue_potion',target:70}];
 assert.deepEqual(restockBatchQuote(s.inventory,c,request).lines.map(q=>q.final),[60,40]);
 assert.equal(restockBatchQuote(s.inventory,c,[request[0],request[0]]),null);
});
