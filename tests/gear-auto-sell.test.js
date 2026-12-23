import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame, command, receiveRegularFieldGear, sellPrice, stats, addGearToBag} from '../src/sim.js';
import {encodeSave,decodeSave,saveGame,loadGame} from '../src/persistence.js';
import {AUTO_SALE_IDS, MAX_TRADE_BALANCE, quoteAutoSaleDrop, isAutoSaleItem} from '../src/trade-in.js';
import {fieldSpeciesGearPool} from '../src/field-loot-policy.js';
const rule=(ids,maxAffixes=1)=>({maxAffixes,entries:ids.map(id=>[id,sellPrice(id)])});
const gear=(details={})=>({uid:'new',itemId:'knife',refine:0,affixes:[],...details});
const fixture=()=>{const s=createGame(71);s.inventory.gearItems=[];s.inventory.gear={};return s;};

test('off by default; rule confirmation is exact and never sweeps existing equipment',()=>{
  const s=fixture(); const g=addGearToBag(s,'knife');
  const original=JSON.stringify(s.inventory);
  assert.equal(s.inventory.autoSale,undefined);
  for (const invalid of [rule(['knife','knife']),rule(['clip']),rule(['knife'],4),{...rule(['knife']),entries:[['knife',1]]}]) {
    assert.match(command(s,{type:'gear-auto-sell',rule:invalid}),/Review them again/);
    assert.equal(JSON.stringify(s.inventory),original);
  }
  const selected=rule(['knife','cotton_shirt']);
  assert.equal(command(s,{type:'gear-auto-sell',rule:selected}),null);
  assert.deepEqual(s.inventory.gearItems,[g]);
  assert.deepEqual(s.inventory.gear,{knife:1});
  assert.equal(s.inventory.zeny,150);
  assert.deepEqual(decodeSave(encodeSave(s)).state.inventory.autoSale,selected);
  assert.equal(command(s,{type:'gear-auto-sell',rule:null}),null);
  assert.equal(receiveRegularFieldGear(s,'knife',[]).zeny,0);
  const invalid=JSON.parse(encodeSave(s));
  invalid.state.inventory.autoSale={entries:[['clip',1000]],maxAffixes:1};
  const safe=decodeSave(JSON.stringify(invalid)).state;
  assert.equal(safe.inventory.autoSale,undefined);
  assert.deepEqual(safe.inventory.gearItems,s.inventory.gearItems);
});

test('protects rare rolls, sets/non-allowlisted gear, locked/refined/slotted/worn, existing UID and price changes',()=>{
  const s=fixture();
  const quote=(item,price=sellPrice)=>quoteAutoSaleDrop(s,item,price);
  assert.equal(command(s,{type:'gear-auto-sell',rule:rule(['knife'])}),null);
  assert.equal(quote(gear()),sellPrice('knife'));
  assert.equal(quote(gear({affixes:[{id:'mighty',value:2}]})),0);
  for(const details of [
    {itemId:'bow'},{affixes:[{id:'mighty',value:8}]},{affixes:[{id:'toad',value:1}]},
    {affixes:[{id:'mighty',value:2},{id:'arcane',value:3}]},{saleLocked:true},
    {refine:1},{cards:['poring']}
  ]) assert.equal(quote(gear(details)),0,JSON.stringify(details));
  const lowCombo={affixes:[{id:'mighty',value:2},{id:'arcane',value:3}]};
  assert.equal(command(s,{type:'gear-auto-sell',rule:rule(['knife'],3)}),null);
  assert.equal(quote(gear(lowCombo)),0);
  assert.equal(quote(gear({affixes:[{id:'mighty',value:8},{id:'arcane',value:3}]})),0);
  assert.equal(quote(gear(),()=>sellPrice('knife')+1),0);
  s.inventory.gearItems.push(gear()); assert.equal(quote(gear()),0);
  s.inventory.gearItems.pop(); s.characters[0].gear.weapon=gear(); assert.equal(quote(gear()),0);
  delete s.characters[0].gear.weapon; s.inventory.zeny=MAX_TRADE_BALANCE;
  assert.equal(quote(gear()),0);
  assert.equal(receiveRegularFieldGear(s,'knife',[]).zeny,0);
  assert.equal(s.inventory.gearItems.length,1);
});

test('future common sale preserves IDs, discoveries, other inventory and RNG; protected pickups stay',()=>{
  const off=fixture(),on=structuredClone(off);
  assert.equal(command(on,{type:'gear-auto-sell',rule:rule(['knife'])}),null);
  const regular=[], valuable=[{id:'mighty',value:8}];
  const sold=receiveRegularFieldGear(on,'knife',regular), kept=receiveRegularFieldGear(off,'knife',regular);
  assert.equal(sold.zeny,sellPrice('knife'));
  assert.deepEqual(sold.item,kept.item);
  const a=receiveRegularFieldGear(on,'knife',valuable), b=receiveRegularFieldGear(off,'knife',valuable);
  assert.equal(a.zeny,0);assert.deepEqual(a,b);
  assert.equal(on.nextId,off.nextId);assert.equal(on.seed,off.seed);
  for(const key of ['cards','items','materials'])assert.deepEqual(on.inventory[key],off.inventory[key]);
  assert.deepEqual(on.collection,off.collection);
  assert.deepEqual(on.inventory.gearItems,[a.item]);
});

test('real regular kill auto-sells the seeded common drop, but the same elite source never does',()=>{
  const map='meadow-west',initial=fixture(),c=initial.characters[0];
  Object.assign(c,{job:'runeKnight',jobLevel:60,level:120,skills:{bash:5},activeSkills:['bash'],activeSkill:'bash'});
  assert.equal(command(initial,{type:'deploy',mapId:map,ids:[c.id]}),null);
  initial.maps={[map]:initial.maps[map]};
  const allowed=AUTO_SALE_IDS.filter(isAutoSaleItem);
  const defeat=(state,seed,elite)=>{
    const c=state.characters[0];const m=state.maps[map].monsters.find(v=>v.kind==='pupa'&&!v.isFieldMvp&&!v.isMiniBoss&&!v.isElite);
    Object.assign(c,{x:m.x,y:m.y,cooldown:0,skillTimers:{},attackFlash:0,hp:stats(c).hp,sp:stats(c).sp});
    Object.assign(m,{isElite:elite,hp:1,rewarded:false,respawn:0,timer:60});
    assert.equal(command(state,{type:'focus',ids:[c.id],targetId:m.id}),null);
    state.seed=Math.imul(seed,2654435761)>>>0;
    const result=command(state,{type:'skill',ids:[c.id]});
    if(!m.rewarded){assert.match(result||'',/Skill needs SP/);return false;}
    assert.equal(result,null);
    return true;
  };
  const make=()=>{const s=structuredClone(initial);assert.equal(command(s,{type:'gear-auto-sell',rule:rule(allowed)}),null);return s;};
  // Poring's current field pool is Armory-only. This West Prontera Pupa seed
  // awards a standard regional Knife, not a different pooled roll.
  const seed=545,off=structuredClone(initial),on=make();assert.ok(defeat(off,seed,false));
  const item=off.inventory.gearItems.find(i=>i.itemId==='knife');assert.ok(item);
  assert.ok(defeat(on,seed,false));
  assert.ok(!on.inventory.gearItems.some(i=>i.uid===item.uid));
  assert.equal(on.inventory.zeny-off.inventory.zeny,sellPrice(item.itemId));
  assert.equal(on.seed,off.seed);assert.equal(on.nextId,off.nextId);
  assert.deepEqual(on.collection,off.collection);
  assert.match(on.journal.map(j=>j.message).join(' '),/Auto-sold/);
  const elite=make(),eliteOff=structuredClone(initial);
  assert.ok(defeat(elite,seed,true));assert.ok(defeat(eliteOff,seed,true));
  assert.deepEqual(elite.inventory.gearItems,eliteOff.inventory.gearItems);
  assert.equal(elite.inventory.zeny,eliteOff.inventory.zeny);
});

// End-to-end field pickup, merchant and checkpoint path with an untouched roster.
{
const map='meadow-west', rule={maxAffixes:0,entries:['knife','cotton_shirt'].map(id=>[id,sellPrice(id)])};
function fixture({site=map,keep=true}={}){
  const s=createGame(71),c=s.characters[0];Object.assign(c,{job:'runeKnight',level:120,jobLevel:60,skills:{bash:5},activeSkills:['bash'],activeSkill:'bash'});
  const [plain]=s.inventory.gearItems.filter(g=>g.itemId==='knife');
  const keepers={plain:plain.uid};
  if(keep){
    for(const [k,mods] of Object.entries({refined:{refine:4},carded:{cards:['skeleton'],cardStars:[0]},locked:{},worn:{}})){
      const g=addGearToBag(s,'knife');Object.assign(g,mods);keepers[k]=g.uid;
      if(k==='locked')assert.equal(command(s,{type:'gear-sale-lock',uid:g.uid,locked:true}),null);
      if(k==='worn')assert.equal(command(s,{type:'gear-equip',uid:g.uid,item:'knife',slot:'weapon',ids:['c2']}),null);
    }
  }
  assert.equal(command(s,{type:'deploy',mapId:site,ids:[c.id]}),null);return {s,keepers};
}
function defeat(s,seed,{elite=false,site=map,kind='pupa'}={}){
 const [c]=s.characters,m=s.maps[site].monsters.find(m=>m.kind===kind&&!m.isElite&&!m.isFieldMvp&&!m.isMiniBoss);
 Object.assign(c,{x:m.x,y:m.y,cooldown:0,skillTimers:{},attackFlash:0,hp:stats(c).hp,sp:stats(c).sp});
 Object.assign(m,{isElite:elite,hp:1,rewarded:false,respawn:0,timer:60});
 assert.equal(command(s,{type:'focus',ids:[c.id],targetId:m.id}),null);
 s.seed=Math.imul(seed,2654435761)>>>0;
 assert.equal(command(s,{type:'skill',ids:[c.id]}),null);assert.equal(m.rewarded,true);
}
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
const names={saveKey:'qa-primary',backupKey:'qa-backup'};
const storageSnap=(s,st)=>{saveGame(st,s,123000,names);const l=loadGame(st,123000,names);assert.equal(l.warning,undefined);return l.state};
const sell=(s,uids,z)=>command(s,{type:'gear-sell-bulk',uids,expectedZeny:z});

for(const [seed,id,source] of [[545,'knife','regional'],[201,'knife','species'],[416,'cotton_shirt','shared pool']]){
 test('normal Pupa '+source+' roll conserves currency, all gear and actual checkpoints',()=>{
  const {s:on,keepers:k}=fixture({keep:false}),off=structuredClone(on),pre=structuredClone(on.inventory.gearItems);
  assert.equal(command(on,{type:'gear-auto-sell',rule}),null);defeat(on,seed);defeat(off,seed);
  const drops=off.inventory.gearItems.slice(pre.length);assert.deepEqual(drops.map(g=>g.itemId),[id]);
  assert.deepEqual(on.inventory.gearItems,pre);assert.equal(on.inventory.zeny,off.inventory.zeny+sellPrice(id));
  assert.equal(on.seed,off.seed);assert.equal(on.nextId,off.nextId);assert.deepEqual(on.collection,off.collection);
  for(const key of ['materials','cards','items','eggs','minibossTokens'])assert.deepEqual(on.inventory[key],off.inventory[key]);
  const st=mem(),saved=storageSnap(on,st);assert.equal(saved.inventory.zeny,on.inventory.zeny);assert.deepEqual(saved.inventory.gearItems,pre);
  assert.deepEqual(saved.inventory.autoSale,rule);assert.match(saved.journal[0].message,/Auto-sold/);
  assert.equal(k.plain,pre.find(g=>g.itemId==='knife').uid);
 });
}
test('bulk rescans all protected UIDs after a field sale; primary and fallback save hold either side of the single payout',()=>{
 let {s,keepers:k}=fixture(),st=mem(),z=sellPrice('knife');
 assert.equal(command(s,{type:'gear-auto-sell',rule}),null);
 // Different bag setup changes the seeded pooled draw; the regional Knife is unaffected.
 const before=structuredClone(s),off=structuredClone(s);command(off,{type:'gear-auto-sell',rule:null});defeat(s,545);defeat(off,545);
 assert.equal(s.inventory.zeny-off.inventory.zeny,z);assert.deepEqual(s.inventory.gearItems,before.inventory.gearItems);
 s=storageSnap(s,st);const first=st.getItem(names.saveKey),stable=structuredClone(s.inventory);
 for(const [p,reason] of [['refined',/Refined/],['carded',/Card slotted/],['locked',/Locked/],['worn',/not.*bag|no longer/]]){
  assert.match(sell(s,[k.plain,k[p]],z*2),reason);assert.deepEqual(s.inventory,stable);
 }
 assert.equal(s.characters[1].gear.weapon.uid,k.worn);
 assert.match(sell(s,[k.plain],z+1),/quote changed/);assert.deepEqual(s.inventory,stable);
 assert.equal(sell(s,[k.plain],z),null);assert.equal(s.inventory.zeny,stable.zeny+z);
 let saved=storageSnap(s,st);assert.equal(st.getItem(names.backupKey),first);
 assert.match(sell(saved,[k.plain],z),/no longer/);assert.equal(saved.inventory.zeny,s.inventory.zeny);
 assert.deepEqual(saved.inventory.gearItems,stable.gearItems.filter(g=>g.uid!==k.plain));
 assert.equal(saved.characters[1].gear.weapon.uid,k.worn);
 st.setItem(names.saveKey,'interrupted-test-save');const fallback=loadGame(st,123000,names);
 assert.match(fallback.warning,/previous checkpoint/i);assert.equal(fallback.state.inventory.zeny,stable.zeny);
 assert.deepEqual(fallback.state.inventory.gearItems,stable.gearItems);
});
test('same Pupa as elite never sells newly generated common items from the extra rolls',()=>{
 for(const seed of [201,416,545]){
   const {s:on}=fixture({keep:false}),off=structuredClone(on);assert.equal(command(on,{type:'gear-auto-sell',rule}),null);
   const count=on.inventory.gearItems.length;defeat(on,seed,{elite:true});defeat(off,seed,{elite:true});
   assert.deepEqual(on.inventory.gearItems.slice(count).map(x=>x.itemId),[seed===416?'cotton_shirt':'knife']);assert.deepEqual(on.inventory.gearItems,off.inventory.gearItems);
   assert.equal(on.inventory.zeny,off.inventory.zeny);assert.equal(on.journal.some(x=>x.message.includes('Auto-sold')),false);
 }
});
test('true Armory item from a normal Poring stays in the bag with every eligible common rule checked',()=>{
 const {s:on}=fixture({site:'meadow',keep:false}),off=structuredClone(on),n=on.inventory.gearItems.length;
 const all={maxAffixes:0,entries:AUTO_SALE_IDS.filter(isAutoSaleItem).map(id=>[id,sellPrice(id)])};
 assert.equal(command(on,{type:'gear-auto-sell',rule:all}),null);
 const options={site:'meadow',kind:'poring'};defeat(on,46,options);defeat(off,46,options);
 const [g]=on.inventory.gearItems.slice(n);assert.equal(g?.itemId,'armory_field_10_garment');
 assert.ok(fieldSpeciesGearPool('meadow','poring',{armory:true}).includes(g.itemId));assert.deepEqual(on.inventory.gearItems,off.inventory.gearItems);
 assert.equal(on.inventory.zeny,off.inventory.zeny);assert.deepEqual(storageSnap(on,mem()).inventory.gearItems,on.inventory.gearItems);
});
test('species and shared-pool rolls with a stale price stay in the bag even after a save',()=>{
 for(const [seed,id] of [[201,'knife'],[416,'cotton_shirt']]){
  let {s}=fixture({keep:false}),n=s.inventory.gearItems.length;s.inventory.autoSale={maxAffixes:0,entries:[[id,sellPrice(id)+1]]};
  s=storageSnap(s,mem());defeat(s,seed);assert.deepEqual(s.inventory.gearItems.slice(n).map(x=>x.itemId),[id]);
  assert.equal(s.journal.some(x=>x.message.includes('Auto-sold')),false);
 }
});
}
