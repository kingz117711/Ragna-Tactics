// Visual-only routing from the verified PR #257 art review.
// Unlisted entries keep the original PR art; no game rules read these choices.
const words=s=>new Set(s.trim().split(/\s+/));
const current=words(`
  thorn_trap grimtooth soul_destroyer apple_of_idun great_echo metallic_sound adrenaline_rush
  hammer_fall power_thrust boost_knuckle cart_termination grand_cross smite rg_banishing_point
  earth_drive arrow_storm cluster_bomb unlimit focused_arrow_strike wind_walk bowling_bash
  dragon_breath hundred_spear fury chain_combo raging_trifecta gate_of_hell sr_knuckle_arrow
  sr_rampage_blaster sr_rising_dragon nj_wind_blade adoramus duple_light epiclesis highness_heal
  judex assumptio aspen gloria kyrie_eleison sanctuary double_casting diamond_dust so_earth_grave
  psychic_wave napalm_vulcan comet wl_crimson_rock wl_earth_strain wl_summon_lightning_ball
  wl_summon_stone wl_summon_water_ball wl_tetra_vortex jupitel_thunder lord_of_vermilion
  meteor_storm storm_gust
`);
const combined=words(`
  cart_cannon gc_dark_claw sacrifice_paladin rg_overbrand rg_prestige gunslinger_desperado
  rl_fire_dance rk_wind_cutter ko_kunai_explosion nj_huuma basilica back_stab full_strip dispell
  se_solar_explosion wl_soul_expansion sr_tiger_cannon
`);
export const keepsCurrentFieldFx=id=>current.has(id);
export const combinesFieldFx=id=>combined.has(id);
export const sonicBlowVisualScale=1.24;
