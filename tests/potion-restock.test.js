import test from 'node:test';
import assert from 'node:assert/strict';
import {addGearToBag, command, completedRetreat, createGame, restockHuntDestination, tick} from '../src/sim.js';
import {restockMarkup} from '../src/orders-supply-ui.js';
import {restockQuote,restockBatchQuote} from '../src/restock.js';
import {carriedSupply, supplyStock} from '../src/travel-supplies.js';

const item='blue_potion';
function setup(){
  const s=createGame(17);
  s.inventory.items[item]=12;s.inventory.zeny=1000;
  return {s,c:s.characters[0]};
}
const quote=(s,c,target=20)=>restockQuote(s.inventory,c,item,target);
const restock=(s,c,q)=>command(s,{type:'supply-restock',ids:[c.id],item,target:q.target,expected:q.key});
test('quote shows exact counts and price; applying it twice never buys twice',()=>{
  const {s,c}=setup(),q=quote(s,c);
  assert.deepEqual([q.held,q.fromStock,q.buy,q.cost,q.final],[0,12,8,800,20]);
  assert.match(restockMarkup({item,target:20,quote:q,inField:true}),/Pack 12 from shared stock · Buy 8 for 800 Zeny/);
  assert.match(restockMarkup({item,target:20,quote:q,inField:true}),/Return &amp; restock/);
  assert.equal(restock(s,c,q),null);
  assert.match(restock(s,c,q),/Supplies changed/);
  assert.deepEqual([carriedSupply(c,item),supplyStock(s.inventory,item),s.inventory.zeny],[20,0,200]);
  assert.equal(carriedSupply(s.characters[1],item),0);
});
test('stale prices, insufficient Zeny, and out-of-capacity attempts never move stock',()=>{
  const {s,c}=setup(),q=quote(s,c);
  for(const invalid of [0,101,NaN,20.5])assert.equal(quote(s,c,invalid),null);
  s.inventory.items[item]=11;
  assert.match(restock(s,c,q),/Supplies changed/);
  s.inventory.zeny=1;
  assert.match(restock(s,c,quote(s,c)),/Not enough Zeny/);
  c.potions=100;
  const full=quote(s,c);
  assert.equal(full.limited,true);
  assert.match(restock(s,c,full),/No more/);
  assert.deepEqual([carriedSupply(c,item),supplyStock(s.inventory,item),s.inventory.zeny],[0,11,1]);
});
test('field, interrupted return, and downed state cannot spend; completed return can',()=>{
  const {s,c}=setup(),q=quote(s,c);
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:'meadow'}),null);
  s.maps.meadow.monsters=[];
  assert.match(restock(s,c,q),/Return to camp/);
  assert.equal(command(s,{type:'retreat',ids:[c.id]}),null);
  const cancelled=c.cast;
  for(let i=0;i<5;i++)tick(s);
  assert.equal(command(s,{type:'hold',ids:[c.id]}),null);
  assert.match(restock(s,c,q),/Return to camp/);
  assert.equal(s.inventory.zeny,1000);
  assert.equal(completedRetreat(cancelled),false);
  assert.equal(command(s,{type:'retreat',ids:[c.id]}),null);
  const completed=c.cast;
  const copied=structuredClone(completed);
  for(let i=0;i<20;i++)tick(s);
  assert.equal(completedRetreat(completed),true);
  assert.equal(completedRetreat(copied),false);
  assert.equal(c.mapId,null);
  c.status='down';
  assert.match(restock(s,c,q),/Return to camp/);
  c.status='camp';
  assert.equal(restock(s,c,q),null);
  assert.equal(s.inventory.zeny,200);
});


test('resume returns only the restocked character to the old hunt area',()=>{
 const {s,c}=setup(),ally=s.characters[1],ids=[c.id,ally.id];
 assert.equal(command(s,{type:'party',ids}),null);
 assert.equal(command(s,{type:'deploy',ids,mapId:'meadow'}),null);
 s.maps.meadow.monsters=[];
 const center={...c.home};
 assert.equal(command(s,{type:'rally',ids:[c.id],individual:true,mapId:'meadow',point:center,radius:6}),null);
 const q=quote(s,c);
 assert.equal(command(s,{type:'restock-return',ids:[c.id],mapId:'meadow'}),null);
 for(let i=0;i<20;i++)tick(s);
 assert.equal(restockHuntDestination(c),null);
 assert.equal(restock(s,c,q),null);
 assert.equal(restockHuntDestination(c),'meadow');
 const before={x:ally.x,y:ally.y};
 assert.equal(command(s,{type:'restock-resume',ids:[c.id]}),null);
 assert.deepEqual([c.mapId,c.order,c.farmCenter,c.farmRadius],['meadow','farm',center,6]);
 assert.deepEqual({x:ally.x,y:ally.y},before);
 assert.equal(ally.mapId,'meadow');
 assert.match(command(s,{type:'restock-resume',ids:[c.id]}),/no longer/);
});

test('manual Hold does not become a hunting assignment after restocking',()=>{
 const {s,c}=setup(),ids=[c.id];
 assert.equal(command(s,{type:'deploy',ids,mapId:'meadow'}),null);
 assert.equal(command(s,{type:'hold',ids}),null);
 const q=quote(s,c);s.maps.meadow.monsters=[];
 assert.equal(command(s,{type:'restock-return',ids,mapId:'meadow'}),null);
 for(let i=0;i<20;i++)tick(s);
 assert.equal(restock(s,c,q),null);
 assert.equal(restockHuntDestination(c),null);
 assert.match(command(s,{type:'restock-resume',ids}),/no longer/);
 assert.equal(c.mapId,null);
});

test('active field MVP participants can return for supplies but cannot resume the fight',()=>{
 const {s,c}=setup(),ids=[c.id];
 assert.equal(command(s,{type:'deploy',ids,mapId:'meadow'}),null);
 const field=s.maps.meadow, boss=field.monsters[0];
 Object.assign(boss,{isFieldMvp:true,mvpParticipants:ids});
 const q=quote(s,c);
 assert.equal(command(s,{type:'restock-return',ids,mapId:'meadow'}),null);
 field.monsters=[];
 for(let i=0;i<20;i++)tick(s);
 assert.equal(restock(s,c,q),null);
 assert.match(command(s,{type:'restock-resume',ids}),/no longer/);
 assert.equal(c.mapId,null);
});

test('equip an earned weapon during the restock visit without losing the hunt',()=>{
 const {s,c}=setup(),ids=[c.id],mapId='abyss-sanctum';
 c.job='runeKnight';c.level=120;
 const before=addGearToBag(s,'armory_weapon_spear_100');
 const equip=i=>command(s,{type:'gear-equip',ids,slot:'weapon',item:i.itemId,uid:i.uid});
 assert.equal(equip(before),null);
 assert.equal(command(s,{type:'deploy',ids,mapId}),null);
 s.maps[mapId].monsters=[];
 const earned=addGearToBag(s,'armory_weapon_spear_120');
 assert.equal(command(s,{type:'restock-return',ids,mapId}),null);
 for(let i=0;i<20;i++)tick(s);
 assert.equal(restock(s,c,quote(s,c)),null);
 assert.equal(equip(earned),null);
 assert.equal(c.gear.weapon.uid,earned.uid);
 assert.equal(s.inventory.gearItems.filter(i=>i.uid===earned.uid).length,0);
 assert.equal(s.inventory.gearItems.filter(i=>i.uid===before.uid).length,1);
 assert.equal(command(s,{type:'restock-resume',ids}),null);
 assert.equal(c.mapId,mapId);
 assert.equal(c.gear.weapon.uid,earned.uid);
 assert.equal(carriedSupply(c,item),20);
});

test('a travel-pack restock can reach 500 without changing the original carry representation',()=>{
 const {s,c}=setup();
 s.inventory.items[item]=600;
 assert.equal(restockQuote(s.inventory,c,item,500,true),null);
 const q=restockQuote(s.inventory,c,item,500,false,true);
 assert.equal(q.maxTarget,500);
 assert.match(restockMarkup({item,target:500,quote:q,inField:false}),/max="500"/);
 assert.equal(restockQuote(s.inventory,c,item,501,false,true),null);
 assert.equal(command(s,{type:'supply-restock',ids:[c.id],item,target:500,expected:q.key,travelPackProtocol:1}),null);
 assert.equal(carriedSupply(c,item),500);
 assert.equal(c.travelPack[item],500);
 assert.equal(c.supplies?.[item]??0,0);
 assert.equal(supplyStock(s.inventory,item),100);
});

test('Restock explains full and already-met targets without offering a charge',async()=>{
  const {restockMarkup}=await import('../src/orders-supply-ui.js');
  const quote={held:500,maxTarget:500,target:20,fromStock:0,buy:0,cost:0,final:500,affordable:true};
  const full=restockMarkup({item:'orange_potion',target:20,quote,inField:false});
  assert.match(full,/Full · 500\/500/);
  assert.match(full,/type="submit" class="primary" disabled/);
  const held=restockMarkup({item:'orange_potion',target:20,quote:{...quote,held:24,final:24},inField:true});
  assert.match(held,/Carry target already met. You have 24/);
  assert.match(held,/total you want after restocking/);
});

test('expanded travel packs restock field boosts atomically without using them',()=>{
  const {s,c}=setup(),item='windstep';
  s.inventory.zeny=2000;s.inventory.supplyStock={[item]:1};
  assert.equal(restockQuote(s.inventory,c,item,3),null);
  assert.equal(restockQuote(s.inventory,c,item,51,false,true),null);
  assert.equal(restockQuote(s.inventory,c,'fire_converter',101,false,true),null);
  const q=restockQuote(s.inventory,c,item,3,false,true);
  assert.deepEqual([q.fromStock,q.buy,q.cost,q.final,q.maxTarget],[1,2,1300,3,50]);
  const apply={type:'supply-restock',ids:[c.id],item,target:3,expected:q.key};
  assert.match(command(s,apply),/Supplies changed/);
  assert.equal(command(s,{...apply,travelPackProtocol:1}),null);
  assert.match(command(s,{...apply,travelPackProtocol:1}),/Supplies changed/);
  assert.deepEqual([supplyStock(s.inventory,item),carriedSupply(c,item),s.inventory.zeny],[0,3,700]);
  assert.equal(c.supplyBuffs,undefined);
});


test('legacy basket buys speed potions and converters into shared stock atomically',()=>{
  const {s,c}=setup(); s.inventory.zeny=20000;
  const lines=[{item:'blue_potion',target:15},{item:'windstep',target:2},
    {item:'quickstrike',target:2},{item:'fire_converter',target:2}];
  const quote=restockBatchQuote(s.inventory,c,lines);
  assert.ok(quote.affordable);
  assert.deepEqual(quote.lines.slice(1).map(row=>[row.shared,row.buy]),[[true,2],[true,2],[true,2]]);
  const request={type:'supply-restock',ids:[c.id],lines,expected:quote.key};
  const before=s.inventory.zeny;
  assert.equal(command(s,request),null);
  assert.equal(s.inventory.zeny,before-quote.cost);
  assert.equal(carriedSupply(c,'blue_potion'),15);
  for(const id of ['windstep','quickstrike','fire_converter']) {
    assert.equal(supplyStock(s.inventory,id),2);
    assert.equal(carriedSupply(c,id),0);
  }
  assert.match(command(s,request),/Supplies changed/);
});

test('legacy shared boost quote checks limits and insufficient funds before buying',()=>{
  const {s,c}=setup(); s.inventory.zeny=1;
  const lines=[{item:'windstep',target:2}];
  const q=restockBatchQuote(s.inventory,c,lines);
  assert.equal(q.affordable,false);
  assert.match(command(s,{type:'supply-restock',ids:[c.id],lines,expected:q.key}),/Not enough Zeny/);
  assert.equal(supplyStock(s.inventory,'windstep'),0);
  assert.equal(restockBatchQuote(s.inventory,c,[{item:'windstep',target:51}]),null);
});
