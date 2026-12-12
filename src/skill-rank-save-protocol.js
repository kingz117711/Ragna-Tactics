import {CATCH_UP_RANK_PREFIX} from './job-catch-up-protocol.js';
import {TAVERN_ROW_PREFIX} from './tavern-save-protocol.js';
import {SKILLS} from './skills-catalog.js';
import {GEAR_ITEMS} from './data.js';
import {FOOTWEAR_ROLL_ID,footwearRollRange} from './footwear-walking.js';

// Save compatibility vocabulary for the first expanded skill-budget pilot.
// These are the caps on the already-shipped reader, not the new caps.
const OLD_RANK_LIMITS=Object.freeze({angelus:1,rl_mass_spiral:5,rl_anti_material_blast:5,rl_weapon_drill:0,rl_field_guard:0,ko_kunai_explosion:5,ko_kunai_splash:5,ninja_ice:5,oboro_dance:5,ko_shadow_snare:0,ko_throwing_form:0,ko_spell_form:0,comet:5,chain_lightning:5,wl_soul_expansion:5,psychic_wave:5,rg_lance_discipline:0,rg_shield_discipline:0,coluceo_heal:5,judex:5,highness_heal:5,hundred_spear:5,manhole:5,gate_of_hell:5,pal_guardian_vow:0,pal_holy_focus:0,sl_guardian_spirit:0,sl_projection:0,high_sanctuary:5,assumptio:5,hp_mercy:0,dispell:5,sage_ley_focus:0,magnetic_earth:5,endow_blade:5,falcon_assault:5,focused_arrow_strike:5,sniper_trap_calibration:0,spiral_pierce:5,head_crush:5,concentration_knight:5,lk_spear_form:0,lk_iron_guard:0,hw_stormcraft:0,hp_benediction:0,hp_holy_judgement:0,napalm_vulcan:5,mystical_amplification:5,hw_gravity_field:0,hw_stave_crasher:0,pushcart:1,potion_pitcher:5,maximize_power:5,tk_flying:7,tk_kihop:0,star_mark:5,solar_wrath:5,sg_nova:5,sg_solar_warmth:0,sg_lunar_comfort:0,sg_stellar_anger:0,rapid_smiting:0,gloria_domini:0,devotion:5,martyrs_reckoning:0,gypsy_arrow_vulcan:0,gypsy_tarot:0,marionette_control:0,magic_strings:0,raging_palm_strike:0,glacier_fist:0,chain_crush_combo:0,champion_zen:0,champion_steel_body:0,champion_asura_mastery:0,full_chemical_protection:5,slim_potion_pitcher:0,cultivate_plant:0,corrosive_flask:0,full_strip:5,stalker_chase_walk:0,dagger_ambush:0,counter_instinct:0,whitesmith_cart_boost:0,maximum_power_thrust:0,sc_chaos_panic:0,sc_deadly_infection:0,sc_shadow_spell:0,sc_dimensional_door:0,feint_bomb:5,windmill_rush:0,lover_symphony:0,moonlight_serenade:0,song_of_mana:0,echo_song:0,deep_sleep_lullaby:0,gx_weapon_blocking:0,gx_counter_slash:0,gx_poisoning_weapon:0,gx_poison_smoke:0,sre_esha:0,sre_soul_curse:0,sre_curse_explosion:0,sn_bash:0,sn_cold_bolt:0,sn_blessing:0,sr_dragon_combo:0,sr_fallen_empire:0,sr_earth_shaker:0,monk_finger_offensive:0,soul_change:5,professor_spirit_transfer:0,professor_reach:0,professor_bolt_study:0,professor_spirit_ward:0,rogue_double_strafe:0,rogue_bowcraft:0,rogue_ambushcraft:0,sl_eske:7,sl_kaina:5,sniper_mark:0,performer_encore:0,performer_breath_control:0,tarot_card:5,al_potion_craft:0,al_acid_craft:0,ac_venom_splasher:0,ac_venom_edge:0,ac_katar_technique:0,ac_dagger_technique:0,rg_pinpoint_attack:0,so_earth_grave:5,mado_license:5,ninja_sixteenth_night:0,so_warmer:0,so_striking:0,so_vacuum:0,se_lunar_stance:0,se_new_moon_kick:0,se_full_moon_kick:0,se_light_of_moon:0,gen_blood_sucker:0,gen_illusion_doping:0,gen_demonic_fire:0,rl_round_trip:0,rl_crimson_marker:0,rl_dragon_tail:0,ranger_detonator:0,ranger_warg_dash:0,rg_piety:0,ab_renovatio:0,ab_oratio:0});
export const SKILL_RANK_SAVE_PROTOCOL=1;
export const SKILL_RANK_ROW_PREFIX='rt-card-v6:';

export const requiresExpandedSkillRank=(id,rank)=>Object.hasOwn(OLD_RANK_LIMITS,id)&&rank>OLD_RANK_LIMITS[id];

function* expandedFootwearRows(state){
  const bag=Array.isArray(state?.inventory?.gearItems)?state.inventory.gearItems:[];
  const worn=Array.isArray(state?.characters)?state.characters.flatMap(c=>Object.values(c?.gear??{})):[];
  for(const item of [...bag,...worn]){
    const rolls=Array.isArray(item?.affixes)?item.affixes.filter(affix=>affix?.id===FOOTWEAR_ROLL_ID):[];
    if(rolls.length)yield {item,rolls};
  }
}
export function needsExpandedSkillReader(state){
  return !expandedFootwearRows(state).next().done||Array.isArray(state?.characters)&&state.characters.some(c=>
    Object.entries(OLD_RANK_LIMITS).some(([id,oldCap])=>Number.isSafeInteger(c?.skills?.[id])&&c.skills[id]>oldCap)
  );
}

export function hasSkillRankPrefix(raw){
  return typeof raw==='string'&&(raw.startsWith(SKILL_RANK_ROW_PREFIX)||raw.startsWith(CATCH_UP_RANK_PREFIX)||raw.startsWith(TAVERN_ROW_PREFIX));
}

// Scoped to the changed fields: the legacy save route remains compatible
// with its existing envelope, while these fields cannot strand either reader.
export function validExpandedSkillShape(state,{footwearOnly=false}={}){
  for(const {item,rolls} of expandedFootwearRows(state)){
    const gear=GEAR_ITEMS[item.itemId]||null;
    const range=gear?.slot==='footwear'?footwearRollRange(gear.equipLevel):null;
    if(!range||rolls.length!==1||!Number.isInteger(rolls[0].value)||rolls[0].value<range[0]||rolls[0].value>range[1])return false;
  }
  if(footwearOnly||!Array.isArray(state?.characters))return true;
  return state.characters.every(c=>Object.keys(OLD_RANK_LIMITS).every(id=>{
    if(!c?.skills||!Object.hasOwn(c.skills,id))return true;
    const rank=c.skills[id];
    return Number.isSafeInteger(rank)&&rank>=1&&rank<=(SKILLS[id]?.maxRank??1);
  }));
}
