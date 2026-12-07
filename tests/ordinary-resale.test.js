import test from 'node:test';
import assert from 'node:assert/strict';
import {ordinaryResalePrice} from '../src/ordinary-resale.js';
import {createGame,command,shopPrice,sellPrice} from '../src/sim.js';
import {GEAR_ITEMS} from '../src/data.js';
import {isCuratedSetGear,quoteAutoSaleDrop,isAutoSaleItem} from '../src/trade-in.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

test('cheap gear and curated sets keep exact payouts, high ordinary quotes compress',()=>{
 assert.equal(ordinaryResalePrice(5000,false),5000);
 assert.equal(ordinaryResalePrice(24000,false),7850);
 assert.equal(ordinaryResalePrice(24000,true),24000);
 assert.equal(sellPrice('bone_helm_5017'),7850);
 assert.equal(sellPrice('cotton_shirt'),Math.floor(shopPrice('cotton_shirt')*.5));
 assert.equal(ordinaryResalePrice(4999,false),4999);
 assert.ok(ordinaryResalePrice(7000,false)>ordinaryResalePrice(6000,false));
 assert.ok(ordinaryResalePrice(24000,false)<11650);
 const curated=Object.keys(GEAR_ITEMS).filter(k=>isCuratedSetGear(GEAR_ITEMS[k]));
 assert.ok(curated.length>0);
 for(const id of curated)assert.equal(sellPrice(id),Math.floor(shopPrice(id)*.5));
});

test('stale bulk quote fails without moving zeny or gear, fresh quote sells the exact instance',()=>{
 const s=createGame(41);
 const uid='new-bone-helm';
 s.inventory.gearItems.push({uid,itemId:'bone_helm_5017',refine:0,cards:[],affixes:[]});
 assert.match(command(s,{type:'gear-sell-bulk',uids:[uid],expectedZeny:11650}),/quote changed/);
 assert.equal(s.inventory.zeny,150);
 assert.ok(s.inventory.gearItems.some(o=>o.uid===uid));
 assert.equal(command(s,{type:'gear-sell-bulk',uids:[uid],expectedZeny:7850}),null);
 assert.equal(s.inventory.zeny,8000);
});

test('changed auto-sale quotes do not sell at an unapproved lower price after reload',()=>{
 const id=['circlet','silk_robe','glove'].find(k=>isAutoSaleItem(k)&&Math.floor(shopPrice(k)*.5)!==sellPrice(k));
 assert.ok(id);
 const s=createGame(41);
 const baseline=Math.floor(shopPrice(id)*.5);
 const previous=5000+Math.floor((baseline-5000)*.35);
 assert.ok(previous>sellPrice(id));
 s.inventory.autoSale={maxAffixes:0,entries:[[id,previous]]};
 const restored=decodeSave(encodeSave(s,1000),1000).state;
 const item={itemId:id,uid:'fresh-auto-drop',refine:0,cards:[],affixes:[]};
 assert.equal(quoteAutoSaleDrop(restored,item,sellPrice),0);
 assert.equal(command(restored,{type:'gear-auto-sell',rule:{maxAffixes:0,entries:[[id,sellPrice(id)]]}}),null);
 assert.equal(quoteAutoSaleDrop(restored,item,sellPrice),sellPrice(id));
});
