import {fieldEnchantLedger,setFieldEnchantAdmission,setPlainEnchantDropsAdmission} from '../src/field-enchant-dust.js';
import {BALANCED_ENCHANT_DUST_COST,FIELD_ENCHANT_YIELD} from '../src/gear-enchant-rules.js';
// Exercise real movement, deployment, and ordinary fights. Compare the same
// item with/without Fleet so DEF, DEX, ASPD and all other gear are identical.
import assert from 'node:assert/strict';
import {createGame,command,tick,stats,autoAllocationPlan,settleOffline} from '../src/sim.js';
import {JOBS,MAPS,STEP,baseNeed} from '../src/data.js';
import {onFloor,planManualRoute} from '../src/dungeon-navigation.js';
import {setCarriedSupply,carriedSupply,POTION_IDS,SUPPLY_CATALOG} from '../src/travel-supplies.js';
import {cardForMonster,encounterCardRate,FIELD_CARD_RARITY} from '../src/field-card-expansion.js';

const compareDust=process.env.RT_COMPARE_ROUTES==='dust';
const dustOfflineOnly=compareDust&&process.env.RT_DUST_OFFLINE_ONLY==='1';
const SECONDS=Math.max(10,Math.min(compareDust?14400:3600,Number(process.env.RT_COMBAT_SECONDS)||45));
if(compareDust){setFieldEnchantAdmission(true);setPlainEnchantDropsAdmission(true);}
const longRun=process.env.RT_COMPARE_ROUTES==='supplies';
const carryPerType=compareDust?500:longRun?100:40;
const supplyKit=process.env.RT_SUPPLY_KIT??'standard';
assert.ok(supplyKit==='standard'||(longRun&&supplyKit==='strong'),'Apply the strong kit only in the supply comparison');
const stockedPotions=supplyKit==='strong'?['white_potion','concentrated_sp']:['red_potion','blue_potion'];
const early=process.env.RT_COMBAT_PHASE==='early';
const compareHealing=process.env.RT_COMPARE_HEALING==='1';
const compareGx=process.env.RT_COMPARE_GX==='1';
const routeMode=process.env.RT_COMPARE_ROUTES;
const compareCards=routeMode==='cards';
const compareRoutes=compareDust||routeMode==='1'||routeMode==='refine'||compareCards||longRun;
const dustCases=(process.env.RT_DUST_OVERLEVEL==='1'?[[145,140,'meadow',0]]:
 [[25,0,'meadow',0],[55,0,'geffen-dungeon',0],[108,90,'magma-2f',0],[145,140,'biolabs-vanguard',0]])
 .filter(c=>!process.env.RT_DUST_MAP||process.env.RT_DUST_MAP.split(',').includes(c[2]));
const routeCases=compareDust?dustCases:longRun?[[50,0,'geffen-dungeon',0],[125,115,'thanatos-gallery',0]]:routeMode==='refine'?[[108,90,'magma-dungeon',0],[108,90,'magma-2f',0]]:compareCards?[[98,90,'glast-heim',0],[112,90,'thor-volcano',0],[140,140,'biolabs-arcane',0]]:[[50,0,'pyramid-crypt',0],[50,0,'sphinx-hall',0],[50,0,'geffen-dungeon',0],
 [125,115,'rachel-inner',0],[125,115,'thanatos-gallery',0],[125,115,'biolabs-1f',0]];
const refineMaterials=['phracon','emveretarcon','elunium','oridecon','bradium','carnium'];
const sumRecord=obj=>Object.values(obj||{}).reduce((a,b)=>a+b,0);
const baseProgress=c=>c.exp+Array.from({length:c.level-1},(_,i)=>baseNeed(i+1)).reduce((a,b)=>a+b,0);
assert.ok(!compareGx||(!early&&!compareHealing),'Run GX as a separate late field case');
const cases=early?[[25,0,'payon-sanctum',0],[50,0,'pyramid-crypt',0],[75,0,'clock-belfry',0]]:[[99,90,'glast-heim',6],[125,115,'rachel-inner',9],[150,140,'biolabs-vanguard',14]];
const roles=[['runeKnight','knight-spear','spear',{hundred_spear:5,ignition_break:5,spiral_pierce:5}],['archBishop','ab-covenant','rod',{highness_heal:5,coluceo_heal:5}],['guillotineCross','gc-ripper','katar',{sonic_blow:10,rolling_cutter:5,cross_ripper_slasher:5}],['ranger','ranger-arrowstorm','bow',{arrow_storm:5,aimed_bolt:10}],['warlock','wizard-storm','staff',{wl_crimson_rock:5,chain_lightning:5}]];
const earlyRoles=[
 ['swordsman','swordsman-vanguard','sword',{bash:5,magnum_break:5}],
 ['acolyte','acolyte-healer','mace',{heal:10,holy_light:5}],
 ['thief','thief-assassin','knife',{envenom:5,sand_attack:5}],
 ['archer','archer-volley','bow',{double_strafe:5,arrow_shower:5}],
 ['mage','mage-bolts','rod',{fire_bolt:5,cold_bolt:5}],
];
const midRoles=[
 ['knight','knight-spear','armory_weapon_spear_50',{pierce:10,brandish_spear:5}],
 ['priest','priest-support','rod',{heal:10,sanctuary:5}],
 ['assassin','assassin-katar','armory_weapon_katar_50',{sonic_blow:10,grimtooth:5}],
 ['hunter','sniper-auto','armory_weapon_bow_50',{double_strafe:10,arrow_shower:10}],
 ['wizard','wizard-storm','rod',{storm_gust:5,lord_of_vermilion:5}],
];
const instance=(id,refine=0,affixes=[])=>({uid:id,itemId:id,refine,affixes});
function run([level,tier,mapId,roll],seed,count,fleet,healing=true,gxMode=null,offline=false){
 const s=createGame(seed);
 const sample=structuredClone(s.characters[0]);
 while(s.characters.length<count){
  const i=s.characters.length;
  s.characters.push({...structuredClone(sample),id:'bench'+i,name:'Bench '+i});
 }
 const roster=s.characters.slice(0,count);
 const lineup=gxMode?[roles[2],roles[1],roles[0],roles[3],roles[4]]:roles;
 for(const [i,c] of roster.entries()){
  const starter=early||level<90;
  let [job,buildId,weapon,skills]=(starter?(level===25?earlyRoles:midRoles):lineup)[i];
  if(gxMode==='daggers'&&i===0){
    buildId='gc-sustain';weapon='dagger';
    skills={cross_impact:5,gc_dark_claw:5,sonic_blow:10};
  }
  const activeSkills=Object.keys(skills).filter(k=>healing||!['heal','sanctuary','highness_heal','coluceo_heal'].includes(k));
  const w=instance(starter&&level===50&&weapon.startsWith('armory_weapon_')?earlyRoles[i][2]:starter?weapon:'armory_weapon_'+weapon+'_'+tier,starter?0:5),boots=instance(starter?'sandal':'armory_set_'+tier+'_ranged_footwear',0,fleet?[{id:'fleet_footwear',value:roll}]:[]);
  w.uid+=':'+c.id;boots.uid+=':'+c.id;
  const gxLead=gxMode!==null&&i===0;
  if(gxLead)Object.assign(w,{refine:gxMode==='katar'?14:13,cards:['mobster','sedora']});
  const offhand=gxLead&&gxMode==='daggers'?instance('armory_weapon_dagger_150',9):null;
  if(offhand)offhand.uid+=':off';
  Object.assign(c,{job,buildId,level,jobLevel:JOBS[job].jobLevelCap,skills,activeSkills,activeSkill:activeSkills[0]??null,
    gear:{weapon:w,footwear:boots,...(offhand?{offhand}:{})},autoBuffs:[],autoBuffEnabled:false,attributes:{}});
  c.attributes=autoAllocationPlan(c);
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  c.tactics={...c.tactics,autoSkill:true,retreatAt:0,potionAt:.50,spPotionAt:.33};
  for(const id of stockedPotions)setCarriedSupply(c,id,carryPerType,{expanded:compareDust});
 }
 const ids=roster.map(c=>c.id),lead=roster[0];
 if(count>1)assert.equal(command(s,{type:'party',ids}),null);
 assert.equal(command(s,{type:'deploy',ids,mapId}),null);
 // Time natural travel through a real field without fighting on the route.
 const zones=MAPS[mapId].zones,preferred=routeMode==='refine'&&mapId==='magma-2f'?'Flame Vent':
  compareCards?({'glast-heim':'Chivalry Nave','thor-volcano':'Salamander Crucible','biolabs-arcane':'Sniper Catwalk'})[mapId]:null;
 const zone=[...zones].sort((a,b)=>Number(b.label===preferred)-Number(a.label===preferred)).find(z=>onFloor(mapId,z)&&planManualRoute(mapId,lead,z)?.length), field=s.maps[mapId],enemies=field.monsters;
 assert.ok(zone,mapId+' needs a reachable hunt zone');
 field.monsters=[]; const idleMaps=new Set(Object.keys(s.maps).filter(id=>id!==mapId));
 assert.equal(command(s,{type:'move',ids:[lead.id],mapId,point:{x:zone.x,y:zone.y}}),null);
 let pathSteps=0;
 while(lead.order==='move'&&pathSteps<800){tick(s,STEP,{effects:false,idleMaps});pathSteps++;}
 assert.equal(lead.order,'hold');
 // Fixed initial fighting positions for the isolated combat part.
 field.monsters=enemies;
 for(const [i,c] of roster.entries()){
   Object.assign(c,{x:lead.x+(i?i*.14:0),y:lead.y,order:'farm',home:{x:lead.x,y:lead.y}});
   c.autoBattle={...c.autoBattle,enabled:true};
 }
 const killStart=s.milestones.enemiesDefeated||0;
 const countByType=()=>Object.fromEntries(POTION_IDS.map(id=>[id,roster.reduce((total,c)=>total+carriedSupply(c,id),0)]));
 const startingPots=countByType();
 const potionsUsedByType=()=>Object.fromEntries(Object.entries(countByType()).map(([id,remaining])=>[id,startingPots[id]-remaining]));
 const totalPotionsUsed=()=>sumRecord(potionsUsedByType());
 const expStart=roster.map(baseProgress),materialStart=sumRecord(s.inventory.materials),cardStart=sumRecord(s.inventory.cards),gold=s.inventory.zeny,gearStart=s.inventory.gearItems.length;
 const ore=()=>Object.fromEntries(refineMaterials.map(k=>[k,(s.inventory.items[k]||0)+(s.inventory.materials[k[0].toUpperCase()+k.slice(1)]||0)]));
 const oreStart=ore();
 const dust=()=>{
   const kills=fieldEnchantLedger(s).earned;
   const expected=Object.entries(kills).reduce((total,[rank,n])=>{
     const [rate,yieldPerDrop]=FIELD_ENCHANT_YIELD[rank];return total+n*rate*yieldPerDrop;
   },0);
   const perHour=3600/SECONDS*expected;
   return {killsByRank:kills,expectedDust:+expected.toFixed(2),expectedDustPerHour:+perHour.toFixed(2),
     forecastMinutesPerRoll:perHour>0?+(60*BALANCED_ENCHANT_DUST_COST/perHour).toFixed(1):null};
 };
 const routeRewards=()=>({...(compareDust?dust():{}),expPerCharacter:roster.map((c,i)=>baseProgress(c)-expStart[i]),
   materials:sumRecord(s.inventory.materials)-materialStart,cards:sumRecord(s.inventory.cards)-cardStart,
   rawZeny:s.inventory.zeny-gold,equipment:s.inventory.gearItems.length-gearStart,
   ore:Object.fromEntries(Object.entries(ore()).map(([k,v])=>[k,v-oreStart[k]]))});
 let lowestHp=1,lowestSp=1;
 const firstEmpty={};
 if(offline){
  const result=settleOffline(s,SECONDS);
  const used=potionsUsedByType();
  for(const [field,effect] of [['potions','hp'],['spPotions','sp']]){
   const deducted=POTION_IDS.filter(id=>SUPPLY_CATALOG[id].effect===effect).reduce((n,id)=>n+used[id],0);
   assert.equal(result.characters.reduce((n,c)=>n+c[field],0),deducted,effect+' accounting must match deducted stock');
  }
  return {level,mapId,zone:zone.label,count,offline:true,seed,kills:result.kills,
    potionsUsed:totalPotionsUsed(),potionsUsedByType:potionsUsedByType(),...routeRewards()};
 }
 let knockdowns=0;
 const previouslyDown=new Set();
 let alreadyRewarded=new Set(field.monsters.filter(m=>m.rewarded).map(m=>m.id));
 const chaseTrials={};
 let firstKill=null;
 for(let step=0;step<SECONDS/STEP;step++){
   tick(s,STEP,{effects:false,idleMaps});
   if(compareCards){
    const rewarded=new Set();
    for(const m of field.monsters)if(m.rewarded){
     rewarded.add(m.id);
     const id=cardForMonster(m.kind);
     if(!alreadyRewarded.has(m.id)&&!m.isMiniBoss&&!m.isFieldMvp&&FIELD_CARD_RARITY[id]==='chase'){
      chaseTrials[id]??={normal:0,elite:0};
      chaseTrials[id][m.isElite?'elite':'normal']++;
     }
    }
    alreadyRewarded=rewarded;
   }
   if(firstKill===null&&(s.milestones.enemiesDefeated||0)>killStart)firstKill=+((step+1)*STEP).toFixed(1);
   if(!compareDust)for(const c of roster){
    const currentStats=stats(c);
    lowestHp=Math.min(lowestHp,c.hp/currentStats.hp);
    lowestSp=Math.min(lowestSp,c.sp/currentStats.sp);
   }
   if(longRun) for(const id of stockedPotions){
    if(firstEmpty[id]===undefined&&roster.some(c=>carriedSupply(c,id)===0))firstEmpty[id]=+((step+1)*STEP).toFixed(1);
   }
   for(const c of roster){
    if(c.hp<=0){if(!previouslyDown.has(c.id))knockdowns++;previouslyDown.add(c.id);}
    else previouslyDown.delete(c.id);
   }
 }
 return {level,mapId,zone:zone.label,count,fleet,healing,gxMode,seed,walkBonus:stats(lead).footwearWalkPct,timeToZone:+(pathSteps*STEP).toFixed(1),firstKill,
   kills:(s.milestones.enemiesDefeated||0)-killStart,potionsUsed:totalPotionsUsed(),potionsUsedByType:potionsUsedByType(),down:roster.filter(c=>c.hp<=0).length,
   knockdowns,...(compareRoutes?routeRewards():{}),
   ...(compareCards?{chaseTrials:Object.fromEntries(Object.entries(chaseTrials).map(([cardId,n])=>[cardId,{...n,
     meanDrops:n.normal*encounterCardRate({cardId})+n.elite*encounterCardRate({cardId,isElite:true})}]))}:{}),...(longRun?{firstEmpty}:{}),lowestHpPct:Math.round(lowestHp*100),lowestSpPct:Math.round(lowestSp*100)};
}
const samples=[];
for(const row of compareRoutes?routeCases:compareGx?cases.filter(c=>c[0]===150):cases)for(const count of compareDust&&process.env.RT_DUST_COUNT?[Number(process.env.RT_DUST_COUNT)]:compareHealing?[5]:[1,5])for(const seed of (compareDust&&process.env.RT_DUST_SEED?[Number(process.env.RT_DUST_SEED)]:[31,107]))
 for(const fleet of early||compareHealing||compareGx||compareRoutes?[false]:[false,true])for(const healing of compareHealing?[true,false]:[true])
  for(const gxMode of compareGx?['katar','daggers']:[null])for(const offline of dustOfflineOnly?[true]:compareRoutes&&!compareCards?[false,true]:[false])
   {const sample=run(row,seed,count,fleet,healing,gxMode,offline);samples.push(sample);if(process.env.RT_COMBAT_LOG==='1')console.error(JSON.stringify(sample));}
if(compareRoutes&&!compareCards&&!dustOfflineOnly){
 const fields=[...(compareDust?['killsByRank','expectedDust']:[]),'kills','potionsUsed','potionsUsedByType','expPerCharacter','materials','cards','rawZeny','equipment','ore'];
 for(let i=0;i<samples.length;i+=2){
  const [active,away]=samples.slice(i,i+2);
  assert.deepEqual([active.mapId,active.count,active.seed],[away.mapId,away.count,away.seed]);
  for(const key of fields)assert.deepEqual(active[key],away[key],`${active.mapId} ${active.count} crew seed ${active.seed}: ${key}`);
 }
}
console.log(JSON.stringify({secondsCombat:SECONDS,supplyKit,samples},null,2));
