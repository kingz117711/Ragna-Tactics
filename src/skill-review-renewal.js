// Opt-in review manifest. Add IDs only after the real Ragna gameplay build
// has landed in this preview and the class/skill has passed its cast tests.
import {PRONTERA_ONLY} from './preview/prontera/matches.js';
import {SELECTED_FX} from './skill-review-preset.js';

export const RENEWAL_REVIEW_IDS = Object.freeze([
  "wl_summon_fire_ball",
  "wl_summon_water_ball",
  "wl_summon_lightning_ball",
  "wl_summon_stone",
  "wl_soul_expansion",
  "wl_crimson_rock",
  "wl_frost_misty",
  "wl_jack_frost",
  "wl_hell_inferno",
  "wl_earth_strain",
  "wl_tetra_vortex",
  "so_earth_grave",
  "so_varetyr_spear",
  "so_cloud_kill",
  "so_poison_buster",
  "so_spell_fist",
  "rk_enchant_blade",
  "rk_sonic_wave",
  "rk_wind_cutter",
  "rg_banishing_point",
  "rg_cannon_spear",
  "rg_shield_press",
  "rg_prestige",
  "rg_overbrand",
  "gc_dark_claw",
  "gc_hallucination_walk",
  "sc_fatal_menace",
  "sr_rising_dragon",
  "sr_tiger_cannon",
  "sr_rampage_blaster",
  "sr_knuckle_arrow",
  "adoramus",
  "duple_light",
  "epiclesis",
  "highness_heal",
  "praefatio",
  "warg_mastery",
  "warg_teeth",
  "warg_bite",
  "trap_research",
  "cluster_bomb",
  "unlimit",
  "axe_boomerang",
  "axe_tornado",
  "power_swing",
  "mado_license",
  "boost_knuckle",
  "vulcan_arm",
  "flame_launcher",
  "cold_slower",
  "arm_cannon",
  "mado_repair",
  "reverberation",
  "metallic_sound",
  "great_echo",
  "gloomy_day",
  "cart_remodeling",
  "cart_tornado",
  "special_pharmacy",
  "thorn_trap",
  "spore_explosion",
  "gun_chain_action",
  "gun_piercing_shot",
  "gun_dust",
  "rl_fire_dance",
  "rl_mass_spiral",
  "rl_anti_material_blast",
  "nj_shuriken_training",
  "nj_mastery",
  "nj_huuma",
  "nj_ice_spear",
  "nj_wind_blade",
  "ko_kunai_explosion",
  "ko_kunai_splash",
  "ko_swirling_petal",
  "se_solar_stance", "se_blaze_kick", "se_solar_explosion",
  "se_stellar_stance", "se_flash_kick", "se_falling_stars",
  "sl_estun", "sl_esma", "sl_kaahi",
  "sre_soul_collection", "sre_soul_energy_research", "sre_espa", "sre_eswhoo", "sre_kaute"
]);

// Identity pairs verified in Prontera Grind index.html, revision
// f47bf27e3092c385ba050da1cdb2fde4176f5183. The runtime ID is pinned, not
// discovered by matching labels. This fixture borrows visuals, not mechanics.
export const RENEWAL_FX_CANDIDATES = Object.freeze({
  "wl_soul_expansion": [
    "Soul Expansion",
    "wl_seal"
  ],
  "wl_crimson_rock": [
    "Crimson Rock",
    "wl_det"
  ],
  "wl_jack_frost": [
    "Jack Frost",
    "wl_frost"
  ],
  "wl_tetra_vortex": [
    "Tetra Vortex",
    "wl_vortex"
  ],
  "so_earth_grave": [
    "Earth Grave",
    "so_grave"
  ],
  "so_varetyr_spear": [
    "Varetyr Spear",
    "so_varetyr"
  ],
  "so_poison_buster": [
    "Poison Buster",
    "so_buster"
  ],
  "so_spell_fist": [
    "Spell Fist",
    "so_strike"
  ],
  "rk_enchant_blade": [
    "Enchant Blade",
    "rk_enchant"
  ],
  "rk_sonic_wave": [
    "Sonic Wave",
    "rk_charge"
  ],
  "rk_wind_cutter": [
    "Wind Cutter",
    "rk_wind"
  ],
  "rg_banishing_point": [
    "Banishing Point",
    "rg_vanish",
    "Vanishing Point"
  ],
  "rg_cannon_spear": [
    "Cannon Spear",
    "rg_cannon"
  ],
  "rg_prestige": [
    "Prestige",
    "rg_prestige"
  ],
  "rg_overbrand": [
    "Overbrand",
    "rg_over"
  ],
  "gc_dark_claw": [
    "Dark Claw",
    "gc_claw"
  ],
  "gc_hallucination_walk": [
    "Hallucination Walk",
    "gc_veil"
  ],
  "sc_fatal_menace": [
    "Fatal Menace",
    "sc_fatal"
  ],
  "sr_rising_dragon": [
    "Rising Dragon",
    "su_rising"
  ],
  "sr_tiger_cannon": [
    "Tiger Cannon",
    "su_tiger"
  ],
  "sr_rampage_blaster": [
    "Rampage Blaster",
    "su_rampage"
  ],
  "sr_knuckle_arrow": [
    "Knuckle Arrow",
    "su_knuckle"
  ],
  "adoramus": [
    "Adoramus",
    "ab_judge"
  ],
  "duple_light": [
    "Duple Light",
    "ab_duple"
  ],
  "epiclesis": [
    "Epiclesis",
    "ab_epiclesis"
  ],
  "highness_heal": [
    "Highness Heal",
    "ab_highness"
  ],
  "praefatio": [
    "Praefatio",
    "ab_ward"
  ],
  "warg_bite": [
    "Warg Bite",
    "rg_bite"
  ],
  "cluster_bomb": [
    "Cluster Bomb",
    "rg_cluster"
  ],
  "unlimit": [
    "No Limits",
    "rg_unlimit",
    "Unlimit"
  ],
  "axe_boomerang": [
    "Axe Boomerang",
    "mc_boomerang"
  ],
  "axe_tornado": [
    "Axe Tornado",
    "mc_rocket"
  ],
  "power_swing": [
    "Power Swing",
    "mc_swing"
  ],
  "vulcan_arm": [
    "Vulcan Arm",
    "mc_gat"
  ],
  "arm_cannon": [
    "Arm Cannon",
    "mc_over"
  ],
  "reverberation": [
    "Reverberation",
    "bd_reverb"
  ],
  "metallic_sound": [
    "Metallic Sound",
    "bd_metal"
  ],
  "great_echo": [
    "Great Echo",
    "mw_echo"
  ],
  "gloomy_day": [
    "Gloomy Day",
    "bd_gloomy",
    "Gloomy Shyness"
  ],
  "thorn_trap": [
    "Thorn Trap",
    "ge_thorn"
  ],
  "spore_explosion": [
    "Spore Explosion",
    "ge_spore"
  ],
  "rl_fire_dance": [
    "Fire Dance",
    "rb_fire"
  ],
  "ko_kunai_explosion": [
    "Kunai Explosion",
    "ko_kunai"
  ],
  "ko_swirling_petal": [
    "Swirling Petal",
    "ko_petal"
  ]
});

const donorById = new Map(PRONTERA_ONLY.map(entry => [entry.id, entry]));

export function renewalReviewEntries(skills, ids = RENEWAL_REVIEW_IDS) {
  return [...new Set(ids)].flatMap(id => {
    if (typeof id !== 'string' || !Object.hasOwn(skills,id) || Object.hasOwn(SELECTED_FX,id)) return [];
    const skill = skills[id];
    if (!skill || typeof skill.name !== 'string' || !skill.job) return [];
    const candidate = Object.hasOwn(RENEWAL_FX_CANDIDATES, id) ? RENEWAL_FX_CANDIDATES[id] : null;
    const donor = candidate && donorById.get(candidate[1]);
    // If an identity was repurposed in either catalog, leave it unmatched.
    const match = donor?.name === (candidate?.[2]||candidate?.[0]) && skill.name === candidate?.[0] && skill.shape !== 'passive'
      ? {...donor, kind: candidate[2] ? 'alternate name' : 'same name'} : null;
    return [{id, match}];
  });
}
