import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame} from '../src/sim.js';
import {restockQuote} from '../src/restock.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {POTION_IDS,setCarriedSupply} from '../src/travel-supplies.js';
import {POTION_CARRY_PREFIX,hasPotionCarryPrefix,potionCarryShape} from '../src/potion-carry-protocol.js';

test('per-type readiness is triggered by the old reader limit, not the old gameplay limit',()=>{
 const s=createGame(22),c=s.characters[0];
 setCarriedSupply(c,'red_potion',100);
 setCarriedSupply(c,'blue_potion',100);
 const mixed=decodeSave(encodeSave(s)).state.characters[0];
 assert.deepEqual([mixed.potions,mixed.supplies.blue_potion],[100,100]);
 assert.deepEqual(potionCarryShape(s),{valid:true,needsUpgrade:false,exceedsCombined:true});
 setCarriedSupply(c,'orange_potion',1);
 const expanded=decodeSave(encodeSave(s)).state.characters[0];
 assert.deepEqual([expanded.potions,expanded.supplies.blue_potion,expanded.supplies.orange_potion],[100,100,1]);
 assert.deepEqual(potionCarryShape(s),{valid:true,needsUpgrade:true,exceedsCombined:true});
});
test('all recovery stacks classify as protected; no individual stack may exceed 100',()=>{
 const s=createGame(22);
 for(const c of s.characters)for(const id of POTION_IDS)setCarriedSupply(c,id,100);
 assert.deepEqual(potionCarryShape(s),{valid:true,needsUpgrade:true,exceedsCombined:true});
 const roundtrip=decodeSave(encodeSave(s)).state;
 for(const c of roundtrip.characters)assert.equal(c.potions+Object.values(c.supplies).reduce((a,b)=>a+b,0),600);
 s.characters[0].supplies.blue_potion=101;
 assert.throws(()=>decodeSave(encodeSave(s)));
 assert.equal(potionCarryShape(s).valid,false);
 for(const bad of [null,[],{blue_potion:1.5},{red_potion:1},{windstep:4}]){
   s.characters[0].supplies=bad;
   assert.equal(potionCarryShape(s).valid,false);
 }
 assert.equal(hasPotionCarryPrefix(POTION_CARRY_PREFIX+'{}'),true);
 assert.equal(hasPotionCarryPrefix('rt-card-v2:{}'),false);
});

test('negotiated commands pack and buy independently without enabling older clients',()=>{
 const s=createGame(42),c=s.characters[0],ids=[c.id];
 s.inventory.zeny=10000;s.inventory.items.blue_potion=100;
 c.potions=100;
 const legacy={type:'supply-transfer',ids,item:'blue_potion',quantity:100};
 assert.match(command(s,legacy),/100-potion/);
 assert.equal(command(s,{...legacy,potionCarryProtocol:1}),null);
 assert.equal(c.supplies.blue_potion,100);
 const next=restockQuote(s.inventory,c,'orange_potion',100,true);
 assert.equal(next.cost,8000);
 assert.equal(command(s,{type:'supply-restock',ids,item:next.item,target:next.target,expected:next.key,potionCarryProtocol:1}),null);
 assert.deepEqual([c.potions,c.supplies.blue_potion,c.supplies.orange_potion,s.inventory.zeny],[100,100,100,2000]);
 assert.ok(command(s,{...legacy,quantity:1,potionCarryProtocol:1}));
 assert.equal(decodeSave(encodeSave(s)).state.characters[0].supplies.orange_potion,100);
});
