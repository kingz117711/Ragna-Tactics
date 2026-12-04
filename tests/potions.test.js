import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame,command,stats,tick,character} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {POTIONS,carriedPotion,potionCarry,potionRestore,takePotion} from '../src/potions.js';

const purchase=(s,potion,quantity)=>command(s,{type:'buy-potion-stock',potion,quantity});
const move=(s,owner,potion,quantity,direction='carry')=>command(s,{type:'move-potion-stock',owner,potion,quantity,direction});

test('a bulk order can supply three separate 100-count stocks, leaving 200 shared',()=>{
  const s=createGame(); s.characters.push(character('c3','Test')); s.inventory.zeny=100000;
  for(const c of s.characters)c.potions=0;
  assert.equal(purchase(s,'red_potion',500),null);
  assert.equal(purchase(s,'blue_potion',500),null);
  assert.equal(s.inventory.zeny,40000);
  for(const c of s.characters) {
    assert.equal(move(s,c.id,'red_potion',100),null);
    assert.equal(move(s,c.id,'blue_potion',100),null);
    assert.equal(potionCarry(c,'hp'),100);
    assert.equal(potionCarry(c,'sp'),100);
  }
  assert.equal(s.inventory.items.red_potion,200);
  assert.equal(s.inventory.items.blue_potion,200);
});

test('caps apply across tiers; bad purchases, level gates and in-field transfers are atomic',()=>{
  const s=createGame(); s.inventory.zeny=100000; const c=s.characters[0];
  assert.equal(purchase(s,'orange_potion',100),null);
  assert.match(move(s,c.id,'orange_potion',90),/Lv. 35/);
  c.level=35;
  assert.equal(move(s,c.id,'orange_potion',90),null);
  assert.match(move(s,c.id,'orange_potion',1),/up to 100 HP/);
  assert.equal(s.inventory.items.orange_potion,10);
  assert.match(purchase(s,'orange_potion',1.5),/whole quantity/);
  c.mapId='meadow';
  assert.match(move(s,c.id,'orange_potion',2,'return'),/camp/);
  c.mapId=null;
  assert.equal(move(s,c.id,'orange_potion',2,'return'),null);
  assert.equal(s.inventory.items.orange_potion,12);
  assert.equal(potionCarry(c,'hp'),98);
});

test('auto-use chooses an adequate carried tier and never uses someone else’s or banked stock',()=>{
  const s=createGame();const [a,b]=s.characters;
  a.level=150;
  a.potionStock={orange_potion:1,royal_hp_potion:1,royal_sp_potion:1};
  b.potionStock={azure_potion:1}; s.inventory.items.blue_potion=55;
  assert.equal(takePotion(a,'hp',3000,2500).id,'red_potion');
  assert.equal(takePotion(a,'hp',3000,120).id,'royal_hp_potion');
  assert.equal(takePotion(a,'sp',1000,120).id,'royal_sp_potion');
  assert.equal(takePotion(a,'sp',1000,120),null);
  assert.equal(carriedPotion(b,'azure_potion'),1);
  assert.equal(s.inventory.items.blue_potion,55);
});

test('legacy oversized red stock migrates without losing shared blue or red; tier stock saves and reloads',()=>{
  const s=createGame();const c=s.characters[0]; c.potions=125;
  s.inventory.items.red_potion=45; s.inventory.items.blue_potion=700;
  const saved=at=>encodeSave(s,at);
  const modern=decodeSave(saved(2000)).state;
  assert.equal(modern.characters[0].potions,100);
  assert.equal(modern.inventory.items.red_potion,70);
  assert.equal(modern.inventory.items.blue_potion,700);
  modern.characters[0].level=150;
  modern.inventory.items.royal_sp_potion=40;
  assert.equal(move(modern,'c1','royal_sp_potion',25),null);
  const reload=decodeSave(encodeSave(modern,3000)).state;
  assert.equal(reload.inventory.items.red_potion,70);
  assert.equal(reload.inventory.items.royal_sp_potion,15);
  assert.equal(carriedPotion(reload.characters[0],'royal_sp_potion'),25);
});
