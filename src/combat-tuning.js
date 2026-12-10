import library from './combat-origin-reference.json' with {type:'json'};
export const COMBAT_TUNING_REVIEW=true;
const ramp=(level)=>Math.max(0,Math.min(1,(level-29)/121));
const offensive=new Set(['strike','area','ground']);
const delayed=new Set(['meteor_storm','spore_explosion','thorn_trap','cluster_bomb','psychic_wave','dissonance','ugly_dance','reverberation','fire_pillar','gen_demonic_fire']);
const control=new Set(['freeze','stun','root','sleep','silence','blind','immobilize']);
const inferred={single:1.54,area:1.38,control:1.23,delayed:1.40,burst:1.38};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function combatMapLevel(map){
  const nums=String(map?.tier||'').match(/(?:LV\s*)?(\d+)\s*(?:[–-]\s*(\d+))?/i);
  return nums?Math.round((+nums[1]+ +(nums[2]||nums[1]))/2):0;
}
// One world unit by encounter, not by current player level, party size or gear.
// The HP side uses the same unit; the cast/gear tuning below is independent.
export function combatNumberUnit(level){
  return COMBAT_TUNING_REVIEW ? 1+3.75*ramp(level)**1.75:1;
}
export function skillDamageRole(def){
  if(!def||!offensive.has(def.shape)||(!def.power&&!def.renewal?.hitElements))return 'utility';
  if(def.id==='asura_strike'||def.id==='gate_of_hell'||def.renewal?.consumeOrbs||def.renewal?.spendSphere||def.renewal?.spendCutter||def.renewal?.consumeTrigger)return 'burst';
  if(delayed.has(def.id))return 'delayed';
  if(control.has(def.status))return 'control';
  return def.shape==='strike'?'single':'area';
}
export function resolvedSkillOutputFactor(def,rank,level,job){
  const progress=ramp(level), role=skillDamageRole(def);
  if(!COMBAT_TUNING_REVIEW||!progress||role==='utility')return 1;
  let ratio=inferred[role];
  const row=library.rows[def.id];
  if(row&&(Array.isArray(row.job)?row.job.includes(job):row.job===job)){
    // Publisher percentages are in a different stat system. Use their trend
    // as a bounded input, never paste a foreign coefficient into Tactics.
    const native=Math.max(.5,(def.power+(def.powerPer||0)*(def.maxRank-1))*Math.sqrt(def.renewal?.fixedHits||def.hits||1));
    const referenced=Array.isArray(row.ranks)?row.ranks[Math.min(rank,row.ranks.length)-1]:row.total;
    if(referenced>0)ratio=clamp(1.22+Math.log2(Math.max(1,referenced/native))*.30,1.22,role==='burst'?1.76:1.95);
  }
  const trained=def.maxRank===1?1:.75+.25*clamp((rank-1)/(def.maxRank-1),0,1);
  return 1+(ratio-1)*Math.min(1,Math.sqrt(progress*2))*trained;
}
export function reviewBossRelativeHp(level){
  // Initial fixed encounter budgets; under-geared and small parties do not
  // receive different boss HP. Native patterns and threat rules still apply.
  return level<60?1:level<90?1.12:level<120?1.22:level<145?1.29:1.39;
}
export function autoCatalogHealThreshold({manual,legacyPriority,configured}){
  if(manual)return 1;
  const limit=Number.isFinite(configured)?clamp(configured,0,.95):.72;
  return legacyPriority?Math.min(.77,limit):limit;
}

// Weapon proficiency rewards Armory tier and refine, not character level or
// a hidden requirement at the target map. Cards, elements and enchants still
// enter the native combat calculation independently.
export function weaponSkillGearFactor(weapon,refine){
  // Same progression credit for any valid weapon at an equivalent tier.
  // Raw ATK/MATK, set effects and slots are intentionally not normalized.
  if(weapon?.slot!=='weapon')return 1;
  const tier=weapon.armoryTier??weapon.equipLevel;
  if(!Number.isFinite(tier)||tier<30)return 1;
  return 1+.48*Math.sqrt(clamp((tier-10)/140,0,1))+
    .32*clamp(refine/20,0,1)**.75;
}
const tunedSupport=new Set(['blessing','sn_blessing','magnificat','owl_eye','true_sight','concentration','sightless_mind','enchant_poison','improve_concentration']);
export function sourceShapedSupport(def,rank,value){
  // Keep the utility and defenses of specialist buffs intact. Only selected
  // farming damage buffs get a capped strength adjustment.
  if(!tunedSupport.has(def?.id))return value;
  return value>0&&value<.44?Math.min(.44,value*(1+.14*Math.max(1,rank)/def.maxRank)):value;
}
