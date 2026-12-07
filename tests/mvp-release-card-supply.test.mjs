import assert from 'node:assert/strict';
import test from 'node:test';
import {preservesReservedMvpSupply} from '../src/mvp-catalog-protocol.js';
const cards=loose=>({inventory:{cards:{drake:loose}},collection:{cards:{drake:true}}});
test('only the existing equivalent supply can be socketed or ranked through ordinary save',()=>{
 assert.equal(preservesReservedMvpSupply(null,cards(1)),false);
 assert.equal(preservesReservedMvpSupply(cards(1),cards(2)),false);
 const socketed=cards(0);
 socketed.inventory.gearItems=[{uid:'s1',cards:['drake'],cardStars:[0]}];
 assert.equal(preservesReservedMvpSupply(cards(1),socketed),true);
 const ranked=cards(0);
 ranked.inventory.rankedCards={drake:{2:1}};
 assert.equal(preservesReservedMvpSupply(cards(4),ranked),true);
 assert.equal(preservesReservedMvpSupply(cards(3),ranked),false);
 const deposited=cards(0);
 deposited.inventory.cardAlbum={deposits:{drake:0},decks:{}};
 assert.equal(preservesReservedMvpSupply(cards(1),deposited),true);
 assert.equal(preservesReservedMvpSupply(cards(0),deposited),false);
});
