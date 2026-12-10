import {writeFileSync,readFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
const at=(s)=>fileURLToPath(new URL(s,import.meta.url));
const root=at('..'), base=resolve(process.env.RT_COMPARE_BASE??at('../../rt-pr243-review'));
const analysis=at('./combat-tuning-fixtures.mjs');
const out=at('../review-data');
const imp=(src,n)=>import(pathToFileURL(join(src,'src',n+'.js')));
const engine=process.env.RT_USE_LIVE_BASE==='1'?base:root;
process.env.RT_LAB_SOURCE=engine;
process.env.BENCH_PHASE='helpers';
const {configure,newField,start,makeProbe,manual}=await import(pathToFileURL(analysis));
const {MAPS,MONSTERS,GEAR_ITEMS,SKILLS,JOBS,classBuilds,STEP,monsterMaxHp,baselineMonsterAtk,encounterNumberUnit,monsterHitDamage,monsterAtk}=await imp(engine,'data');
const {tick,stats,canEquipGear}=await imp(engine,'sim');
const {onFloor}=await imp(engine,'dungeon-navigation');
const {ORDINARY_CAMPAIGN_ROWS}=await imp(engine,'field-campaign-rows');
const {combatMapLevel,skillDamageRole}=await imp(root,'combat-tuning');
const gear=Object.entries(GEAR_ITEMS).filter(([,x])=>x.armoryTier);
const jobs=(lv)=>lv<30?['swordsman','mage','archer','thief','acolyte']:lv<55?['swordsman','mage','archer','thief','acolyte']:lv<75?['knight','wizard','hunter','assassin','priest']:lv<100?['lordKnight','highWizard','sniper','assassinCross','highPriest']:['runeKnight','warlock','ranger','guillotineCross','archBishop'];
const median=v=>{if(!v.length)return null;const a=[...v].sort((a,b)=>a-b),i=(a.length-1)/2;return (a[Math.floor(i)]+a[Math.ceil(i)])/2;};
const quant=(v,q)=>[...v].sort((a,b)=>a-b)[Math.round((v.length-1)*q)];
const unit=m=>encounterNumberUnit?.(m)??1;
const fixtureTier=(lv)=>lv>=145?150:Math.min(150,lv);
const farmingBuild=(j)=>classBuilds(j).find(x=>x.id===({acolyte:'acolyte-striker',priest:'priest-exorcist',archBishop:'ab-exorcist'})[j])??classBuilds(j)[0];
// Pass-two fixed attack basis, chosen from the native long-route replay.
const CRUCIBLE_ATTACK_BASIS={kathryne:610,cecil:593,seyren:690};
const mode=process.env.RT_CAL_MODE??'probe';
const mapIds=Object.entries(MAPS).filter(([,m])=>!m.boss).map(([id])=>id);
const group=+process.env.RT_CAL_GROUP||0,groups=+process.env.RT_CAL_GROUPS||1;
const targets=mapIds.filter((_,i)=>i%groups===group);
function tuneGear(c,stage){
 if(stage==='old'){
  for(const [slot,x] of Object.entries(c.gear)) {
   const old=GEAR_ITEMS[x.itemId];
   const lower=gear.filter(([id,g])=>g.slot===old.slot&&g.kind===old.kind&&g.armoryTier<old.armoryTier&&canEquipGear(c.job,id,c.level)).sort((a,b)=>b[1].armoryTier-a[1].armoryTier)[0];
   if(lower)x.itemId=lower[0];
   x.refine=c.level>=100?5:c.level>=55?3:0;
  }
 }else if(stage==='on'){
   for(const x of Object.values(c.gear))x.refine=c.level>=145?13:c.level>=100?9:c.level>=65?7:c.level>=35?4:2;
 }else{
   for(const x of Object.values(c.gear))x.refine=c.level>=145?20:c.level>=100?15:c.level>=65?10:6;
 }
 c.hp=stats(c).hp; c.sp=stats(c).sp;
}
const cache=new Map();
function probe(lv,kind,job,stage,seed){
 const key=[lv,kind,job,stage,seed].join('/');
 if(cache.has(key))return cache.get(key);
 const b=farmingBuild(job);
 const normal=makeProbe(job,b,lv,seed,true);
 tuneGear(normal.c,stage);
 normal.m.kind=kind; normal.c.activeSkills=[]; normal.c.activeSkill=null;normal.c.autoBuffEnabled=false;
 normal.c.tactics={...normal.c.tactics,autoSkill:false,potionAt:0,spPotionAt:0};normal.c.attackTimer=0;
 const filter=new Set(Object.keys(MAPS).filter(id=>id!==normal.map));
 const before=normal.m.hp;
 for(let i=0;i<25&&normal.m.hp===before;i++)tick(normal.s,STEP,{idleMaps:filter});
 const hits=before-normal.m.hp;
 const st=stats(normal.c);
 let skill=null;
 const p0=makeProbe(job,b,lv,seed);
 for(const id of p0.attack.filter(id=>!['burst','utility','delayed'].includes(skillDamageRole(SKILLS[id]))).slice(0,4)){
   const p=makeProbe(job,b,lv,seed);
   tuneGear(p.c,stage);p.m.kind=kind;p.c.autoBuffEnabled=false;
   const result=manual(p,id);
   if(result?.total>0&&(!skill||result.total>skill.total))skill={id,...result};
 }
 const row={hits,skill,weapon:normal.c.gear.weapon?.itemId,HP:st.hp,SP:st.sp,def:st.def,range:st.range};
 cache.set(key,row);
 return row;
}
if(mode==='assemble'){
 const rec=process.argv.slice(2).flatMap(path=>readFileSync(path,'utf8').trim().split('\n').filter(Boolean).map(x=>JSON.parse(x)));
 const rows={}, audit=[];
 for(const row of rec){
   const {map,kind,level,unit,baselineHP,baselineATK,samples}=row;
   const on=samples.filter(s=>s.stage==='on'&&s.skill?.total>0), old=samples.filter(s=>s.stage==='old'&&s.skill?.total>0);
   const base=Math.round(baselineHP/unit);
   const q25=quant(on.map(r=>r.skill.total),.25),m=median(on.map(r=>r.skill.total));
   const oldMed=median(old.map(r=>r.skill.total));
   const rawNormal=Math.max(0,...samples.map(r=>r.hits));
   const onMid=on.map(r=>r.skill.total);
   // The 2-cast ceiling is given priority over creating a gear wall.
   // Composition outliers are explicitly retained in the evidence.
   const floor=Math.max(rawNormal*2.15,oldMed?oldMed*2.06:0);
   const ceiling=Math.max(floor,(q25||m||base)*1.98);
   const target=Math.round(Math.max(floor,Math.min(ceiling,(m||base)*1.56)));
   const fragile=quant(samples.filter(s=>s.stage==='old').map(s=>s.HP),.25)||1;
   const defense=median(samples.filter(s=>s.stage==='old').map(s=>s.def))||0;
   const existingHit=row.referenceHit||1;
   const swing=Math.min(level>=90?1.32:1.46,Math.max(.87,(fragile*(level<55?.062:level<100?.075:.088))/existingHit));
   const hp=level<30||on.length<3?base:Math.max(base*.68, Math.min(base*5.5,target));
   const atk=(map==='biolabs-crucible'?CRUCIBLE_ATTACK_BASIS[kind]:undefined)??(level<30||on.length<3?baselineATK:Math.round(baselineATK*swing));
   if(level>=30&&on.length>=3)(rows[map]??={})[kind]=[Math.round(hp),Math.max(1,atk)];
   const counts=(set)=>set.map(r=>Math.ceil(hp/r.skill.total));
   audit.push({...row,tunedHP:Math.round(hp*unit),tunedATK:atk,normalBest:rawNormal?Math.ceil(hp/rawNormal):null,onCastMedian:median(counts(on)),oldCastMedian:median(counts(old)),
     onTwoCastRate:on.length?onMid.filter(n=>hp<=2*n).length/on.length:null,roleProbeCount:on.length,defense});
 }
 const byMap=Object.fromEntries(mapIds.filter(k=>rows[k]).map(k=>[k,rows[k]]));
 writeFileSync(at('../src/combat-tuning-rows.js'),'// Calibrated from resolved #243/candidate cast probes. HP here is in the pre-encounter unit.\nexport const COMBAT_TUNING_ROWS = Object.freeze('+JSON.stringify(byMap,null,2)+');\n');
 writeFileSync(join(out,'calibration.json'),JSON.stringify(audit));
 console.log(JSON.stringify({mapRows:Object.keys(byMap).length,speciesRows:Object.values(byMap).reduce((n,r)=>n+Object.keys(r).length,0),checked:audit.length}));
}else if(mode==='probe'){
 for(const map of targets){
  const level=fixtureTier(combatMapLevel(MAPS[map]));
  const layout=newField(12,map);
  const known=[...new Set([...Object.keys(ORDINARY_CAMPAIGN_ROWS[map]??{}),...layout.maps[map].monsters.filter(e=>!e.isElite&&!e.isMiniBoss&&!e.isFieldMvp&&!MONSTERS[e.kind]?.mvp).map(e=>e.kind)])].filter(k=>MONSTERS[k]);
  // All species are checked. For early maps the established curve remains.
  for(const kind of known){
   const m={kind,mapId:map};
   const samples=[];
   for(const job of jobs(level))for(const stage of ['old','on','up'])samples.push({job,stage,...probe(Math.max(10,level),kind,job,stage,12)});
   const defense=median(samples.filter(r=>r.stage==='old').map(r=>r.def));
   console.log(JSON.stringify({map,kind,level,unit:unit(m),baselineHP:monsterMaxHp(m),baselineATK:baselineMonsterAtk(m),referenceHit:monsterHitDamage(m,monsterAtk(m),defense),samples}));
  }
 }
}else if(mode==='farm'){
 const routes=[
 [38,['byalan-dungeon','ant-hell-2f','ant-hell-hive']],
 [65,['orc-stronghold','orc-crypt','orc-dungeon']],
 [100,['hugel-woods','magma-dungeon','magma-2f']],
 [150,['biolabs-arcane','biolabs-vanguard','biolabs-crucible']]];
 let i=0;
 for(const [lv,maps] of routes)for(const [index,map] of maps.entries())for(const job of jobs(lv))for(const stage of ['old','on','up'])for(const seed of [12,170]){
  if(!MAPS[map]||MAPS[map].boss||i++%groups!==group)continue;
  const s=newField(seed,map),{c}=configure(s,job,farmingBuild(job),lv);tuneGear(c,stage);
  s.characters=[c];start(s,c,map,true,MAPS[map].zones.find(x=>onFloor(map,x))??MAPS[map].zones[0],null);
  const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==map));let down=false;
  const purse=s.inventory.zeny;
  let firstUpgrade=null;
  const seconds=+process.env.RT_FARM_SECONDS||75;
  if(process.env.RT_FARM_MAPS&&!process.env.RT_FARM_MAPS.split(',').includes(map))continue;
  if(process.env.RT_FARM_JOBS&&!process.env.RT_FARM_JOBS.split(',').includes(job))continue;
  if(process.env.RT_FARM_STAGES&&!process.env.RT_FARM_STAGES.split(',').includes(stage))continue;
  for(let q=0;q<seconds/STEP;q++){
    tick(s,STEP,{idleMaps});down ||= c.hp<=0;
    if(firstUpgrade==null&&s.inventory.gearItems.some(g=>{
      const item=GEAR_ITEMS[g.itemId];
      if(!item?.armoryTier||!canEquipGear(c.job,g.itemId,c.level))return false;
      const own=c.gear[item.slot];
      const old=own&&GEAR_ITEMS[own.itemId];
      return old&& item.armoryTier>(old.armoryTier||0)&&item.kind===old.kind;
    }))firstUpgrade=(q+1)*STEP;
  }
  const h=120-c.travelPack.red_potion, z=120-c.travelPack.blue_potion;
  console.log(JSON.stringify({level:lv,map,index,job,stage,seed,down,kills:c.kills,hp:h,sp:z,netZeny:s.inventory.zeny-purse-20*h-100*z,seconds,firstUpgrade}));
 }
}
if(mode==='smoke'){
 for(const map of targets){
  const lv=Math.max(10,fixtureTier(combatMapLevel(MAPS[map])));
  for(const job of jobs(lv).slice(0,2)){
   const s=newField(51,map),{c}=configure(s,job,farmingBuild(job),lv);
   tuneGear(c,'on');
   s.characters=[c];
   start(s,c,map,true,MAPS[map].zones.find(x=>onFloor(map,x))??MAPS[map].zones[0],null);
   const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==map));
   for(let i=0;i<350;i++)tick(s,STEP,{idleMaps});
   if(!Number.isFinite(c.hp)||!Number.isFinite(c.sp))throw new Error('Invalid vitals '+map);
   console.log(JSON.stringify({map,job,level:lv,kills:c.kills,hp:120-c.travelPack.red_potion,sp:120-c.travelPack.blue_potion,down:c.hp<=0,seconds:35}));
  }
 }
}
