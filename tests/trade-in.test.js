import test from 'node:test';
import assert from 'node:assert/strict';
import {command, createGame, sellPrice} from '../src/sim.js';
import {decodeSave, encodeSave} from '../src/persistence.js';
import {bulkGearProtection, equippedGearIds, quoteBulkGearSale} from '../src/trade-in.js';
const item=(uid, details={})=>({uid,itemId:'knife',refine:0,affixes:[],...details});
const initial = (...gearItems) => {
  const state=createGame(41);
  state.inventory.gearItems=gearItems;
  state.inventory.gear={knife:gearItems.length};
  return state;
};
const price=sellPrice('knife');
const sell=(s,uids,expectedZeny=uids.length*price)=>command(s,{type:'gear-sell-bulk',uids,expectedZeny});
const ownItems=s=>s.inventory.gearItems.map(i=>i.uid);

test('one exact-id bulk sale removes precisely 2,997 selected instances, pays once, and saves counts',()=>{
  const n=2997, rolls=Array.from({length:n},(_,i)=>item('g'+(20000+i),i%2?{affixes:[{id:'mighty',value:5}]}:{}));
  const kept=[item('glocked',{saleLocked:true}),item('grefined',{refine:1}),item('gcard',{cards:['skeleton']})];
  const s=initial(...rolls,...kept),ids=rolls.map(x=>x.uid);
  const oldZeny=s.inventory.zeny;
  assert.equal(sell(s,ids),null);
  assert.deepEqual(ownItems(s),kept.map(i=>i.uid)); assert.equal(s.inventory.gear.knife,3);
  assert.equal(s.inventory.zeny,oldZeny+n*price);
  assert.match(sell(s,ids),/no longer/);
  assert.equal(s.inventory.zeny,oldZeny+n*price);
  assert.deepEqual(ownItems(decodeSave(encodeSave(s)).state),ownItems(s));
});
test('every invalid or protected request aborts the full sale without side effects',()=>{
  const s=initial(item('gok'),item('grefined',{refine:1}),item('glocked',{saleLocked:true}),item('gcard',{cards:['skeleton']}),item('gworn'));
  s.characters[1].gear.weapon=item('gworn'); // An equipment/bag collision must still fail safely.
  const start=JSON.stringify(s);
  for (const [ids,message,payout] of [
    [['gok','grefined'],/Refined/],[['gok','glocked'],/Locked/],[['gok','gcard'],/Card slotted/],
    [['gok','gworn'],/Equipped/],[['gok','gmissing'],/no longer/],[['gok','gok'],/duplicated/],
    [['gok','bad uid'],/Choose equipment/],[['gok'],/quote changed/,price+1]
  ]) {
    assert.match(sell(s,ids,payout),message);
    assert.equal(JSON.stringify(s),start);
  }
});
test('locks survive save, wear and clear explicitly before allowing legacy single sale',()=>{
  const s=initial(item('gkeep'));
  assert.equal(command(s,{type:'gear-sale-lock',uid:'gkeep',locked:true}),null);
  const loaded=decodeSave(encodeSave(s)).state;
  assert.equal(bulkGearProtection(loaded.inventory.gearItems[0],equippedGearIds(loaded)),'Locked');
  const player=loaded.characters[0];
  assert.equal(command(loaded,{type:'gear-equip',uid:'gkeep',slot:'weapon',item:'knife',ids:[player.id]}),null);
  assert.equal(decodeSave(encodeSave(loaded)).state.characters[0].gear.weapon.saleLocked,true);
  assert.equal(command(loaded,{type:'gear-unequip',slot:'weapon',ids:[player.id]}),null);
  assert.match(command(loaded,{type:'gear-sell',uid:'gkeep'}),/Unlock/);
  assert.equal(command(loaded,{type:'gear-sale-lock',uid:'gkeep',locked:false}),null);
  assert.equal(command(loaded,{type:'gear-sell',uid:'gkeep'}),null);
  assert.equal(loaded.inventory.zeny,s.inventory.zeny+price);
});
test('bulk sale rechecks balance limit without deleting gear and lock values are validated',()=>{
  const s=initial(item('gkeep'));
  s.inventory.zeny=1_000_000_000_000;
  assert.match(quoteBulkGearSale(s,['gkeep'],sellPrice).error,/Zeny limit/);
  assert.match(sell(s,['gkeep']),/Zeny limit/);
  assert.deepEqual(ownItems(s),['gkeep']);
  s.inventory.gearItems[0].saleLocked='yes';
  assert.throws(()=>decodeSave(encodeSave(s)),/invalid/);
});

test('legacy filters distinguish inactive rolls, and boss-set pieces are protected in both sale modes',async()=>{
 const {saleHistoryMatches}=await import('../src/trade-in.js');
 const boss=item('gboss',{itemId:'meteo_plate_armor_2364',refine:4});
 const plain=item('gplain'), rolled=item('grolled',{affixes:[{id:'mighty',value:2}]});
 const s=initial(plain,rolled,boss);
 const start=JSON.stringify(s);
 assert.ok(saleHistoryMatches(rolled,'rolled'));
 assert.ok(!saleHistoryMatches(plain,'rolled')&&!saleHistoryMatches(rolled,'plain'));
 assert.ok(saleHistoryMatches(plain,'plain'));
 assert.match(sell(s,['grolled','gboss']),/Refined|Boss set/);
 assert.match(command(s,{type:'gear-sell',uid:'gboss',confirmLoss:true}),/Boss-set/);
 assert.equal(JSON.stringify(s),start);
 assert.equal(sell(s,['grolled']),null);
 assert.deepEqual(ownItems(decodeSave(encodeSave(s)).state),['gplain','gboss']);
});
