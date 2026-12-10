// Runs local combat command fixtures, not live account state. Branch-specific
// setups use the existing dedicated replays; unresolved cases are listed as gaps.
const src=new URL('../src/',import.meta.url).href;
const {SKILLS,GEAR_ITEMS,STEP,isActiveSkill}=await import(src+'data.js');
const {command,createGame,manualSkillAim,stats,tick,canEquipGear}=await import(src+'sim.js');
const {createCombatReplay,hasCombatReplay}=await import(src+'skill-review-combat.js');
const {combatAudioCue,hasCombatAudio,hasOriginalCombatAudio,hasBorrowedCombatAudio,hasSynthesizedCombatAudio}=await import(src+'ro-combat-audio.js');
const rows=[];
const expectedMulti=new Set(Object.values(SKILLS)
 .filter(def=>isActiveSkill(def.id)&&(def.hits>1||def.renewal?.fixedHits>1||def.renewal?.hitElements?.length>1||def.renewal?.daggerDouble))
 .map(def=>def.id));
for(const id of ['aimed_bolt','metallic_sound','spore_explosion'])expectedMulti.add(id);
for(const [id,def] of Object.entries(SKILLS)){
 if(!isActiveSkill(id))continue;
 const route=hasOriginalCombatAudio(id)?'original':hasBorrowedCombatAudio(id)?'borrowed':hasSynthesizedCombatAudio(id)?'synthesized':hasCombatAudio(id)?'custom':'none';
 let events,mapId='meadow',failure,fixture=hasCombatReplay(id)?'dedicated':'generic';
 if(fixture==='dedicated') {try{const r=createCombatReplay(id);events=r.events;mapId=r.mapId;}catch(e){failure=e.message;}}
 else try {
  const s=createGame(42),[c,a]=s.characters;
  const suggested={
    rg_banishing_point:'Spear',rg_cannon_spear:'Spear',rg_pinpoint_attack:'Spear',rg_overbrand:'Spear',
    unlimit:'Bow',axe_boomerang:'One-Handed Axe',axe_tornado:'One-Handed Axe',power_swing:'One-Handed Axe',
    sc_fatal_menace:'Dagger',rl_dragon_tail:'Grenade Launcher',
  }[id];
  const w=suggested??def.weapons.find(x=>x!=='unarmed'&&x!=='shield');const item=(uid,itemId)=>({uid,itemId,refine:0,affixes:[]});
  const weapon=Object.keys(GEAR_ITEMS).find(k=>GEAR_ITEMS[k].slot==='weapon'&&(!w||GEAR_ITEMS[k].kind.toLowerCase()===w.toLowerCase())&&canEquipGear(def.job,k,130));
  if(weapon)c.gear.weapon=item('cue-weapon',weapon);
  if(def.weapons.some(x=>x.toLowerCase()==='shield')||['rg_shield_spell','shield_boomerang','rg_prestige','rg_piety','rapid_smiting'].includes(id))c.gear.shield=item('cue-shield','guard');
  const prep={
    sr_tiger_cannon:['sr_rising_dragon'],sr_rampage_blaster:['sr_rising_dragon'],sr_fallen_empire:['sr_dragon_combo'],
    se_new_moon_kick:['se_lunar_stance'],se_full_moon_kick:['se_lunar_stance','se_new_moon_kick'],
    sre_esha:['sre_soul_collection'],sre_soul_curse:['sre_soul_collection'],
    sre_curse_explosion:['sre_soul_collection','sre_soul_curse'],warg_bite:['warg_mastery'],ranger_warg_dash:['warg_mastery'],
    ranger_detonator:['cluster_bomb'],vulcan_arm:['mado_gear'],arm_cannon:['mado_gear'],gx_poison_smoke:['gx_poisoning_weapon'],
    dagger_ambush:['stalker_chase_walk'],chain_crush_combo:['glacier_fist'],rl_dragon_tail:['rl_crimson_marker'],gx_counter_slash:['gx_weapon_blocking'],
  }[id]??[];
  const skills=Object.fromEntries([id,...prep,...(['vulcan_arm','arm_cannon'].includes(id)?['mado_license']:[])].map(k=>[k,SKILLS[k].maxRank]));
  Object.assign(c,{job:def.job,jobLevel:70,level:130,skills,activeSkills:[],activeSkill:null,autoBuffEnabled:false,attributes:{int:85,dex:85},manualHotbar:Array(8).fill(null)});
  Object.assign(a,{level:80,activeSkills:[],activeSkill:null,autoBuffEnabled:false});
  const issue=(type,p={},actor=c)=>{const r=command(s,{type,ids:[actor.id],...p});if(r)throw Error(r);};
  issue('party',{ids:[c.id,a.id]});issue('deploy',{mapId});
  for(const [i,v] of [c,a].entries())Object.assign(v,{x:-81+i*.3,y:-36,home:{x:-81+i*.3,y:-36},order:'hold',hp:Math.ceil(stats(v).hp*.53),sp:i?0:stats(v).sp,attackTimer:80,
    autoBattle:{...v.autoBattle,enabled:false},tactics:{...v.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0}});
  const m=s.maps[mapId].monsters.find(v=>!v.isElite&&!v.isMiniBoss&&!v.isFieldMvp&&!v.areaMob);
  Object.assign(m,{x:-80,y:-36,home:{x:-80,y:-36},hp:80000,timer:85,stopped:85});s.maps[mapId].monsters=[m];
  if(id==='resurrection'){a.hp=0;a.status='down';}
  if(['ac_venom_splasher','sc_deadly_infection'].includes(id))m.statuses={poison:{remaining:15,potency:1,sourceId:c.id}};
  if(id==='sc_deadly_infection'){
    const clean=createGame(42).maps[mapId].monsters.find(t=>t.id!==m.id&&t.kind==='poring'&&!t.isElite&&!t.isMiniBoss&&!t.isFieldMvp);
    Object.assign(clean,{x:m.x+.5,y:m.y,hp:80000,home:{x:m.x+.5,y:m.y},timer:85,stopped:85,statuses:{}});
    s.maps[mapId].monsters.push(clean);
  }
  if(id==='ranger_detonator'||id==='gx_counter_slash')m.x=-76;
  if(id==='gx_counter_slash')c.gear.weapon=item('cue-dagger','knife');
  if(prep.includes('warg_mastery'))c.wargSummoned=false;
  const idleMaps=new Set(Object.keys(s.maps).filter(k=>k!==mapId));
  let e=new Map();
  const advance=n=>{for(let i=0;i<n;i++){for(const eff of s.effects)e.set(eff.id,eff);tick(s,STEP,{idleMaps});}};
  const cast=key=>{
    const aim=manualSkillAim(c,key);c.cooldown=0;c.attackFlash=0;c.sp=stats(c).sp;
    issue('manual-hotbar-slot',{slot:0,skillId:key});
    issue('manual-skill',{mapId,skillId:key,...(aim==='enemy'?{targetId:m.id}:aim==='ground'?{point:{x:-80,y:-36}}:aim==='ally'?{allyId:a.id}:{})});
  };
  for(const setup of prep){cast(setup);advance(id==='ranger_detonator'?Math.ceil(.9/STEP):30);}
  if(id==='ranger_detonator'){m.x=-78;s.seed=82;}
  if(id==='gx_counter_slash'){
    Object.assign(m,{x:-80.25,y:-36,targetId:c.id,timer:0,stopped:0,statuses:{}});
    s.seed=8;tick(s,STEP,{idleMaps});m.timer=85;
  }
  s.effects=[];e=new Map();cast(id);advance(90);events=[...e.values()];
 }catch(e){failure=e.message;}
 const commits=events?.filter(e=>e.castName?.label===def.name)??[];
 const visuals=events?.filter(e=>e.pronteraFxId||e.renewalFxId||e.nativeFx||e.fieldNativeFx||e.customFx||e.fx)??[];
 const heard=(events??[]).map(e=>combatAudioCue(e,mapId)).filter(cue=>cue&&cue!=='normal-attack');
 const packets=(events??[]).flatMap(event=>event.damageVolley?.targets??[]).map(target=>target.packets.map(hit=>hit.damage));
 rows.push({id,job:def.job,route,fixture,commit:commits.length,visuals:visuals.length,heard,packets,sonicTotal:events?.find(e=>e.sonicDamage)?.sonicDamage.total??0,...failure&&{failure}});
}
const observed=rows.filter(row=>row.commit>0);
const missingVisuals=observed.filter(row=>!row.visuals);
const silent=observed.filter(row=>!row.heard.length);
const timedMulti=observed.filter(row=>expectedMulti.has(row.id)&&(row.sonicTotal>0||row.packets.some(p=>p.length>=2)));
const unseenMulti=[...expectedMulti].filter(id=>!timedMulti.some(row=>row.id===id));
const summary={active:rows.length,completed:observed.length,withVisibleCue:observed.length-missingVisuals.length,
  completedWithSoundRoute:observed.filter(row=>row.route!=='none').length,
  completedWithResolvedSound:observed.filter(row=>row.heard.length>0).length,
  withoutResolvedSound:silent.map(row=>row.id),knownRouteButSilent:silent.filter(row=>row.route!=='none').map(row=>row.id),noVisualCue:missingVisuals.map(row=>row.id),
  timedMultiHitSkills:timedMulti.length,unverifiedMultiHitSkills:unseenMulti};
console.log(JSON.stringify(process.argv.includes('--full')?{summary,rows}:summary,null,2));
if(observed.length!==rows.length||silent.length||missingVisuals.length||unseenMulti.length)process.exitCode=1;
