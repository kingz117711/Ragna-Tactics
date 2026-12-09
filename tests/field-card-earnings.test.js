import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame,command,tick,settleOffline } from '../src/sim.js';
import { MAPS,MONSTERS } from '../src/data.js';
import { decodeSave,encodeSave } from '../src/persistence.js';
import { setStagedFieldTracking,trackStagedFieldKill,stagedFieldLedger,preservesStagedFieldLedger,claimStagedFieldCards } from '../src/field-card-earnings.js';
function setup(kind,elite=false){
 const s=createGame(9),[c]=s.characters;
 const map=Object.values(s.maps).find(m=>!MAPS[m.id].boss&&m.monsters.some(v=>v.kind===kind&&!v.isFieldMvp&&!v.isMiniBoss));
 const mob=map.monsters.find(v=>v.kind===kind&&!v.isFieldMvp&&!v.isMiniBoss);
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:map.id}),null);
 Object.assign(c,{level:150,order:'hold',attackTimer:200,autoBuffEnabled:false,x:mob.x,y:mob.y,home:{x:mob.x,y:mob.y},
 autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
 map.monsters=[mob];
 Object.assign(mob,{hp:1,rewarded:false,isElite:elite,isMiniBoss:false,statuses:{poison:{remaining:3,potency:100,sourceId:c.id}}});
 return {s,map,mob,baseline:structuredClone(s)};
}
for(const kind of ['ferus','uzhas']) for(const offline of [false,true]) test(kind+' real '+(offline?'offline':'active')+' defeat is counted, then checkpoint claim awards exactly once',()=>{
 const {s,map,mob,baseline}=setup(kind,offline);
 setStagedFieldTracking(state=>state===s);
 try{
  const report=offline?settleOffline(s,.1):null;
  if(!offline)tick(s,.1,{idleMaps:new Set(Object.keys(s.maps).filter(id=>id!==map.id))});
  assert.ok(mob.rewarded);
  assert.ok(s.inventory.materials[MONSTERS[kind].material]>0);
  assert.equal(s.inventory.cards[kind]??0,0);
  assert.equal(stagedFieldLedger(s).earned[kind][offline?'elite':'normal'],1);
  assert.equal(preservesStagedFieldLedger(baseline,s,{allowProgress:true,observedSeconds:1}),true);
  assert.equal(preservesStagedFieldLedger(baseline,s,{allowProgress:false,observedSeconds:1}),false);
  if(report)assert.ok(report.loot.every(x=>!x.name.endsWith(' Card')));
  const result=claimStagedFieldCards(s,()=>offline?.0149:.0009);
  assert.deepEqual(result.awards,{[kind]:1});
  assert.equal(result.processed,1);
  assert.equal(claimStagedFieldCards(result.state,()=>0),null);
  const restored=decodeSave(encodeSave(result.state)).state;
  assert.equal(restored.inventory.cards[kind],1);
  assert.equal(stagedFieldLedger(restored).consumed[kind][offline?'elite':'normal'],1);
 }finally{setStagedFieldTracking();}
});
test('disabled tracking and special encounter types cannot advance the eligible tally',()=>{
 const {s,map,mob}=setup('ferus');
 tick(s,.1,{idleMaps:new Set(Object.keys(s.maps).filter(id=>id!==map.id))});
 assert.ok(mob.rewarded);assert.equal(s.milestones.stagedFieldKills,undefined);
 setStagedFieldTracking(()=>true);
 try{trackStagedFieldKill(s,{kind:'ferus',isMiniBoss:true});trackStagedFieldKill(s,{kind:'ferus',isFieldMvp:true});trackStagedFieldKill(s,{kind:'poring'});}
 finally{setStagedFieldTracking();}
 assert.equal(s.milestones.stagedFieldKills,undefined);
});
test('unrelated kills, unsupported tallies and above-odds rolls cannot create awards',()=>{
 const {s,baseline}=setup('ferus');
 s.milestones.enemiesDefeated=2;
 s.milestones.stagedFieldKills={ferus:{normal:1,elite:1},uzhas:{normal:0,elite:0}};
 assert.equal(preservesStagedFieldLedger(baseline,s,{allowProgress:true,observedSeconds:1}),true);
 let i=0;const r=claimStagedFieldCards(s,()=>[.001,.015][i++]);
 assert.deepEqual(r.awards,{});
 assert.equal(claimStagedFieldCards(r.state,()=>0),null);
 s.milestones.stagedFieldKills.uzhas.normal=1;
 assert.equal(stagedFieldLedger(s),null);
});
