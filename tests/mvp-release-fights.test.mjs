import assert from 'node:assert/strict';
import {test} from 'node:test';
import {startSoloFight,soloOrder,stepSoloFight,normalizeSoloFight} from '../cloudflare/solo-mvp/fight.js';
import {soloRoster} from '../cloudflare/solo-mvp/roster.js';
import {thanatosSoulSealStatus,applySoloMvpOutcome,command,addGearToBag,canEquipGear} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {soloTestPartySave} from './fixtures/mvp-native-replay.mjs';
import {endgameDriver} from './fixtures/mvp-endgame-driver.mjs';
import {progressionLootPool} from '../src/progression-loot.js';

test('all six release fight implementations accept native controls and clear',()=>{
 for(const kind of ['drake','ifrit','gloomUnderNight','baphomet','eremesMvp','thanatos']){
  const roster=soloRoster(JSON.parse(encodeSave(soloTestPartySave(kind))),kind,'c1');
  let fight=startSoloFight(roster,41);
  const drive=endgameDriver(fight.mapId),late=['thanatos','eremesMvp'].includes(kind);
  let result;
  for(let pulse=0;pulse<1750;pulse++){
   if(late){
    const snapshot={s:fight.s,bossId:fight.bossId,runtime:{seals:thanatosSoulSealStatus(fight.s)??fight.runtime?.seals}};
    for(const order of drive(snapshot))soloOrder(fight,order);
   }
   result=stepSoloFight(fight,8);
   fight=normalizeSoloFight(fight);
   if(result.done)break;
  }
  assert.equal(result?.result.clear,true,kind+' did not clear at '+fight.steps+' steps');
  console.log(JSON.stringify({kind,nativeSeconds:fight.steps/10}));
 }
});

test('retreat waits for actual evacuation and cannot award a card',()=>{
 const kind='drake',roster=soloRoster(JSON.parse(encodeSave(soloTestPartySave(kind))),kind,'c1');
 let fight=startSoloFight(roster,41),tick;
 assert.equal(soloOrder(fight,{type:'retreat',ids:fight.crewIds}),null);
 tick=stepSoloFight(fight,1);
 assert.equal(tick.done,false);
 assert.ok(fight.s.characters.some(c=>c.mapId===fight.mapId));
 for(let i=0;!tick.done&&i<10;i++){
  fight=normalizeSoloFight(fight);
  tick=stepSoloFight(fight,8);
 }
 assert.equal(tick.done,true);
 assert.equal(tick.result.clear,false);
 assert.ok(fight.s.characters.every(c=>c.mapId===null));
});

test('the field verifier excludes ordinary mobs and the dedicated map keeps authored adds',()=>{
 for(const kind of ['drake','baphomet']){
  const roster=soloRoster(JSON.parse(encodeSave(soloTestPartySave(kind))),kind,'c1');
  const fight=startSoloFight(roster,41);
  assert.equal(fight.s.maps[fight.mapId].monsters.length,kind==='drake'?1:1+roster.retinue.length);
  if(kind==='baphomet')assert.deepEqual(fight.s.maps[fight.mapId].monsters.slice(1).map(m=>m.id),roster.retinue.map(m=>m.id));
 }
});

test('native settlement retains an authored add payout and a teammate’s pending retreat',()=>{
 const original=soloTestPartySave('baphomet');
 const stateA=structuredClone(original),stateB=structuredClone(original);
 const fighter=structuredClone(original.characters[4]);
 const temp=structuredClone(original);
 assert.equal(command(temp,{type:'retreat',ids:[fighter.id],individual:true}),null);
 const queued=temp.characters.find(c=>c.id===fighter.id);
 assert.equal(queued.cast.kind,'retreat');
 const party=original.characters.map(c=>c.id===fighter.id?queued:c);
 const boss=stateA.maps.arena.monsters.find(m=>m.kind==='baphomet');
 const spawned=stateA.maps.arena.monsters.find(m=>m.kind==='willow');
 const data={mapId:'arena',bossKind:'baphomet',field:false,expectedDefeats:0,respawnSeconds:1800,
  hit:{kind:boss.kind,killer:'c1',contributors:{c1:150}},party};
 assert.equal(applySoloMvpOutcome(stateA,data),true);
 assert.equal(applySoloMvpOutcome(stateB,{...data,retinueHits:[{id:spawned?.id??'m90001',kind:'willow',
  x:spawned?.x??boss.x,y:spawned?.y??boss.y,killer:'c1',contributors:{c1:150}}]}),true);
 assert.ok(stateB.inventory.zeny>stateA.inventory.zeny);
 const returned=stateB.characters.find(c=>c.id===fighter.id);
 assert.equal(returned.order,'retreat');
 assert.equal(returned.cast.remaining,queued.cast.remaining);
});


test('authoritative solo settlement never creates Fleet without admission and retains existing Fleet',()=>{
 const boots='progression_140_ranged_footwear';
 for(const alreadyProtected of [false,true]){
  const s=soloTestPartySave('thanatos'),mapId='thanatos-tower';
  const field=s.maps[mapId],boss=field.monsters.find(m=>m.kind==='thanatos');
  for(const id of progressionLootPool(140)){
   if(id===boots||!s.characters.some(c=>canEquipGear(c.job,id)))continue;
   addGearToBag(s,id,alreadyProtected&&id==='progression_140_guard_footwear'?[{id:'fleet_footwear',value:7}]:[]);
  }
  for(const c of s.characters){
   if(c.gear?.footwear?.itemId===boots)delete c.gear.footwear;
  }
  const data={mapId,bossKind:boss.kind,field:false,expectedDefeats:0,respawnSeconds:1800,
   hit:{kind:boss.kind,killer:'c1',contributors:{c1:150}},party:structuredClone(s.characters)};
  assert.equal(applySoloMvpOutcome(s,data),true);
  const fresh=s.inventory.gearItems.find(g=>g.itemId===boots);
  assert.ok(fresh,'forced last unowned progression drop');
  assert.deepEqual(fresh.affixes,[]);
  const readback=decodeSave(encodeSave(s)).state;
  const fleet=readback.inventory.gearItems.filter(g=>g.affixes.some(a=>a.id==='fleet_footwear'));
  assert.equal(fleet.length,alreadyProtected?1:0);
 }
});
