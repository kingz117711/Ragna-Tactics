// Review-only starting fixtures for verified Renewal gameplay. No skill
// mechanics, damage formulas, or status application live in this module.
import * as sim from './sim.js';
import {SKILLS,STEP} from './data.js';

const orbs=['wl_summon_fire_ball','wl_summon_water_ball','wl_summon_lightning_ball','wl_summon_stone'];
const replaySet=new Set([...orbs,
  'wl_soul_expansion','wl_crimson_rock','wl_frost_misty','wl_jack_frost','wl_tetra_vortex',
  'wl_hell_inferno','wl_earth_strain',
  'so_earth_grave','so_varetyr_spear','so_poison_buster','so_spell_fist','so_cloud_kill',
  'rk_sonic_wave','rk_wind_cutter','rk_enchant_blade',
  'se_solar_stance','se_blaze_kick','se_solar_explosion','se_stellar_stance','se_flash_kick',
  'se_falling_stars','sl_estun','sl_esma','sl_kaahi','sre_soul_collection','sre_espa','sre_eswhoo','sre_kaute',
  'rg_shield_press','warg_mastery','flame_launcher','cold_slower','mado_repair','boost_knuckle','cart_tornado',
  'gun_piercing_shot','gun_dust','rl_mass_spiral','rl_anti_material_blast',
  'nj_huuma','nj_ice_spear','nj_wind_blade','ko_kunai_splash']);
export const hasRenewalCombatReplay=id=>typeof sim.manualSkillAim==='function'&&replaySet.has(id)&&Boolean(SKILLS[id]);

export function createRenewalCombatReplay(id) {
  if(!hasRenewalCombatReplay(id))return null;
  const {createGame,command,stats,tick,manualSkillAim}=sim;
  const skill=SKILLS[id],mapId='meadow',state=createGame(42),caster=state.characters[0];
  const mado=['boost_knuckle','flame_launcher','cold_slower','mado_repair'].includes(id);
  const setupSpells={
    se_blaze_kick:['se_solar_stance'],se_solar_explosion:['se_solar_stance','se_blaze_kick'],
    se_flash_kick:['se_stellar_stance'],se_falling_stars:['se_stellar_stance'],sl_esma:['sl_estun'],
    sre_espa:['sre_soul_collection'],sre_eswhoo:['sre_soul_collection','sre_espa'],sre_kaute:['sre_soul_collection']
  }[id]||(mado?['mado_gear']:[]);
  const learned={...Object.fromEntries(setupSpells.map(key=>[key,SKILLS[key].maxRank])),[id]:skill.maxRank};
  if(id==='wl_tetra_vortex')for(const orb of orbs)learned[orb]=1;
  if(id==='wl_jack_frost')learned.wl_frost_misty=3;
  if(id==='so_poison_buster')learned.so_cloud_kill=4;
  if(id==='so_spell_fist')Object.assign(learned,{fire_bolt:4,cold_bolt:4,lightning_bolt:4});
  if(mado)learned.mado_license=5;
  if(id==='rg_shield_press')caster.gear.shield={uid:'review-shield',itemId:'guard',refine:0,affixes:[]};
  if(id==='warg_mastery')caster.wargSummoned=false;
  const weapon={gun_piercing_shot:'lever_action_rifle_13175',gun_dust:'novice_shotgun_13181',
    rl_mass_spiral:'lever_action_rifle_13175',rl_anti_material_blast:'lever_action_rifle_13175',
    nj_huuma:'paradise_ninja_punishment_shuriken_650010'}[id];
  if(weapon)caster.gear.weapon={uid:'review-weapon',itemId:weapon,refine:0,affixes:[]};
  Object.assign(caster,{job:skill.job,jobLevel:70,level:130,skills:learned,activeSkills:[],activeSkill:null,
    manualHotbar:Array(8).fill(null),attributes:{int:85,dex:75},autoBuffEnabled:false,attackTimer:90});
  function dispatch(action){
    const error=command(state,{ids:[caster.id],...action});
    if(error)throw Error(error);
  }
  dispatch({type:'deploy',mapId});
  Object.assign(caster,{x:0,y:0,order:'hold',home:{x:0,y:0}});
  caster.tactics={...caster.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0};
  caster.autoBattle={...caster.autoBattle,enabled:false};
  caster.hp=stats(caster).hp;
  const idleMaps=new Set(Object.keys(state.maps).filter(key=>key!==mapId));
  function advance(){tick(state,STEP,{idleMaps});}
  const basic=Boolean(skill.renewal?.imbue);
  const aim=manualSkillAim(caster,id);
  // A close-area demonstration should not stretch a nearby target across
  // the entire stage. Keep its sprite inside the authored ground effect.
  const closeArea=['wl_frost_misty','se_solar_explosion','rg_shield_press','cart_tornado','flame_launcher','cold_slower','ko_kunai_splash'].includes(id);
  const targetX=id==='sre_kaute'?2.7:basic?1:id==='wl_frost_misty'?2.2:id.startsWith('se_')?2:closeArea?2.1:id==='boost_knuckle'?3.4:id==='gun_dust'?3.7:['gun_piercing_shot','rl_mass_spiral','rl_anti_material_blast'].includes(id)?4.4:aim==='self'?3:6;
  const target={x:targetX,y:0};
  const secondary=id==='wl_tetra_vortex'?{x:7,y:0.6}:null;
  const enemies=state.maps[mapId].monsters=state.maps[mapId].monsters.slice(0,secondary?2:1);
  const hp=80000;
  for(const [i,m] of enemies.entries()){
    const point=i===0?target:secondary;
    Object.assign(m,{kind:'poring',...point,hp,home:{...point},timer:180,stopped:180});
    delete m.isElite;delete m.isMiniBoss;
  }
  const ally=id==='sre_kaute'?state.characters[1]:null;
  if(ally){
    const deploy=command(state,{type:'deploy',mapId,ids:[ally.id]});
    if(deploy)throw Error(deploy);
    caster.partyId=ally.partyId='review-together';
    Object.assign(ally,{...target,home:{...target},order:'hold',sp:0,hp:stats(ally).hp,attackTimer:90,autoBuffEnabled:false});
    ally.tactics={...ally.tactics,autoSkill:false,potionAt:0,spPotionAt:0};
    ally.autoBattle={...ally.autoBattle,enabled:false};
  }
  function cast(key,complete=false){
    const aim=manualSkillAim(caster,key);
    const targeting=aim==='ground'?{point:target}:aim==='enemy'?{targetId:enemies[0].id}:aim==='ally'&&ally?{allyId:ally.id}:{};
    // Between separately staged casts, skip only the shared action delay.
    // Orb/condition state, the per-skill timers and the hit are all real.
    caster.cooldown=0;caster.attackFlash=0;caster.sp=stats(caster).sp;
    dispatch({type:'manual-hotbar-slot',slot:0,skillId:key});
    dispatch({type:'manual-skill',mapId,skillId:key,...targeting});
    if(complete){
      for(let i=0;i<100&&caster.cast?.kind==='manual-skill';i++)advance();
      if(caster.cast?.kind==='manual-skill')throw Error('Setup cast did not finish.');
    }
  }
  const setup=[];
  if(id==='wl_tetra_vortex'){for(const orb of orbs)cast(orb,true);setup.push('Four preparatory spheres cast');}
  if(id==='wl_jack_frost'){cast('wl_frost_misty',true);setup.push('Frost Misty cast before Jack Frost');}
  if(id==='so_poison_buster'){cast('so_cloud_kill',true);setup.push('Cloud Kill cast before Poison Buster');}
  for(const key of setupSpells)cast(key,true);
  if(setupSpells.length)setup.push('Setup: '+setupSpells.map(key=>SKILLS[key].name).join(' → '));
  if(basic)setup.push('Self-buff followed by a real basic hit');
  if(id==='mado_repair')caster.hp=Math.floor(stats(caster).hp*.58);
  const before=enemies.map(enemy=>enemy.hp);
  state.effects=[];
  cast(id);
  const end=3.1, scenes=[], events=new Map();
  let basicStarted=false, lastSwing=0, swingTime=0;
  for(let i=0;i<=Math.ceil(end/STEP);i++){
    const time=i*STEP;
    if(basic&&!basicStarted&&time>=.45&&!caster.cast){
      caster.attackTimer=0;caster.attackFlash=0;caster.cooldown=0;
      dispatch({type:'focus',targetId:enemies[0].id});
      basicStarted=true;
    }
    if(caster.attackSwing!==lastSwing){lastSwing=caster.attackSwing;swingTime=time;}
    for(const e of state.effects)if(!events.has(e.id))events.set(e.id,{...e,at:time+(e.delay??0)});
    scenes.push({time,effects:state.effects.map(e=>({...e})),
      characters:[{id:caster.id,mapId,hp:caster.hp,x:caster.x,y:caster.y,job:caster.job,skills:caster.skills,wargSummoned:caster.wargSummoned,direction:caster.direction}],
      cast:caster.cast?.remaining>0,swing:caster.attackFlash>0?time-swingTime:null});
    if(i<Math.ceil(end/STEP))advance();
  }
  const observed=[...events.values()];
  if(!observed.some(e=>e.sound===id||(e.kind==='skill'&&e.text===skill.name&&e.fx===skill.fx)))throw Error('No completed Renewal cast was observed.');
  const damage=before.reduce((sum,hp,i)=>sum+Math.max(0,hp-enemies[i].hp),0);
  const amount=observed.find(e=>e.kind==='heal')?.text?.match(/^\+(\d+)/)?.[1];
  const activeSummary=damage>0?Math.round(damage)+' actual target HP removed':id==='mado_repair'?amount+' actual HP repaired'
    :ally?amount+' actual ally SP restored':id==='warg_mastery'&&caster.wargSummoned?'Warg actually called':skill.name+' completed';
  const worldToStage=closeArea
    ?({x,y})=>({x:238+39*x-10*y,y:233-5*x+30*y})
    :({x,y})=>({x:174+x*266/targetX-y*10,y:233-x*10/targetX+y*30});
  const sceneAt=t=>scenes[Math.min(scenes.length-1,Math.max(0,Math.floor(t/STEP)))];
  return {mapId,end,events:observed,damage,summary:[...setup,activeSummary].join(' · ')+'.',
    allyJob:ally?.job,sceneAt,worldToStage,casterPoint:worldToStage({x:0,y:0}),
    targetPoint:worldToStage(target),secondaryPoint:secondary?worldToStage(secondary):null,direction:6,
    actorFxAt(){return {alpha:1};},
    poseAt(t){
      const scene=sceneAt(t);
      return scene.cast?{motion:'cast',clock:t}:scene.swing===null?{motion:'idle',clock:0}:{motion:'attack',clock:scene.swing};
    }};
}
