// Runs local combat command fixtures, not live account state. Branch-specific
// setups use the existing dedicated replays; unresolved cases are listed as gaps.
const src=new URL('../src/',import.meta.url).href;
const {SKILLS,GEAR_ITEMS,STEP,isActiveSkill}=await import(src+'data.js');
const {command,createGame,manualSkillAim,stats,tick,canEquipGear}=await import(src+'sim.js');
const {createCombatReplay,hasCombatReplay}=await import(src+'skill-review-combat.js');
const {combatAudioCue,hasCombatAudio,hasOriginalCombatAudio,hasBorrowedCombatAudio,hasSynthesizedCombatAudio}=await import(src+'ro-combat-audio.js');
const rows=[];
for(const [id,def] of Object.entries(SKILLS)){
 if(!isActiveSkill(id))continue;
 const route=hasOriginalCombatAudio(id)?'original':hasBorrowedCombatAudio(id)?'borrowed':hasSynthesizedCombatAudio(id)?'synthesized':hasCombatAudio(id)?'custom':'none';
 let events,mapId='meadow',failure,fixture=hasCombatReplay(id)?'dedicated':'generic';
 if(fixture==='dedicated') {try{const r=createCombatReplay(id);events=r.events;mapId=r.mapId;}catch(e){failure=e.message;}}
 else try {
  const s=createGame(42),[c,a]=s.characters;
  const w=def.weapons.find(x=>x!=='unarmed'&&x!=='shield');const item=(uid,itemId)=>({uid,itemId,refine:0,affixes:[]});
  const weapon=Object.keys(GEAR_ITEMS).find(k=>GEAR_ITEMS[k].slot==='weapon'&&(!w||GEAR_ITEMS[k].kind.toLowerCase()===w.toLowerCase())&&canEquipGear(def.job,k,130));
  if(weapon)c.gear.weapon=item('cue-weapon',weapon);
  if(def.weapons.some(x=>x.toLowerCase()==='shield')||['rg_shield_spell','shield_boomerang'].includes(id))c.gear.shield=item('cue-shield','guard');
  Object.assign(c,{job:def.job,jobLevel:70,level:130,skills:{[id]:4},activeSkills:[],activeSkill:null,autoBuffEnabled:false,attributes:{int:85,dex:85},manualHotbar:Array(8).fill(null)});
  Object.assign(a,{level:80,activeSkills:[],activeSkill:null,autoBuffEnabled:false});
  const issue=(type,p={},actor=c)=>{const r=command(s,{type,ids:[actor.id],...p});if(r)throw Error(r);};
  issue('party',{ids:[c.id,a.id]});issue('deploy',{mapId});
  for(const [i,v] of [c,a].entries())Object.assign(v,{x:-81+i*.3,y:-36,home:{x:-81+i*.3,y:-36},order:'hold',hp:Math.ceil(stats(v).hp*.53),sp:i?0:stats(v).sp,attackTimer:80,
    autoBattle:{...v.autoBattle,enabled:false},tactics:{...v.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0}});
  const m=s.maps[mapId].monsters.find(v=>!v.isElite&&!v.isMiniBoss&&!v.isFieldMvp&&!v.areaMob);
  Object.assign(m,{x:-80,y:-36,home:{x:-80,y:-36},hp:80000,timer:85,stopped:85});s.maps[mapId].monsters=[m];
  s.effects=[];const aim=manualSkillAim(c,id);
  issue('manual-hotbar-slot',{slot:0,skillId:id});
  issue('manual-skill',{mapId,skillId:id,...(aim==='enemy'?{targetId:m.id}:aim==='ground'?{point:{x:-80,y:-36}}:aim==='ally'?{allyId:a.id}:{})});
  const idleMaps=new Set(Object.keys(s.maps).filter(k=>k!==mapId));let e=new Map();
  for(let i=0;i<60;i++){for(const eff of s.effects)e.set(eff.id,eff);tick(s,STEP,{idleMaps});}events=[...e.values()];
 }catch(e){failure=e.message;}
 const commits=events?.filter(e=>e.castName?.label===def.name)??[];
 const visuals=events?.filter(e=>e.pronteraFxId||e.renewalFxId||e.nativeFx||e.customFx||e.fx)??[];
 const heard=(events??[]).map(e=>combatAudioCue(e,mapId)).filter(cue=>cue&&cue!=='normal-attack');
 rows.push({id,job:def.job,route,fixture,commit:commits.length,visuals:visuals.length,heard,...failure&&{failure}});
}
const observed=rows.filter(row=>row.commit>0);
const missingVisuals=observed.filter(row=>!row.visuals);
const silent=observed.filter(row=>row.route!=='none'&&!row.heard.length);
const summary={active:rows.length,completed:observed.length,withVisibleCue:observed.length-missingVisuals.length,
  completedWithSoundRoute:observed.filter(row=>row.route!=='none').length,
  completedWithResolvedSound:observed.filter(row=>row.heard.length>0).length,
  knownRouteButSilent:silent.map(row=>row.id),noVisualCue:missingVisuals.map(row=>row.id)};
console.log(JSON.stringify(process.argv.includes('--full')?{summary,rows}:summary,null,2));
if(silent.length||missingVisuals.length)process.exitCode=1;
