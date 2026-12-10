// Compare actual Solo MVP fights using disposable saves, never the live Worker.
import assert from 'node:assert/strict';
import {soloTestPartySave} from '../tests/fixtures/mvp-native-replay.mjs';
import {endgameDriver} from '../tests/fixtures/mvp-endgame-driver.mjs';
import {soloRoster} from '../cloudflare/solo-mvp/roster.js';
import {startSoloFight,soloOrder,stepSoloFight} from '../cloudflare/solo-mvp/fight.js';
import {encodeSave} from '../src/persistence.js';
import {autoAllocationPlan,command,stats,thanatosSoulSealStatus} from '../src/sim.js';
import {JOBS,SKILLS,STEP} from '../src/data.js';

const cap=1200;
const retrySeals=process.env.RT_GX_RETRY_SEALS==='1';
const seeds=process.env.RT_GX_SEEDS?.split(',').map(Number)??[41,107];
assert.ok(seeds.every(Number.isSafeInteger),'Invalid benchmark seed');
const bosses=process.env.RT_GX_MVPS?.split(',')??['baphomet','thanatos'];
assert.ok(bosses.every(id=>['baphomet','eremesMvp','thanatos'].includes(id)),'Unsupported benchmark target');
const profiles={
 katar:{buildId:'gc-ripper',main:14,skills:['cross_ripper_slasher','rolling_cutter','sonic_blow']},
 dagger:{buildId:'gc-sustain',main:13,off:9,skills:['gc_dark_claw','cross_impact','sonic_blow']},
};
const loadouts={general:['mobster','sedora'],boss:['abysmalKnight','abysmalKnight']};
function run(kind,seed,mode,cardMode){
 const test=soloTestPartySave(kind,seed),lead=test.characters[0],profile=profiles[mode];
 assert.equal(lead.job,'guillotineCross');
 lead.buildId=profile.buildId;
 lead.attributes={};
 lead.attributes=autoAllocationPlan(lead);
 const item=(slot,refine,cards=[])=>({itemId:'armory_weapon_'+mode+'_150',uid:'gx-lab-'+slot,refine,cards,affixes:[]});
 lead.gear.weapon=item('weapon',profile.main,loadouts[cardMode]);
 delete lead.gear.offhand;
 if(profile.off)lead.gear.offhand=item('offhand',profile.off);
 function train(id,want){
  const def=SKILLS[id];
  assert.ok(def,id);
  for(const [required,min] of def.prereq)train(required,min);
  const cap=JOBS[def.job].jobLevelCap;
  assert.ok(def.unlock.filter(n=>n<=cap).length>=want,id);
  lead.skills[id]=Math.max(want,lead.skills[id]||0);
 }
 for(const id of profile.skills)train(id,5);
 assert.equal(command(test,{type:'skill-preset',ids:[lead.id],skills:profile.skills}),null);
 assert.deepEqual(lead.activeSkills,profile.skills);
 lead.hp=stats(lead).hp;lead.sp=stats(lead).sp;
 const roster=soloRoster(JSON.parse(encodeSave(test)),kind,lead.id);
 const replay=startSoloFight(roster,seed);
 const drive=endgameDriver(replay.mapId,{retrySeals});
 const stock=()=>replay.s.characters.reduce((n,c)=>n+(c.potions||0)+Object.values(c.supplies||{}).reduce((a,b)=>a+b,0),0);
 const startingStock=stock(),down=new Set();
 let falls=0,result,firstShieldAt=null,shieldBrokenAt=null,sealOrders=0,rejectedSealOrders=0;
 while(replay.steps<cap/STEP){
  const snapshot={s:replay.s,bossId:replay.bossId,seconds:replay.steps*STEP,runtime:{seals:thanatosSoulSealStatus(replay.s)??replay.runtime?.seals}};
  for(const order of drive(snapshot)){
   const issue=soloOrder(replay,order);
   if(order.type==='thanatos-assign-seals'){sealOrders++;if(issue)rejectedSealOrders++;}
  }
  result=stepSoloFight(replay,4);
  const phase=replay.sealView?.phase,seconds=+(replay.steps*STEP).toFixed(1);
  if(phase==='shielded'&&firstShieldAt===null)firstShieldAt=seconds;
  if(phase==='broken'&&shieldBrokenAt===null)shieldBrokenAt=seconds;
  for(const c of replay.s.characters){
   if(c.hp<=0){if(!down.has(c.id))falls++;down.add(c.id);}else down.delete(c.id);
  }
  if(result.done)break;
 }
 return {kind,seed,mode,cardMode,clear:result.result.clear,seconds:+(replay.steps*STEP).toFixed(1),
  remainingHpPct:+(100*result.result.remainingHp/replay.initialHp).toFixed(1),potions:startingStock-stock(),falls,firstShieldAt,shieldBrokenAt,sealOrders,rejectedSealOrders};
}
const samples=[];
for(const kind of bosses)for(const seed of seeds)for(const cardMode of Object.keys(loadouts))for(const mode of Object.keys(profiles)){
 const row=run(kind,seed,mode,cardMode);
 samples.push(row);
 console.error(JSON.stringify(row));
}
console.log(JSON.stringify({capSeconds:cap,retrySeals,profiles,samples},null,2));
