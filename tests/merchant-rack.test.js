import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_SHOP, GEAR_ITEMS} from '../src/data.js';
import {createGame, stats, command, shopPrice} from '../src/sim.js';
import {merchantBaseStats, merchantComparison} from '../src/merchant-rack.js';

test('merchant exposes base stats without displaying invented or absent item metadata',()=>{
  for(const id of GEAR_SHOP){
    assert.notEqual(merchantBaseStats(GEAR_ITEMS[id],true).join(''),'');
    assert.doesNotMatch(merchantBaseStats(GEAR_ITEMS[id]).join(' '),/NaN|undefined|null/);
    assert.ok((GEAR_ITEMS[id].equipLevel||0)<=80);
  }
  const incomplete={slot:'weapon',atk:18,matk:0};
  assert.deepEqual(merchantBaseStats(incomplete),['ATK 18','0 card sockets']);
  assert.deepEqual(merchantBaseStats({slot:'armor',def:15,mdef:4,vit:2},true),['DEF 15','MDEF 4','VIT +2']);
});

test('comparison uses actual worn rolls, refinement and cards but does not change state or the shop purchase',()=>{
  const state=createGame(), [c]=state.characters; state.inventory.zeny=10000;
  const knife=state.inventory.gearItems.find(i=>i.itemId==='knife');
  Object.assign(knife,{refine:3,affixes:[{id:'mighty',value:7}],cards:['skeleton'],cardStars:[0]});
  assert.equal(command(state,{type:'gear-equip',ids:[c.id],item:'knife',slot:'weapon',uid:knife.uid}),null);
  const snapshot=JSON.stringify(state), result=merchantComparison(c,'knife_1201');
  assert.equal(result.current,knife);
  assert.equal(result.slot,'weapon');
  assert.ok(result.before.atk>result.after.atk);
  assert.equal(result.after.atk,stats({...c,gear:{...c.gear,weapon:{itemId:'knife_1201',cards:[],refine:0}}}).atk);
  assert.equal(JSON.stringify(state),snapshot);
  const balance=state.inventory.zeny, seed=state.seed;
  assert.equal(command(state,{type:'gear-buy',item:'knife_1201'}),null);
  const purchase=state.inventory.gearItems.at(-1);
  assert.deepEqual([purchase.itemId,purchase.refine,purchase.affixes,(purchase.cards || [])],['knife_1201',0,[],[]]);
  assert.equal(state.inventory.zeny,balance-shopPrice('knife_1201'));
  assert.equal(state.seed,seed);
});

test('comparison explains requirements and supports individually comparing accessory slots',()=>{
  const state=createGame(), [c]=state.characters; state.inventory.zeny=10000;
  assert.match(merchantComparison(c,'bow').error,/Base Lv./);
  c.level=80;
  const accessory=GEAR_SHOP.find(id=>GEAR_ITEMS[id].slot?.startsWith('accessory')&&!GEAR_ITEMS[id].classes);
  assert.ok(accessory);
  assert.equal(merchantComparison(c,accessory,'accessory2').slot,'accessory2');
  assert.deepEqual(merchantComparison(c,accessory).slots,['accessory1','accessory2']);
});
