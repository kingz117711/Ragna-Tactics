// Measure fixed starting-level trained duos by map in both active and true offline settlement.
// See docs/balance/CREDITED-PROGRESSION.md for the projection and limits.
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const src=pathToFileURL(process.cwd()+'/src/');
const {MAPS,skillCatalog,SKILLS,monsterMaxHp,monsterAtk,STEP,baseNeed,JOBS,GEAR_SHOP,promotionRequirement,classBuilds,skillPointsFor}=await import(new URL('data.js',src));
const {createGame,command,tick,stats,autoAllocationPlan,settleOffline,restockHuntDestination,canEquipGear}=await import(new URL('sim.js',src));

const defaultMaps=[
 [4,'meadow'],[10,'prontera-culvert-2f'],[23,'payon-sanctum'],
 [42,'pyramid-dungeon'],[61,'orc-village'],[76,'clock-belfry'],[95,'juno-field'],
 [120,'abyss-lake'],[145,'biolabs-crucible']
];
const secs=Number(process.env.SECONDS_TOTAL||600);
const seeds=(process.env.SEEDS??'41,5095').split(',').map(Number);
const style=process.env.MAPS?.split(',');
const matchedLevel=Number(process.env.MATCHED_LEVEL);
const maps=style&&Number.isInteger(matchedLevel)&&matchedLevel>=1&&matchedLevel<=150
 ?style.map(id=>[matchedLevel,id]):defaultMaps;
const lifetimeXp=c=>Array.from({length:c.level-1},(_,i)=>baseNeed(i+1)).reduce((a,b)=>a+b,0)+c.exp;
const guided=process.env.GUIDED==='1';
const {autoSkillPlan}=guided?await import(new URL('skill-training.js',src)):{};
const {restockQuote}=guided?await import(new URL('restock.js',src)):{};
const {setCarriedSupply,carriedSupply,POTION_IDS=[],SUPPLY_CATALOG,TRAVEL_PACK_PROTOCOL,supplyCarryLimit}=guided?await import(new URL('travel-supplies.js',src)):{};
const modeledRefill=process.env.REFILL==='1';
assert.ok(!modeledRefill||guided,'REFILL needs GUIDED=1');
function delayTicks(name){
 const seconds=Number(process.env[name]??0);
 assert.ok(Number.isFinite(seconds)&&seconds>=0&&seconds<=secs,
  name+' must be a non-negative delay within the sample');
 assert.ok(seconds===0||modeledRefill,name+' needs REFILL=1');
 return Math.ceil(seconds/STEP);
}
const reactTicks=delayTicks('REFILL_REACT_SECONDS'),shopTicks=delayTicks('REFILL_SHOP_SECONDS');
const travelPack=process.env.TRAVEL_PACK==='1';
assert.ok(!travelPack||guided,'TRAVEL_PACK needs GUIDED=1');
const maxStock=travelPack?Math.min(supplyCarryLimit('red_potion'),supplyCarryLimit('blue_potion')):100;
const stockTarget=Number(process.env.STOCK_COUNT??maxStock);
assert.ok(Number.isInteger(stockTarget)&&stockTarget>0&&stockTarget<=maxStock,'Invalid STOCK_COUNT');
const budget=Number(process.env.BENCH_ZENY??100000);
assert.ok(Number.isFinite(budget)&&budget>=0,'Invalid BENCH_ZENY');
const watched=['red_potion','blue_potion'];
const lightGear=process.env.LIGHT_GEAR==='1';
const oneWeaponTierBehind=process.env.WEAPON_TIER_BEHIND==='1';
const earlySpear=process.env.EARLY_SPEAR==='1';
const earnedWeapon=process.env.EARNED_WEAPON==='1';
assert.ok(!earnedWeapon||(guided&&modeledRefill&&oneWeaponTierBehind&&matchedLevel>=115),
 'EARNED_WEAPON=1 requires guided restocking, one tier behind, and Lv. 115+');
const huntMiniboss=process.env.BENCH_HUNT==='miniboss',mixedHunt=process.env.BENCH_HUNT==='mixed';
assert.ok(!process.env.BENCH_HUNT||((huntMiniboss||mixedHunt)&&earnedWeapon),'BENCH_HUNT requires EARNED_WEAPON=1 and miniboss or mixed');
const midpointRegroup=process.env.BENCH_REGROUP==='midpoint';
const markerRegroup=process.env.BENCH_REGROUP==='marker';
const regroupAfterRefill=process.env.BENCH_REGROUP==='1'||midpointRegroup||markerRegroup;
assert.ok(!markerRegroup||(style?.length===1&&style[0]==='biolabs-crucible'),'Marker probe is specific to Crucible');
const {snapToFloor}=midpointRegroup||markerRegroup?await import(new URL('dungeon-navigation.js',src)):{};
assert.ok(!regroupAfterRefill||mixedHunt,'BENCH_REGROUP requires BENCH_HUNT=mixed');
const maxDiversions=Number(process.env.MIXED_MAX_DIVERTS??100);
assert.ok(Number.isSafeInteger(maxDiversions)&&maxDiversions>0&&maxDiversions<=100,'Invalid MIXED_MAX_DIVERTS');
assert.ok(maxDiversions===100||mixedHunt,'MIXED_MAX_DIVERTS requires BENCH_HUNT=mixed');
const activeOnly=process.env.ACTIVE_ONLY==='1',offlineOnly=process.env.OFFLINE_ONLY==='1';
assert.ok(!(activeOnly&&offlineOnly),'Cannot set ACTIVE_ONLY and OFFLINE_ONLY together');
const modes=activeOnly?['active']:offlineOnly?['offline']:['active','offline'];
const targetWeapon=earnedWeapon?'progression_spear_'+(matchedLevel>=140?140:115):null;
const maxRefills=Number(process.env.MAX_REFILLS??1);
assert.ok(Number.isSafeInteger(maxRefills)&&maxRefills>0&&maxRefills<=20,'Invalid MAX_REFILLS');
assert.ok(maxRefills===1||modeledRefill,'MAX_REFILLS needs REFILL=1');
assert.ok(!earlySpear||(guided&&style&&matchedLevel>=40&&matchedLevel<55&&GEAR_SHOP.includes('gungnir_1413')),
 'EARLY_SPEAR=1 requires a matched Lv. 40–54 test and a stocked spear');
assert.ok(!oneWeaponTierBehind||(guided&&style&&matchedLevel>=90),
 'WEAPON_TIER_BEHIND=1 requires GUIDED=1 and a matched Lv. 90+ route');
const round=n=>Math.round(n*100)/100;
const jobOf=(l,b)=>l<10?'novice':l<40?(b?'acolyte':'swordsman'):l<99?(b?'priest':'knight'):(b?'archBishop':'runeKnight');
function load(c,l,support){
 c.level=l;c.job=jobOf(l,support);
 c.jobLevel=l<10?7:l<40?Math.min(28,l):l<99?38:45;
 c.attributes=autoAllocationPlan(c);
 const pieces={weapon:support?'rod':l>=10?'sword':'knife',armor:l>=55&&!support&&!lightGear?'full_plate':'cotton_shirt'};
 if(l>=20&&!lightGear)pieces.shield='guard';
 if(l>=40&&!lightGear)Object.assign(pieces,{garment:'muffler',footwear:'boots'});
 c.gear=Object.fromEntries(Object.entries(pieces).map(([slot,itemId])=>[slot,{uid:'probe_'+slot,itemId,refine:l>=75&&!lightGear?3:0,affixes:[],cards:[]}]));
 const available=new Set(skillCatalog(c.job).map(([id])=>id));
 const untrained=stats(c).atk;
 const known=Object.fromEntries([...available].filter(id=>SKILLS[id]?.shape==='passive').map(id=>[id,Math.min(SKILLS[id].maxRank,l<10?1:4)]));
 const buffs=(support?['blessing','angelus','kyrie_eleison','gloria']:['endure','two_hand_quicken','concentration_knight'])
   .filter(id=>available.has(id));
 for(const id of buffs)known[id]=Math.min(SKILLS[id].maxRank,3);
 const primary=(support?['heal']:l<10?['first_aid']:l<40?['bash']:l<99?['bowling_bash','pierce','bash']:['ignition_break','bowling_bash','bash']).find(id=>available.has(id));
 if(primary)known[primary]=Math.min(SKILLS[primary].maxRank,5);
 c.skills=known;c.activeSkills=primary?[primary]:[];c.activeSkill=primary??null;
 c.autoBuffs=buffs;c.autoBuffEnabled=true;
 const st=stats(c);c.hp=st.hp;c.sp=st.sp;
 return {atk:st.atk,def:st.def,maxHp:st.hp,untrained,buffs:buffs.length,passives:Object.keys(known).length-buffs.length-Number(!!primary)};
}
function loadGuided(state,c,level,support){
 const final=jobOf(level,support), path=[];
 for(let job=final;job;job=JOBS[job].parent){path.unshift(job);if(job==='novice')break;}
 if(path[0]!=='novice')path.unshift('novice');
 const ids=[c.id];
 c.level=level;
 for(const job of path){
  if(c.job!==job)assert.equal(command(state,{type:'promote',ids,job}),null,job);
  c.jobLevel=job===final?(level<10?7:level<40?Math.min(28,level):level<99?38:45):promotionRequirement(job).jobLevel;
  const wanted=(support?['ab-covenant','priest-support','acolyte-healer']:['knight-spear','swordsman-vanguard']).find(id=>classBuilds(job).some(b=>b.id===id));
  if(wanted)assert.equal(command(state,{type:'build',ids,buildId:wanted}),null);
  const plan=autoSkillPlan(c);
  if(plan?.steps.length)assert.equal(command(state,{type:'skill-auto-apply',ids,expected:plan.key}),null);
  assert.equal(skillPointsFor(c),0,job+' fixture must use its entire legal budget');
 }
 if(c.buildId)assert.equal(command(state,{type:'build',ids,buildId:c.buildId}),null);
 c.attributes=autoAllocationPlan(c);
 const spearTiers=[55,90,115,140].filter(t=>t<=level);
 const spearTier=spearTiers.at(oneWeaponTierBehind?-2:-1);
 const attempt={weapon:level<10?'knife':support?'rod':earlySpear?'gungnir_1413':level<40||!spearTier?'sword':'progression_spear_'+spearTier,
  armor:level>=55&&!support?'full_plate':'cotton_shirt'};
 if(level>=40)Object.assign(attempt,{garment:'muffler',footwear:'boots'});
 for(const id of Object.values(attempt))assert.ok(canEquipGear(c.job,id,level),c.job+' cannot equip '+id+' at Lv. '+level);
 c.gear=Object.fromEntries(Object.entries(attempt).map(([slot,itemId])=>[slot,{uid:c.id+'_'+slot,itemId,refine:level>=75&&!lightGear?3:0,affixes:[],cards:[]}]));
 c.hp=stats(c).hp;c.sp=stats(c).sp;
 c.tactics={...c.tactics,autoSkill:true,potionAt:.50,spPotionAt:.33,retreatAt:0};
 for(const item of watched){
  setCarriedSupply(c,item,stockTarget);
  assert.equal(carriedSupply(c,item),stockTarget,`Fixture must start with ${stockTarget} ${item} per character`);
 }
 return {job:c.job,build:c.buildId,weapon:attempt.weapon,spent:Object.values(c.skills).reduce((a,b)=>a+b,0),rotation:[...c.activeSkills]};
}
for(const [level,id] of maps){
 if(style&&!style.includes(id))continue;
 const output={level,id,sample:null,runs:[]};
 for(const seed of seeds)for(const mode of modes){
  const state=createGame(seed),party=state.characters.slice(0,2);
  const setups=party.map((c,i)=>guided?loadGuided(state,c,level,i>0):load(c,level,i>0)),ids=party.map(c=>c.id);
  if(guided)state.inventory.zeny=budget;
  const map=state.maps[id],potions=party.reduce((n,c)=>n+c.potions,0);
  const regular=map.monsters.find(m=>!m.isMiniBoss&&!m.isElite&&!m.isFieldMvp);
  output.sample={kind:regular.kind,population:map.monsters.length,hp:monsterMaxHp(regular),atk:monsterAtk(regular)};
  {const e=command(state,{type:'party',ids});if(e)throw Error(e);}
  const e=command(state,{type:'deploy',ids,mapId:id});if(e)throw Error(e);
  const mini=(huntMiniboss||mixedHunt)?map.monsters.find(m=>m.isMiniBoss):null;
  assert.ok(!(huntMiniboss||mixedHunt)||mini,id+' has no miniboss to hunt');
  const huntTarget=mini?.kind??null;
  const target=(kind,wholeMap)=>assert.equal(command(state,{
   type:'auto-battle',ids,enabled:true,target:kind,radius:32,wholeMap
  }),null);
  if(huntMiniboss)target(huntTarget,true);
  const diversions=[],regroups=[];
  let regroup=null;
  const partyDistance=()=>Math.hypot(party[0].x-party[1].x,party[0].y-party[1].y);
  function startRegroup(t,c){
   if(!regroupAfterRefill||c!==party[0]||regroup||partyDistance()<18||!party.every(p=>p.mapId===id&&p.hp>0))return;
   const ally=party[1];
   const meetingPoint=markerRegroup?snapToFloor(id,{x:4.114,y:5.76})
    :midpointRegroup?snapToFloor(id,{x:(c.x+ally.x)/2,y:(c.y+ally.y)/2}):{x:c.x,y:c.y};
   const error=command(state,{type:'move',ids,mapId:id,point:meetingPoint});
   if(error){refusals.push({id:c.id,error});return;}
   regroup={start:t,distance:round(partyDistance()),meetingPoint};
  }
  function finishRegroup(t,reason){
   const error=command(state,{type:'resume',ids,mapId:id});
   if(error)refusals.push({id:party[0].id,error});
   regroups.push({start:round(regroup.start*STEP),duration:round((t-regroup.start)*STEP),initialDistance:regroup.distance,meetingPoint:regroup.meetingPoint,reason});
   regroup=null;
  }
  let huntStart=null,huntStartPoint=null,attemptedLife=false;
  const frontPoint=()=>({x:round(party[0].x),y:round(party[0].y)});
  function closeDiversion(t,reason){
   if(huntStart===null)return;
   diversions.push({start:round(huntStart*STEP),duration:round((t-huntStart)*STEP),reason,from:huntStartPoint,to:frontPoint()});
   huntStart=null;huntStartPoint=null;
   target('all',false);
  }
  const xpBefore=party.map(lifetimeXp);
  const idleMaps=new Set(Object.keys(MAPS).filter(key=>key!==id&&state.maps[key].monsters.every(m=>!m.isFieldMvp)));
  const carried=()=>Object.fromEntries(POTION_IDS.map(item=>[item,party.reduce((n,c)=>n+carriedSupply(c,item),0)]));
  const startStock=carried(), packed={}, firstEmpty={}, attempted=new Map(), receipts=[], refusals=[], acquisitions=[];
  const initialGearUids=new Set([
   ...state.inventory.gearItems,...party.flatMap(c=>Object.values(c.gear))
  ].map(i=>i.uid));
  const foundTarget=()=>state.inventory.gearItems.find(i=>!initialGearUids.has(i.uid)&&i.itemId===targetWeapon);
  let firstTargetSeconds=null;
  const seenKills=new Set(), killedByRank={ordinary:0,elite:0,miniboss:0,fieldMvp:0};
  const trackKills=()=>{
   for(const m of map.monsters){
    if(m.hp>0){seenKills.delete(m.id);continue;}
    if(!m.rewarded||seenKills.has(m.id))continue;
    seenKills.add(m.id);
    killedByRank[m.isFieldMvp?'fieldMvp':m.isMiniBoss?'miniboss':m.isElite?'elite':'ordinary']++;
   }
  };
  const recalled=new Map(), stockoutAt=new Map(), campAt=new Map(), exhaustedSeconds=Object.fromEntries(watched.map(id=>[id,0]));
  let min=1, recalledSeconds=0, coDeployedSeconds=0, beyondShareSeconds=0; const knockedOut=new Set();
  if (mode==='offline') { settleOffline(state,secs); for(const c of party)if(c.hp<=0)knockedOut.add(c.id); }
  else for(let t=0;t<Math.ceil(secs/STEP);t++){
   const dt=Math.min(STEP,secs-t*STEP);
   if(dt<=0)break;
   if(regroup){
    if(party.every(c=>c.mapId===id&&c.hp>0)&&partyDistance()<=8)finishRegroup(t,'together');
    else if((t-regroup.start)*STEP>=90)finishRegroup(t,'timed out');
   }
   if(mixedHunt&&!regroup){
    if(mini.hp<=0){
     closeDiversion(t,'miniboss defeated');attemptedLife=false;
    }else if(huntStart!==null&&((t-huntStart)*STEP>=75||party.some(c=>!c.mapId||c.hp<=0))){
     closeDiversion(t,'budget or party unavailable');
    }else if(!attemptedLife&&diversions.length<maxDiversions&&party.every(c=>c.mapId===id&&c.hp/stats(c).hp>=.6)){
     attemptedLife=true;huntStart=t;huntStartPoint=frontPoint();target(huntTarget,true);
    }
   }
   if(guided&&!regroup)for(const c of party){
    const key=c.id;
    if(c.hp<=0){
     if(recalled.has(key)){
      recalledSeconds+=(t-recalled.get(key))*STEP;
      recalled.delete(key);campAt.delete(key);
      refusals.push({id:key,error:'Fell before recall completed'});
     }
     continue;
    }
    if(earnedWeapon&&c===party[0]&&firstTargetSeconds===null&&foundTarget())firstTargetSeconds=round(t*STEP);
    if(recalled.has(key)){
     if(c.mapId)continue;
     if(!campAt.has(key))campAt.set(key,t);
     if(t-campAt.get(key)<shopTicks)continue;
     recalledSeconds+=(t-recalled.get(key))*STEP;
     for(const item of watched){
      const q=restockQuote(state.inventory,c,item,stockTarget,true,travelPack);
      if(q.final===q.held)continue;
      const error=command(state,{type:'supply-restock',ids:[key],item,target:stockTarget,expected:q.key,potionCarryProtocol:1,...(travelPack?{travelPackProtocol:TRAVEL_PACK_PROTOCOL}:{})});
      if(error){refusals.push({id:key,item,error});continue;}
      packed[item]=(packed[item]||0)+q.final-q.held;
      receipts.push({id:key,item,cost:q.cost,seconds:round(t*STEP)});
     }
     if(earnedWeapon&&c===party[0]&&c.gear.weapon.itemId!==targetWeapon){
      const drop=foundTarget();
      if(drop){
       const error=command(state,{type:'gear-equip',ids:[key],slot:'weapon',item:drop.itemId,uid:drop.uid});
       if(error)refusals.push({id:key,item:drop.itemId,error});
       else acquisitions.push({item:drop.itemId,seconds:round(t*STEP),refine:drop.refine});
      }
     }
     if(restockHuntDestination(c)){
      const error=command(state,{type:'restock-resume',ids:[key]});
      if(error)refusals.push({id:key,error});
      else startRegroup(t,c);
     }else refusals.push({id:key,error:'Previous hunt unavailable'});
     recalled.delete(key);campAt.delete(key);
     continue;
    }
    if(!c.mapId)continue;
    for(const item of watched)if(carriedSupply(c,item)===0){
     firstEmpty[item]??=round(t*STEP);exhaustedSeconds[item]+=dt;
    }
    const supplyEmpty=watched.some(item=>carriedSupply(c,item)===0);
    if(!supplyEmpty)stockoutAt.delete(key);
    if(modeledRefill&&(attempted.get(key)??0)<maxRefills&&supplyEmpty){
     if(!stockoutAt.has(key))stockoutAt.set(key,t);
     if(t-stockoutAt.get(key)<reactTicks)continue;
     attempted.set(key,(attempted.get(key)??0)+1);
     stockoutAt.delete(key);
     const error=command(state,{type:'restock-return',ids:[key],mapId:id});
     if(error)refusals.push({id:key,error});
     else recalled.set(key,t);
    }
   }
   tick(state,dt,{effects:false,idleMaps});
   if(earnedWeapon){
    trackKills();
    if(party.every(c=>c.mapId===id&&c.hp>0)){
     coDeployedSeconds+=dt;
     if(Math.hypot(party[0].x-party[1].x,party[0].y-party[1].y)>=18)beyondShareSeconds+=dt;
    }
   }
   for(const c of party)if(c.hp<=0)knockedOut.add(c.id);
   if(t%5===0)for(const c of party)min=Math.min(min,c.hp/stats(c).hp);
  }
  if(regroup)finishRegroup(Math.ceil(secs/STEP),'window ended');
  if(huntStart!==null)closeDiversion(Math.ceil(secs/STEP),'window ended');
  if(mode==='active')for(const at of recalled.values())recalledSeconds+=Math.max(0,secs-at*STEP);
  const endStock=carried();
  const earnedGear=earnedWeapon?{
   target:targetWeapon,huntTarget:mode==='active'&&mixedHunt?'mixed:'+huntTarget:huntMiniboss?huntTarget:'all',diversions,regroups,firstTargetSeconds,acquisitions,endWeapon:party[0].gear.weapon.itemId,
   bagMatches:state.inventory.gearItems.filter(i=>!initialGearUids.has(i.uid)&&i.itemId===targetWeapon).length,
   awardedProgressionPieces:state.inventory.gearItems.filter(i=>!initialGearUids.has(i.uid)&&/^progression_/.test(i.itemId)).length+acquisitions.length,
   killedByRank:mode==='active'?killedByRank:null,
   partyRange:mode==='active'?{coDeployedSeconds:round(coDeployedSeconds),beyondShareSeconds:round(beyondShareSeconds)}:null,
   remainingZeny:state.inventory.zeny,recallAttempts:[...attempted.values()].reduce((sum,n)=>sum+n,0)
  }:null;
  // Inventory delta, not a gross-use counter. Field potion pickups can offset use.
  const usedByType=Object.fromEntries(POTION_IDS.map(id=>[id,startStock[id]+(packed[id]||0)-endStock[id]]));
  output.runs.push({seed,mode,xpPerChar:party.map((c,i)=>lifetimeXp(c)-xpBefore[i]),kills:state.milestones.enemiesDefeated??0,
    down:knockedOut.size,downBasis:mode==='active'?'any recorded knockout':'down at end only',minHpPct:mode==='active'?round(100*min):null,used:guided?Object.values(usedByType).reduce((a,b)=>a+b,0):potions-party.reduce((n,c)=>n+c.potions,0),setups,
    ...(guided?{startStock,endStock,usedByType,oneWeaponTierBehind,maxRefills,earnedGear,potionCountBasis:'net carried stock after refills and any field pickups',seconds:secs,stockTarget,travelPack,guided,modeledRefill:mode==='active'&&modeledRefill,refillDelaySeconds:mode==='active'&&modeledRefill?{react:round(reactTicks*STEP),shop:round(shopTicks*STEP)}:null,firstEmpty:mode==='active'?firstEmpty:null,exhaustedSeconds:mode==='active'?Object.fromEntries(Object.entries(exhaustedSeconds).map(([k,v])=>[k,round(v)])):null,recalledCharacterSeconds:round(recalledSeconds),receipts,refusals,rawZeny:state.inventory.zeny-budget+receipts.reduce((n,r)=>n+r.cost,0),usedPotionShopValue:POTION_IDS.reduce((n,k)=>n+SUPPLY_CATALOG[k].price*usedByType[k],0)}:{})});
 }
 console.log(JSON.stringify(output));
}
