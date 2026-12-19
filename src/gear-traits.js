// Specialties sit alongside the base stats. The main-hand weapon supplies
// its named skill bonuses.
export const TRAIT_LABELS = {
  walkPct:'Movement speed',skillDamagePct:'Damaging skills',basicPct:'Basic attacks',areaPct:'Area skills',strikePct:'Strike skills',bossPct:'Boss damage',
  speedPct:'Attack interval reduction',critDamagePct:'Critical damage',crit:'Crit chance',
  magicDamagePct:'Magic damage',rangedDamagePct:'Ranged physical damage',meleePhysicalDamagePct:'Melee physical damage',
  hpPct:'Max HP',defPct:'DEF',mdef:'MDEF',healPct:'Direct healing',healingReceivedPct:'Healing received',
  flee:'Flee',castCutPct:'Cast time reduction',spRegenPct:'SP recovery',
};
export const statSuffix=key=>key==='crit'||key?.endsWith('Pct')?'%':'';
const kinds={
  Dagger:'dagger',Katar:'katar',Bow:'bow',Rod:'rod','Two-Handed Rod':'staff',Mace:'mace',
  'One-Handed Sword':'sword','Two-Handed Sword':'greatsword','One-Handed Axe':'cartaxe','Two-Handed Axe':'axe',
  Spear:'spear','Two-Handed Spear':'spear',Book:'book',Knuckle:'knuckle',Revolver:'revolver',
  Rifle:'rifle',Shotgun:'shotgun','Gatling Gun':'gatling','Grenade Launcher':'grenade',
  'Huuma Shuriken':'huuma','Musical Instrument':'instrument',Whip:'whip'
};
// Name, primary Forge focus, max-level bonus, signature skills, signature bonus.
const weapons={
  dagger:['Ambush','duelist',{basicPct:20,flee:10},['back_stab','sc_fatal_menace','ac_venom_edge'],12],
  katar:['Cross Fang','duelist',{critDamagePct:12},['sonic_blow','rolling_cutter','cross_impact'],17],
  sword:['Swordplay','duelist',{basicPct:6,defPct:3},['bash','rk_sonic_wave','shield_charge'],12],
  greatsword:['Cleave','assault',{areaPct:8},['bowling_bash','rk_wind_cutter','ignition_break'],10],
  spear:['Impale','assault',{bossPct:7},['pierce','spiral_pierce','hundred_spear','rg_overbrand'],12],
  spellblade:['Mystic Edge','sorcery',{magicDamagePct:5,healingReceivedPct:5},['ninja_fire','nj_wind_blade','psychic_wave','sn_bolt'],13],
  bow:['Deadeye','marksman',{rangedDamagePct:6},['double_strafe','focused_arrow_strike','aimed_bolt'],12],
  instrument:['Encore','marksman',{spRegenPct:14},['arrow_vulcan','metallic_sound','great_echo'],16],
  whip:['Dance of Rain','marksman',{speedPct:5},['gypsy_arrow_vulcan','severe_rainstorm','reverberation'],14],
  rod:['Benediction','sorcery',{healPct:10,castCutPct:5},['holy_light','judex','adoramus','sl_esma','sre_espa'],12],
  staff:['Cataclysm','sorcery',{areaPct:8},['storm_gust','meteor_storm','wl_crimson_rock','comet'],11],
  book:['Spell Fist','sorcery',{basicPct:8},['fire_bolt','lightning_bolt','cold_bolt','diamond_dust','psychic_wave'],15],
  grimoire:['Elemental Rift','sorcery',{castCutPct:8},['psychic_wave','diamond_dust','so_earth_grave'],14],
  starbook:['Sun and Moon','assault',{strikePct:7},['se_solar_explosion','se_full_moon_kick','solar_wrath'],13],
  mace:['Judgment','assault',{basicPct:8,healPct:6},['mammonite','investigate','asura_strike'],12],
  hybridmace:['Exorcism','devotion',{healPct:9,magicDamagePct:4},['magnus_exorcismus','judex','adoramus'],12],
  knuckle:['Spirit Chain','assault',{strikePct:7},['asura_strike','chain_combo','sr_tiger_cannon','gate_of_hell'],12],
  cartaxe:['Overdrive','assault',{bossPct:6},['cart_revolution','cart_termination','cart_cannon','cart_tornado'],14],
  axe:['Whirlwind','assault',{areaPct:7},['axe_tornado','power_swing','arm_cannon'],13],
  revolver:['Quick Draw','marksman',{speedPct:5},['gunslinger_rapid','gunslinger_desperado','rl_fire_dance'],14],
  rifle:['Longshot','marksman',{bossPct:8},['gun_tracking','gun_piercing_shot','rl_mass_spiral'],12],
  shotgun:['Scattershot','marksman',{strikePct:8},['gun_fullbuster','gun_dust'],14],
  gatling:['Sustained Fire','marksman',{basicPct:10},['rl_round_trip','gunslinger_rapid'],12],
  grenade:['Demolition','marksman',{areaPct:9},['rl_dragon_tail','gun_fullbuster'],12],
  huuma:['Spinning Petal','assault',{areaPct:6,castCutPct:4},['nj_huuma','ko_swirling_petal','ko_kunai_explosion'],14]
};
weapons.lute=weapons.instrument;
const roles={
  strike:['Vanguard','assault',{strikePct:6},{areaPct:4},{basicPct:4}],
  critical:['Predator','duelist',{critDamagePct:10},{flee:14},{speedPct:3}],
  ranged:['Eagle Eye','marksman',{rangedDamagePct:5},{bossPct:3},{flee:10}],
  arcane:['Invoker','sorcery',{magicDamagePct:5},{castCutPct:5},{spRegenPct:9}],
  guard:['Bulwark','guard',{hpPct:6},{defPct:4},{healingReceivedPct:6}],
  support:['Mercy','devotion',{healPct:8},{spRegenPct:12},{castCutPct:4}]
};
const field={
  armor:['Endurance','guard',{hpPct:3}],head:['Concentration','devotion',{spRegenPct:6}],
  shield:['Aegis','guard',{defPct:3}],garment:['Evasion','guard',{flee:8}],
  footwear:['Second Wind','guard',{healingReceivedPct:3}]
};
// Independent trinket roles. Native hunt signatures still win.
const accessories={
  skirmish:['Skirmisher','duelist',{basicPct:4,flee:6}], recovery:['Restoration','devotion',{healPct:5,spRegenPct:6}],
  graceArcane:['Arcane','sorcery',{skillDamagePct:8,spRegenPct:8}],
  arcane:['Arcane','sorcery',{skillDamagePct:4,spRegenPct:4}], trail:['Trailblazer','duelist',{walkPct:5}], guard:['Guard','guard',{defPct:4,mdef:8}],
  ranged:['Marksman','marksman',{rangedDamagePct:4,flee:6}], strike:['Striker','assault',{skillDamagePct:4,basicPct:2}],
  crit:['Predator','duelist',{crit:2,critDamagePct:5}],
  forgeStrike:['Flame Lord','assault',{strikePct:6,critDamagePct:4}],
  forgeArcane:['Spellstone','sorcery',{magicDamagePct:5,spRegenPct:7}],
  forgeGuard:['Temporal Guard','guard',{defPct:5,healingReceivedPct:5}],
  forgeRanged:['Emerald Volley','marksman',{rangedDamagePct:5,areaPct:4}],
  forgeRecovery:['Quiet Resolve','devotion',{healPct:6,spRegenPct:8}],
  forgeBasic:['Imperial Momentum','duelist',{basicPct:5,speedPct:3}]
};
const cache=new WeakMap();
export function gearTrait(item){
  if(!item||typeof item!=='object')return null;
  if(cache.has(item))return cache.get(item);
  const family=item.progressionFamily||kinds[item.kind];
  const role=roles[item.progressionRole||item.setPieceId?.match(/^progression_\d+_(\w+?)_/)?.[1]];
  const index=['armor','garment','footwear'].indexOf(item.slot);
  const profile=item.slot?.startsWith('accessory')?(item.hunt?['Trinket','duelist',{}]:accessories[item.accessoryRole]):item.slot==='weapon'?weapons[family]:role&&index>=0?[role[0],role[1],role[index+2]]:field[item.slot];
  if(!profile)return null;
  const [name,focus,raw,skills=[],pct=0]=profile;
  const scale=.2+.8*Math.min(150,item.equipLevel||1)/150;
  const stats=Object.fromEntries(Object.entries(raw).map(([key,n])=>[key,Math.max(1,Math.round(n*scale))]));
  for(const [key,value] of Object.entries(item.specialty??{}))stats[key]=(stats[key]||0)+value;
  const result=Object.freeze({name:item.hunt?item.hunt+' · '+name:name,focus,stats:Object.freeze(stats),skills:Object.freeze(skills),skillPct:Math.round(pct*scale)});
  cache.set(item,result);
  return result;
}
export function traitText(item,skills){
  const t=gearTrait(item);
  if(!t)return '';
  const parts=Object.entries(t.stats).map(([k,n])=>TRAIT_LABELS[k]+' +'+n+statSuffix(k));
  if(t.skillPct)parts.push(t.skills.map(id=>skills[id].name).join(' / ')+' +'+t.skillPct+'%');
  return [t.name,...parts].join(' · ');
}
// One additive bucket per direct attack. A ground field counts as area
// even if there is only one victim. Exclude summons and secondary procs.
export function attackTraitPct(st,kind,skill,boss,options){
  if(options?.cardSecondary||options?.playerTempo===false)return 0;
  const basic=kind==='hit'||kind==='critical';
  if(!basic&&!skill)return 0;
  const category=basic?st.basicPct:skill.shape==='strike'?st.strikePct:
    ['area','ground'].includes(skill.shape)?st.areaPct:0;
  return category+(!basic&&skill?(st.skillDamagePct||0):0)+(boss?st.bossPct:0)+(!basic&&st.signature?.skills.includes(skill.id)?st.signature.skillPct:0);
}
