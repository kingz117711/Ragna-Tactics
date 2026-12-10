import assert from 'node:assert/strict';
import {test} from 'node:test';
import {startSoloFight,soloOrder,stepSoloFight,normalizeSoloFight} from '../cloudflare/solo-mvp/fight.js';
import {soloRoster} from '../cloudflare/solo-mvp/roster.js';
import {thanatosSoulSealStatus,applySoloMvpOutcome,command,addGearToBag} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {soloTestPartySave} from './fixtures/mvp-native-replay.mjs';
import {endgameDriver} from './fixtures/mvp-endgame-driver.mjs';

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


test('expedition pays native gear once and uses Armory only as an admitted fallback',()=>{
 for(const [kind,mapId,native] of [['thanatos','thanatos-tower','dragon_breath_2527'],['baphomet','arena',null]]){
  for(const armoryGear of [undefined,false,true]){
   const s=soloTestPartySave(kind);
   const priorBoots=addGearToBag(s,'armory_set_140_guard_footwear',[{id:'fleet_footwear',value:7}]);
   const count=s.inventory.gearItems.length;
   assert.equal(applySoloMvpOutcome(s,{mapId,bossKind:kind,field:false,expectedDefeats:0,respawnSeconds:1800,
    hit:{kind,killer:'c1',contributors:{c1:150}},party:structuredClone(s.characters),armoryGear}),true);
   const drops=s.inventory.gearItems.slice(count),readback=decodeSave(encodeSave(s)).state;
   if(native)assert.deepEqual(drops.map(g=>g.itemId),[native]);
   else if(armoryGear){
    assert.equal(drops.length,1);
    assert.match(drops[0].itemId,/^armory_/);
    assert.deepEqual(drops[0].affixes,[]);
    assert.equal(s.inventory.equipment.sanctuary,1,'fixed first-clear milestone is paid separately');
   }else assert.deepEqual(drops,[]);
   assert.deepEqual(readback.inventory.gearItems.find(g=>g.uid===priorBoots.uid).affixes,[{id:'fleet_footwear',value:7}]);
  }
 }
});
