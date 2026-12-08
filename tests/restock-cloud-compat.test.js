import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/sim.js';
import {restockQuote,restockNeedsCombinedReader} from '../src/restock.js';

function fixture(){
 const s=createGame(32);
 s.inventory.items.blue_potion=12;
 s.inventory.zeny=60000;
 return {s,c:s.characters[0],ally:s.characters[1]};
}
const check=(s,c)=>restockNeedsCombinedReader(s.characters,c,restockQuote(s.inventory,c,'blue_potion',100,true,true),true);

test('restock predicts a cumulative reader without spending, transferring or marking anything',()=>{
 const {s,c}=fixture();
 c.potions=100;c.supplies={orange_potion:100};
 const before=structuredClone(s);
 assert.equal(check(s,c),true);
 assert.deepEqual(s,before);
});

test('plain travel and no-op legacy restocks remain eligible',()=>{
 const {s,c}=fixture();
 c.potions=30;
 assert.equal(restockNeedsCombinedReader(s.characters,c,restockQuote(s.inventory,c,'blue_potion',100,false,true),false),false);
 assert.equal(check(s,c),true,'a formerly expanded stored row may look plain after consuming potions');
 c.potions=100;c.supplies={blue_potion:100};
 assert.equal(check(s,c),false);
});

test('the cloud reader decision includes another roster member and the per-type admission',()=>{
 const {s,c,ally}=fixture();
 ally.potions=100;ally.supplies={orange_potion:100};
 assert.equal(check(s,c),true);
 assert.equal(restockNeedsCombinedReader(s.characters,c,restockQuote(s.inventory,c,'blue_potion',100,false,true),false),false);
 ally.supplies.white_potion=100;
 assert.equal(restockNeedsCombinedReader(s.characters,c,restockQuote(s.inventory,c,'blue_potion',100,false,true),false),true);
});
