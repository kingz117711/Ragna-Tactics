import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AUTO_MATERIAL_IDS,sanitizedMaterialAutoSale,receiveFieldMaterial} from '../src/material-auto-sell.js';
const id='Mushroom Spore';
const state=(count=0,tog=true,zeny=20)=>({inventory:{materialAutoSale:tog?{entries:[[id,1,100]]}:null,materials:{[id]:count},zeny}});
test('only allowlisted, priced ordinary materials may use a valid whole keep target',()=>{
  for(const key of AUTO_MATERIAL_IDS) assert.ok(sanitizedMaterialAutoSale({entries:[[key,1,100]]}));
  for(const entry of [['Jellopy',1,100],['Oridecon',1,100],['Unripe Apple',1,100],[id,2,100],[id,1,-1],[id,1,10.1]]) assert.equal(sanitizedMaterialAutoSale({entries:[entry]}),null);
  assert.equal(sanitizedMaterialAutoSale({entries:[[id,1,0],[id,1,0]]}),null);
});
test('only newly acquired quantity above the keep threshold sells',()=>{
  const s=state(99);
  assert.equal(receiveFieldMaterial(s,id,2,true),1);
  assert.equal(s.inventory.materials[id],100);assert.equal(s.inventory.zeny,21);
  const old=state(300);
  assert.equal(receiveFieldMaterial(old,id,1,true),1);
  assert.equal(old.inventory.materials[id],300);
});
test('disabled, special, protected, and full wallet drops stay in bag',()=>{
  const cases=[[state(100,false),id,true],[state(100),id,false],[state(100),'Jellopy',true],[state(100,true,1_000_000_000_000),id,true]];
  for(const [s,key,regular] of cases){
    const before=s.inventory.materials[key]||0, zeny=s.inventory.zeny;
    assert.equal(receiveFieldMaterial(s,key,2,regular),0);
    assert.equal(s.inventory.materials[key],before+2);
    assert.equal(s.inventory.zeny,zeny);
  }
});

import {createGame,command,stats} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
test('confirmed rules survive saves; malformed rules disable without moving any stock',()=>{
  const s=createGame(82);s.inventory.materials[id]=200;
  const rule={entries:[[id,1,100]]};
  assert.equal(command(s,{type:'material-auto-sell',rule}),null);
  assert.equal(s.inventory.materials[id],200);
  assert.deepEqual(decodeSave(encodeSave(s)).state.inventory.materialAutoSale,rule);
  const damaged=JSON.parse(encodeSave(s));damaged.state.inventory.materialAutoSale={entries:[[id,99,100]]};
  const read=decodeSave(JSON.stringify(damaged)).state;
  assert.equal(read.inventory.materialAutoSale,undefined);
  assert.equal(read.inventory.materials[id],200);
  assert.equal(command(s,{type:'material-auto-sell',rule:null}),null);
});
test('live damage path pays normally regardless of setting, except opted-in material from regular kill',()=>{
  const initial=createGame(71),c=initial.characters[0];
  Object.assign(c,{job:'runeKnight',jobLevel:60,level:120,skills:{bash:5},activeSkills:['bash'],activeSkill:'bash'});
  assert.equal(command(initial,{type:'deploy',mapId:'meadow',ids:[c.id]}),null);
  initial.maps={meadow:initial.maps.meadow};initial.inventory.materials[id]=100;
  const kill=(enabled,elite)=>{
    const s=structuredClone(initial),c=s.characters[0],m=s.maps.meadow.monsters.find(v=>!v.isFieldMvp&&!v.isMiniBoss);
    Object.assign(c,{x:m.x,y:m.y,cooldown:0,skillTimers:{},attackFlash:0,hp:stats(c).hp,sp:stats(c).sp});
    Object.assign(m,{kind:'spore',isElite:elite,hp:1,rewarded:false,respawn:0,timer:60});
    if(enabled) assert.equal(command(s,{type:'material-auto-sell',rule:{entries:[[id,1,100]]}}),null);
    assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null);
    assert.equal(command(s,{type:'skill',ids:[c.id]}),null);assert.equal(m.rewarded,true);
    return s;
  };
  const off=kill(false,false),on=kill(true,false);
  assert.equal(off.inventory.materials[id],101);assert.equal(on.inventory.materials[id],100);
  assert.equal(on.inventory.zeny-off.inventory.zeny,1);
  assert.equal(on.seed,off.seed); assert.equal(on.nextId,off.nextId);
  for(const key of ['cards','items','gearItems']) assert.deepEqual(on.inventory[key],off.inventory[key]);
  const elite=kill(true,true),eliteOff=kill(false,true);
  assert.equal(elite.inventory.materials[id],101);assert.equal(elite.inventory.zeny,eliteOff.inventory.zeny);
});
