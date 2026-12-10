"""Compile every playable attack skill's reach from the real Ragnarok Online data.

The catalog was authored without a spatial field on most skills, so the simulator
fell back to the caster's basic-attack range: Soul Destroyer, Fire Bolt, Arrow
Vulcan, Acid Demonstration and about sixty other ranged skills all resolved as
melee. This script fixes that from the source instead of by hand.

Source of truth: rAthena's `db/re/skill_db.yml` at the commit the equipment
ladder already pins. Its `Range` field is the base input to rAthena's cast-range calculation:

  *  `9`  -- a fixed nine-cell cast range (Fire Bolt, Holy Light, Soul Curse)
  *  `-9` -- signed base range (Double Strafe, Arrow Repel, Tracking); rAthena
             uses the magnitude or weapon range depending on configuration
  *  `0` or blank -- cast on the caster (Magnum Break, Frost Nova, Meteor
             Assault): a melee-envelope sweep, never a ranged cast
  *  `1`/`2`/`3` -- a short reach, usually a lunging or shield skill

`cells` in the output is that raw number: the signed RO value, so a negative row
keeps the source sign for the documented Tactics conversion. `rt` is the reach
Ragna Tactics plays the skill at, in simulator distance units.

The mapping from a Ragna Tactics skill id to its RO row lives in SKILL_SOURCES
below. It is deliberately explicit: several Tactics skills are named after the
effect rather than the RO row (Meteor Assault exists for both Assassin and
Assassin Cross, Sharp Shooting is Sniper's Focused Arrow Strike, Arrow Repel is
the Archer Charge Arrow), and a name-matching heuristic silently attached the
wrong rows earlier in development.

    python3 scripts/build_skill_ranges.py            # write the registry
    python3 scripts/build_skill_ranges.py --check    # fail if stale

The generated registry is `src/skill-ranges.json`; the method and the per-class
tables are documented in `docs/SKILL-RANGES.md`.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'db' / 'skill_db.yml'
SOURCE_REPO = 'rathena/rathena'
SOURCE_PATH = 'db/re/skill_db.yml'
SOURCE_COMMIT = '6b917c1808cc93c65f27f47079b2c58a11df7c6c'
SOURCE_SHA256 = 'e7d6748fc042f2c569083865774f91934ce2fcf8ec3bf201ff18e942e5bc0fdb'
OUT = ROOT / 'src' / 'skill-ranges.json'
CATALOG = ROOT / 'src' / 'skills-catalog.tsv'

# One RO cell is a 1x1 tile. Tactics plays on a wider melee envelope (2.6 units
# stand in for RO's adjacent-tile melee) and its maps are drawn about 1:0.43, so
# a cell beyond the melee envelope is worth 0.43 units. Every rung of the
# conversion is rounded to 0.1 so the registry stays readable and diffable.
#
# The pure ladder is deliberately *not* floored to the longest basic attack in
# the game: RO's Archer outranges a Wizard's bolt too (a bow is 5 cells, a bolt
# 9), and flattening every ranged skill onto one number throws away the
# ordering that makes a 4-cell Soul Destroyer different from a 13-cell Cross
# Ripper Slasher. What the runtime guarantees instead is that no skill is ever
# shorter than *its own caster's* basic attack -- see `skillRange` in sim.js.
CELL_UNIT = 0.43
MELEE_ENVELOPE = 2.6
# the client clamps any server-side base range to 14 cells.
MAX_CELLS = 14
# Movements (not casts) keep their tuned travel reach; see DASH_REACH in skills-catalog.js.
DASH_SKILLS = {'sc_dimensional_door', 'ranger_warg_dash', 'ranger_detonator'}


def rt_for(cells: int) -> float:
    """Simulator reach for a signed RO range value."""
    if cells == 0:
        return MELEE_ENVELOPE
    # Tactics uses a one-cell adjustment for signed rows. This is a simulator
    # conversion, not an additive weapon-range rule in rAthena.
    # -15 and -11 rows describe a rifle, not a hand-held reach; the clamp is the
    # client's own 14-cell ceiling, so the authored value is 14 here too.
    span = min(abs(cells), MAX_CELLS) - (2 if cells < 0 else 1)
    return round(MELEE_ENVELOPE + span * CELL_UNIT, 1)


def key(id: str, ro: str, cells: int, note: str | None = None) -> tuple:
    return (id, ro, cells, note)


# ---------------------------------------------------------------------------
# id -> the RO row the skill actually is, plus a note when Tactics departs from
# the raw cell count (only three places do, and each says why).
# ---------------------------------------------------------------------------
SKILL_SOURCES = [
    # --- first jobs -------------------------------------------------------
    key('bash', 'SM_BASH', -1),
    key('magnum_break', 'SM_MAGNUM', 0),
    key('provoke', 'SM_PROVOKE', 9),
    key('fire_bolt', 'MG_FIREBOLT', 9),
    key('cold_bolt', 'MG_COLDBOLT', 9),
    key('lightning_bolt', 'MG_LIGHTNINGBOLT', 9),
    key('napalm_beat', 'MG_NAPALMBEAT', 9),
    key('soul_strike', 'MG_SOULSTRIKE', 9),
    key('frost_diver', 'MG_FROSTDIVER', 9),
    key('fire_ball', 'MG_FIREBALL', 9),
    key('fire_wall', 'MG_FIREWALL', 9),
    key('stone_spike', 'WZ_EARTHSPIKE', 9),
    key('frost_nova', 'WZ_FROSTNOVA', 0),
    key('jupitel_thunder', 'WZ_JUPITEL', 9),
    key('double_strafe', 'AC_DOUBLE', -9),
    key('arrow_shower', 'AC_SHOWER', -9),
    key('charge_arrow', 'AC_CHARGEARROW', -9),
    key('arrow_repel', 'AC_CHARGEARROW', -9),
    key('ac_owl', 'SN_SHARPSHOOTING', 11),
    key('holy_light', 'AL_HOLYLIGHT', 9),
    key('mammonite', 'MC_MAMMONITE', -1),
    key('cart_revolution', 'MC_CARTREVOLUTION', 1),
    key('envenom', 'TF_POISON', -2),
    key('sand_attack', 'TF_SPRINKLESAND', 1),
    key('th_throw_stone', 'TF_THROWSTONE', 7),
    # --- swordsman line ---------------------------------------------------
    key('pierce', 'KN_PIERCE', -2),
    key('spear_stab', 'KN_SPEARSTAB', -4),
    key('brandish_spear', 'KN_BRANDISHSPEAR', -2),
    key('bowling_bash', 'KN_BOWLINGBASH', -2),
    key('spiral_pierce', 'LK_SPIRALPIERCE', 4),
    key('head_crush', 'LK_HEADCRUSH', 4),
    key('joint_beat', 'LK_JOINTBEAT', 4),
    key('hundred_spear', 'RK_HUNDREDSPEAR', 7),
    key('rk_sonic_wave', 'RK_SONICWAVE', 11),
    key('rk_wind_cutter', 'RK_WINDCUTTER', 0),
    key('ignition_break', 'RK_IGNITIONBREAK', 0),
    key('rune_mastery', 'RK_RUNEMASTERY', 0),
    key('shield_charge', 'CR_SHIELDCHARGE', 3),
    key('smite', 'CR_SHIELDCHARGE', 3),
    key('grand_cross', 'CR_GRANDCROSS', 9),
    key('sacrifice_paladin', 'PA_SACRIFICE', 0,
        'rAthena files Sacrifice without a Range field because it is a support redirection, not a throw. Tactics plays it as the melee-envelope support cast it is.'),
    key('rapid_smiting', 'PA_SHIELDCHAIN', 7,
        'Shield Chain is a thrown shield in RO but rAthena leaves Range empty; Tactics plays it at the mid rank of the Shield Boomerang ladder (3-11 cells) it shares a family with.'),
    key('martyrs_reckoning', 'PA_SACRIFICE', 0),
    key('shield_spell', 'LG_SHIELDSPELL', 0),
    key('earth_drive', 'LG_EARTHDRIVE', 0),
    # --- acolyte / priest line --------------------------------------------
    key('lex_divina', 'PR_LEXDIVINA', 5),
    key('judex', 'AB_JUDEX', 11),
    key('adoramus', 'AB_ADORAMUS', 11),
    key('epiclesis', 'AB_EPICLESIS', 11),
    key('hp_holy_judgement', 'AB_JUDEX', 11),
    key('ab_oratio', 'AB_ORATIO', 0),
    # --- mage / wizard line -----------------------------------------------
    key('napalm_vulcan', 'HW_NAPALMVULCAN', 9),
    key('comet', 'WL_COMET', 11),
    key('chain_lightning', 'WL_CHAINLIGHTNING', 11),
    key('hw_gravity_field', 'HW_GRAVITATION', 14,
        'RO files Gravitation Field at 18 cells; the client clamps server-side cast ranges to 14, so Tactics plays the clamped 14.'),
    key('dispell', 'SA_DISPELL', 9),
    key('spell_breaker', 'SA_SPELLBREAKER', 9),
    key('magnetic_earth', 'SA_GRAVITY', 9),
    key('professor_spirit_transfer', 'HP_MANARECHARGE', 9,
        'Mana Recharge carries no Range field; Spirit Transfer is a party support cast that RO resolves at ally range, so Tactics keeps 9 cells.'),
    key('soul_change', 'PF_SOULCHANGE', 9),
    key('diamond_dust', 'SO_DIAMONDDUST', 9),
    key('psychic_wave', 'SO_PSYCHIC_WAVE', 9),
    # --- archer line ------------------------------------------------------
    key('blitz_beat', 'HT_BLITZBEAT', 5),
    key('ankle_snare', 'HT_ANKLESNARE', 3),
    key('skid_trap', 'HT_SKIDTRAP', 3),
    key('land_mine', 'HT_LANDMINE', 3),
    key('claymore_trap', 'HT_CLAYMORETRAP', 3),
    key('falcon_assault', 'SN_FALCONASSAULT', 9),
    key('focused_arrow_strike', 'SN_SHARPSHOOTING', 11),
    key('sniper_mark', 'SN_SHARPSHOOTING', 11),
    key('arrow_storm', 'RA_ARROWSTORM', 9),
    key('warg_strike', 'RA_WUGSTRIKE', 9),
    key('warg_bite', 'RA_WUGBITE', 9),
    key('aimed_bolt', 'RA_AIMEDBOLT', 9),
    key('cluster_bomb', 'RA_CLUSTERBOMB', 3),
    key('ranger_warg_dash', 'RA_WUGDASH', 0),
    # --- merchant line ----------------------------------------------------
    key('hammer_fall', 'BS_HAMMERFALL', 1),
    key('smith_hammer', 'BS_HAMMERFALL', 1),
    key('melt_down', 'WS_MELTDOWN', 0,
        'Shattering Strike strikes the foe in front of the smith; RO leaves Range empty and the client resolves it at weapon range.'),
    key('cart_termination', 'WS_CARTTERMINATION', -2),
    key('axe_boomerang', 'NC_AXEBOOMERANG', 9),
    key('axe_tornado', 'NC_AXETORNADO', 0),
    key('power_swing', 'NC_POWERSWING', 1),
    key('boost_knuckle', 'NC_BOOSTKNUCKLE', 11),
    key('vulcan_arm', 'NC_VULCANARM', 13),
    key('flame_launcher', 'NC_FLAMELAUNCHER', 5),
    key('cold_slower', 'NC_COLDSLOWER', 7),
    key('arm_cannon', 'NC_ARMSCANNON', 9),
    key('mado_gear', 'NC_MADOLICENCE', 0),
    # --- thief / assassin line --------------------------------------------
    key('sonic_blow', 'AS_SONICBLOW', 1),
    key('grimtooth', 'AS_GRIMTOOTH', 7),
    key('meteor_assault', 'ASC_METEORASSAULT', 0),
    key('meteor_assault_cross', 'ASC_METEORASSAULT', 0),
    key('soul_destroyer', 'ASC_BREAKER', 4,
        'Soul Destroyer is a ranged physical hit in every RO build. The 2022 kRO revamp trimmed its cast range from 10 cells to 4; Tactics keeps the current 4 rather than treating it as a melee skill.'),
    key('ac_venom_splasher', 'AS_SPLASHER', 1),
    key('ac_venom_edge', 'AS_VENOMDUST', 2),
    key('cross_impact', 'GC_CROSSIMPACT', 7),
    key('cross_ripper_slasher', 'GC_CROSSRIPPERSLASHER', 13),
    key('dark_illusion', 'GC_DARKILLUSION', 9),
    key('rolling_cutter', 'GC_ROLLINGCUTTER', 0),
    key('gx_counter_slash', 'GC_COUNTERSLASH', 0),
    key('gx_poison_smoke', 'GC_POISONSMOKE', 5),
    key('steal_coin', 'RG_STEALCOIN', 1),
    key('back_stab', 'RG_BACKSTAP', -1),
    key('raid', 'RG_RAID', 0),
    key('strip_armor', 'RG_STRIPARMOR', 1),
    key('full_strip', 'ST_FULLSTRIP', 1),
    key('rogue_double_strafe', 'AC_DOUBLE', -9),
    key('dagger_ambush', 'SC_FEINTBOMB', 0),
    key('triangle_shot', 'SC_TRIANGLESHOT', -9,
        'rAthena leaves Triangle Shot blank; the Rogue fires it from bow range, so Tactics uses the same weapon-plus-nine rule as Double Strafe.'),
    key('manhole', 'SC_MANHOLE', 7),
    key('sc_deadly_infection', 'SC_BLOODYLUST', 7),
    key('sc_dimensional_door', 'SC_DIMENSIONDOOR', 7,
        'Dimension Door is a teleport: Tactics resolves it as a dash to a chosen tile rather than a cast range, and the runtime keeps its own dash reach.'),
    key('feint_bomb', 'SC_FEINTBOMB', 0),
    # --- monk / champion line ---------------------------------------------
    key('raging_trifecta', 'MO_TRIPLEATTACK', -1),
    key('investigate', 'MO_INVESTIGATE', 2),
    key('chain_combo', 'MO_CHAINCOMBO', -2),
    key('monk_finger_offensive', 'MO_FINGEROFFENSIVE', 9),
    key('asura_strike', 'MO_EXTREMITYFIST', -2),
    key('tiger_knuckle', 'CH_TIGERFIST', -2),
    key('chain_crush_combo', 'CH_CHAINCRUSH', -2),
    key('glacier_fist', 'CH_TIGERFIST', -2),
    key('raging_palm_strike', 'CH_PALMSTRIKE', -2),
    key('sr_knuckle_arrow', 'SR_KNUCKLEARROW', -2,
        "Knuckle Arrow carries no Range field; RO fires it from the Sura's own weapon range, which is the negative-cell convention Tactics reads here."),
    key('gate_of_hell', 'SR_GATEOFHELL', 7),
    # --- performer line ---------------------------------------------------
    key('arrow_vulcan', 'CG_ARROWVULCAN', 9),
    key('clown_arrow', 'CG_ARROWVULCAN', 9),
    key('gypsy_arrow_vulcan', 'CG_ARROWVULCAN', 9),
    key('slinging_arrow', 'BA_MUSICALSTRIKE', 9),
    key('dissonance', 'BA_DISSONANCE', 0,
        'Bard songs are performed around the caster, not cast at a target, so RO leaves their Range empty; Tactics keeps the melee envelope.'),
    key('ugly_dance', 'DC_UGLYDANCE', 0,
        'Hip Shaker is a dance performed in place; RO declares no cast range.'),
    key('sorrow_dance', 'DC_UGLYDANCE', 0,
        'Sorrow Dance is a dance performed in place; RO declares no cast range.'),
    key('tarot_card', 'CG_TAROTCARD', 9),
    key('gypsy_tarot', 'CG_TAROTCARD', 9),
    key('severe_rainstorm', 'WM_SEVERE_RAINSTORM', 9),
    key('reverberation', 'WM_REVERBERATION', 9),
    key('metallic_sound', 'WM_METALICSOUND', 9),
    key('great_echo', 'WM_GREAT_ECHO', 9),
    key('gloomy_day', 'WM_GLOOMYDAY', 9),
    key('deep_sleep_lullaby', 'WM_LULLABY_DEEPSLEEP', 9,
        'rAthena gives Deep Sleep Lullaby no Range field; the client applies it out to song range, which Tactics plays at 9 cells.'),
    # --- alchemist line ---------------------------------------------------
    key('demonstration', 'AM_DEMONSTRATION', 9),
    key('acid_terror', 'AM_ACIDTERROR', 9),
    key('creator_acid', 'CR_ACIDDEMONSTRATION', 9),
    key('corrosive_flask', 'GN_FIRE_EXPANSION_ACID', 11,
        'The corrosive flask is the acid branch of Fire Expansion in rAthena, and that row declares 11 cells.'),
    key('cultivate_plant', 'CR_CULTIVATION', 1),
    key('cart_cannon', 'GN_CARTCANNON', 11),
    key('cart_tornado', 'GN_CART_TORNADO', 1),
    key('thorn_trap', 'GN_THORNS_TRAP', 9),
    key('spore_explosion', 'GN_SPORE_EXPLOSION', 11),
    # --- taekwon / star line ----------------------------------------------
    key('tk_kick', 'TK_STORMKICK', -2),
    key('tk_tornado', 'TK_STORMKICK', -2),
    key('tk_roundhouse', 'TK_TURNKICK', -2),
    key('tk_counter', 'TK_COUNTER', -2),
    key('tk_flying', 'TK_JUMPKICK', 9),
    key('star_mark', 'SJ_STARSTANCE', 0),
    key('solar_wrath', 'SJ_SOLARBURST', 0),
    key('sg_nova', 'SJ_NOVAEXPLOSING', 3),
    key('se_union', 'SG_FUSION', 0),
    key('se_flash_kick', 'SJ_FLASHKICK', 1),
    key('se_blaze_kick', 'SJ_PROMINENCEKICK', 1),
    key('se_new_moon_kick', 'SJ_NEWMOONKICK', 0),
    key('se_full_moon_kick', 'SJ_FULLMOONKICK', 0),
    key('se_solar_explosion', 'SJ_SOLARBURST', 0),
    # --- soul linker / soul reaper ----------------------------------------
    key('sl_estun', 'SL_STUN', 9),
    key('sl_esma', 'SL_SMA', 9),
    key('sl_eske', 'SL_SKE', 9),
    key('sre_espa', 'SP_SPA', 9),
    key('sre_esha', 'SP_SHA', 9),
    key('sre_eswhoo', 'SP_SWHOO', 9),
    key('sre_soul_curse', 'SP_SOULCURSE', 9),
    key('sre_curse_explosion', 'SP_CURSEEXPLOSION', 9),
    key('sr_soulcollect', 'SP_SOULCOLLECT', 0),
    # --- ninja / kagerou / oboro ------------------------------------------
    key('ninja_shuriken', 'NJ_SYURIKEN', 9),
    key('ninja_kunai', 'NJ_KUNAI', 9),
    key('ninja_fire', 'NJ_KOUENKA', 9),
    key('ninja_ice', 'NJ_HYOUSENSOU', 9),
    key('ninja_lightning', 'NJ_RAIGEKISAI', 9),
    key('nj_huuma', 'NJ_HUUMA', 9),
    key('nj_ice_spear', 'NJ_HYOUSENSOU', 9),
    key('nj_wind_blade', 'NJ_KAMAITACHI', 9,
        'Kamaitachi is thrown, but rAthena leaves its Range empty; Tactics plays it at 9 cells with the rest of the ninja throw ladder.'),
    key('ko_shadow_snare', 'KO_IZAYOI', 7,
        'rAthena files 16th Night without a Range field; Tactics plays the snare at 7 cells so it can be placed ahead of a pulled pack.'),
    key('ko_kunai_explosion', 'KO_BAKURETSU', 11),
    key('ko_kunai_splash', 'KO_HAPPOKUNAI', 0),
    key('kagerou_shuriken', 'KO_HAPPOKUNAI', 0),
    key('oboro_dance', 'OB_OBOROGENSOU', 7),
    # --- gunslinger / rebellion -------------------------------------------
    key('gunslinger_pistol', 'GS_SINGLEACTION', -9,
        'Single Action is a passive stance in rAthena, so it declares no cast range; Tactics resolves the shot from the equipped gun, which is the negative-cell convention.'),
    key('gunslinger_rapid', 'GS_RAPIDSHOWER', -9),
    key('gunslinger_desperado', 'GS_DESPERADO', 5),
    key('gun_tracking', 'GS_TRACKING', -9),
    key('gun_fullbuster', 'GS_FULLBUSTER', -9),
    key('gun_piercing_shot', 'GS_PIERCINGSHOT', -9),
    key('gun_dust', 'GS_DUST', 2),
    key('rl_fire_dance', 'RL_FIREDANCE', 0),
    key('rl_round_trip', 'RL_R_TRIP', 0),
    key('rl_crimson_marker', 'RL_C_MARKER', -11),
    key('rl_dragon_tail', 'RL_D_TAIL', 11),
    key('rl_mass_spiral', 'RL_MASS_SPIRAL', -15),
    key('rl_anti_material_blast', 'RL_AM_BLAST', -15),
    # --- Renewal tables (renewal-advanced-physical / -magic / star-soul) ----
    # These already carried a hand-tuned `renewal.reach`; they are compiled here
    # too so a Renewal skill cannot be authored without a real RO distance, and so
    # docs/SKILL-RANGES.md can list every class in one table.
    key('wl_soul_expansion', 'WL_SOULEXPANSION', 11),
    key('wl_crimson_rock', 'WL_CRIMSONROCK', 11),
    key('wl_frost_misty', 'WL_FROSTMISTY', 11),
    key('wl_jack_frost', 'WL_JACKFROST', 11),
    key('wl_hell_inferno', 'WL_HELLINFERNO', 11),
    key('wl_earth_strain', 'WL_EARTHSTRAIN', 6),
    key('wl_tetra_vortex', 'WL_TETRAVORTEX', 11),
    key('so_earth_grave', 'SO_EARTHGRAVE', 9),
    key('so_varetyr_spear', 'SO_VARETYR_SPEAR', 9),
    key('so_cloud_kill', 'SO_CLOUD_KILL', 9),
    key('so_poison_buster', 'SO_POISON_BUSTER', 9),
    key('so_warmer', 'SO_WARMER', 9),
    key('so_vacuum', 'SO_VACUUM_EXTREME', 9),
    key('rg_banishing_point', 'LG_BANISHINGPOINT', 7),
    key('rg_cannon_spear', 'LG_CANNONSPEAR', 7),
    key('rg_shield_press', 'LG_SHIELDPRESS', 1),
    key('rg_pinpoint_attack', 'LG_PINPOINTATTACK', 5),
    key('rg_overbrand', 'LG_OVERBRAND', 2),
    key('gc_dark_claw', 'GC_DARKCROW', 1),
    key('sc_fatal_menace', 'SC_FATALMENACE', 2),
    key('sr_tiger_cannon', 'SR_TIGERCANNON', 1),
    key('sr_rampage_blaster', 'SR_RAMPAGEBLASTER', 1),
    key('sr_dragon_combo', 'SR_DRAGONCOMBO', 2),
    key('sr_fallen_empire', 'SR_FALLENEMPIRE', 2),
    key('sr_earth_shaker', 'SR_EARTHSHAKER', 1),
    key('dragon_breath', 'RK_DRAGONBREATH', 9),
    key('gloria_domini', 'PA_GOSPEL', 0,
        'Gloria Domini is the Paladin gospel burst; rAthena files Battle Chant without a cast range, and the client resolves the burst around the caster.'),
    key('magnus_exorcismus', 'PR_MAGNUS', 9),
    key('storm_gust', 'WZ_STORMGUST', 9),
    key('lord_of_vermilion', 'WZ_VERMILION', 9),
    key('meteor_storm', 'WZ_METEOR', 9),
    key('hw_stave_crasher', 'HW_MAGICCRASHER', 9),
    key('ranger_detonator', 'RA_DETONATOR', 9),
    key('sc_chaos_panic', 'SC_CHAOSPANIC', 7),
    key('gypsy_card', 'DC_SERVICEFORYOU', 0,
        'Gypsy\'s Kiss is a partner song performed in place; RO declares no cast range.'),
    key('gen_blood_sucker', 'GN_BLOOD_SUCKER', 11),
    key('gen_illusion_doping', 'GN_ILLUSIONDOPING', 7),
    key('gen_demonic_fire', 'GN_DEMONIC_FIRE', 9),
    key('ko_swirling_petal', 'KO_HUUMARANKA', 11),
    # --- super novice -----------------------------------------------------
    key('sn_bash', 'SM_BASH', -1),
    key('sn_cold_bolt', 'MG_COLDBOLT', 9),
    key('sn_bolt', 'MG_FIREBOLT', 9),
    key('sn_magnum', 'SM_MAGNUM', 0),
]


def played_reaches() -> dict:
    """The reach the catalog played each skill at before this registry existed.

    Read from the live module graph rather than by grepping TSV: `renewal.reach`
    wins in the runtime, then `reach`, then anything already applied to `range`.
    Only used to flag rows for review, never to author one.
    """
    script = (
        "import('" + str(ROOT / 'src' / 'data.js') + "').then(m => {"
        "const out = {};"
        "for (const [id, d] of Object.entries(m.SKILLS)) {"
        "  const v = d.renewal?.reach ?? d.reach ?? d.range;"
        "  if (v) out[id] = v;"
        "}"
        "process.stdout.write(JSON.stringify(out));"
        "});"
    )
    try:
        result = subprocess.run(['node', '--input-type=module', '-e', script],
                                capture_output=True, text=True, timeout=120)
    except (OSError, subprocess.SubprocessError):
        return {}
    if result.returncode != 0 or not result.stdout.strip():
        return {}
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError:
        return {}


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers={
        'User-Agent': 'Ragna-Tactics-skill-range-import',
        'Accept': 'application/vnd.github.raw'})
    with urllib.request.urlopen(request, timeout=180) as response:
        return response.read()


def ensure_source() -> None:
    if SOURCE.exists():
        if hashlib.sha256(SOURCE.read_bytes()).hexdigest() != SOURCE_SHA256:
            raise SystemExit('pinned rAthena skill database does not match its hash')
        return
    url = f'https://api.github.com/repos/{SOURCE_REPO}/contents/{SOURCE_PATH}?ref={SOURCE_COMMIT}'
    data = fetch(url)
    if hashlib.sha256(data).hexdigest() != SOURCE_SHA256:
        raise SystemExit('downloaded rAthena skill database does not match its hash')
    SOURCE.parent.mkdir(parents=True, exist_ok=True)
    SOURCE.write_bytes(data)


def parse_skill_db(text: str) -> dict:
    """Just enough of the skill_db.yml shape to read range and target type."""
    out = {}
    for block in re.split(r'\n  - Id: ', text)[1:]:
        lines = block.split('\n')
        head = re.match(r'^(\d+)', lines[0].strip())
        if not head:
            continue
        fields, levels, in_range = {}, [], False
        for line in lines[1:]:
            top = re.match(r'^    (\w+):\s*(.*)$', line)
            if top:
                in_range = top.group(1) == 'Range'
                if top.group(1) not in fields:
                    fields[top.group(1)] = top.group(2).strip()
                continue
            if in_range:
                level = re.match(r'^      - Level: (\d+)', line)
                if level:
                    levels.append([int(level.group(1)), None])
                size = re.match(r'^        Size: (\d+)', line)
                if size and levels:
                    levels[-1][1] = int(size.group(1))
        if 'MaxLevel' not in fields or not fields.get('Name'):
            continue
        name = fields['Name']
        raw = fields.get('Range', '')
        out[name] = {
            'id': int(head.group(1)),
            'description': fields.get('Description', ''),
            'type': fields.get('Type', ''),
            'target': fields.get('TargetType', ''),
            'range': raw,
            'levels': levels,
        }
    return out


def reach_at(row: dict, rank: int) -> float | None:
    """Authored reach for one training step, when RO scales the range by rank."""
    for level, size in row['levels']:
        if level == rank and size is not None:
            return rt_for(size)
    return None


def signed_cells(row: dict) -> int:
    """The skill's cast range in cells, signed the way RO writes it.

    Some rows carry a flat `Range:`; others leave it empty and scale it per rank
    (`Range: - Level: n / Size: m`). A per-rank row reports its maximum rank here
    so a skill is never authored at a shorter reach than its last training step.
    """
    raw = row['range'].strip()
    if raw:
        return int(raw)
    sizes = [size for _, size in row['levels'] if size is not None]
    # A rank-scaled row reports its final rank: that is the reach a fully trained
    # skill has, and it is what the catalog shows. The per-rank ladder is kept in
    # `perLevel` so a lower rank can be read back without re-parsing rAthena.
    return max(sizes) if sizes else 0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--check', action='store_true', help='fail if the registry is stale')
    args = parser.parse_args()

    ensure_source()
    rows = parse_skill_db(SOURCE.read_text(encoding='utf-8'))
    authored_reach = played_reaches()

    skills, problems = [], []
    seen = set()
    for skill_id, ro_name, cells, note in sorted(SKILL_SOURCES):
        if skill_id in seen:
            problems.append(f'{skill_id}: listed twice')
        seen.add(skill_id)
        row = rows.get(ro_name)
        if row is None:
            problems.append(f'{skill_id}: {ro_name} is not a skill in the pinned rAthena data')
            continue
        declared = signed_cells(row)
        if note:
            pass  # authored reach decision, documented in the registry and docs
        elif cells == 0 and declared != 0:
            problems.append(f'{skill_id}: {ro_name} declares {declared} cells, not 0')
        elif cells > 0 and declared != cells and not note:
            problems.append(f'{skill_id}: {ro_name} declares {declared} cells, not {cells}')
        elif cells < 0 and declared != cells:
            problems.append(f'{skill_id}: {ro_name} declares {declared} cells, not {cells}')
        reach = rt_for(cells)
        # Explicit mapping overrides must not accidentally import an incompatible
        # source ladder (for example, the source row is a different move).
        per_level = {level: rt_for(size) for level, size in row['levels'] if size is not None} if declared == cells else {}
        # `review` marks the rows a human should look at: the compiled RO reach is
        # shorter than the reach the authored table already played at, which means
        # either the RO row is genuinely shorter or the mapping picked the wrong
        # RO skill. docs/SKILL-RANGES.md lists them with the old and new numbers.
        authored = authored_reach.get(skill_id)
        skills.append({
            'id': skill_id,
            'ro': ro_name,
            'roId': row['id'],
            'target': row['target'],
            'cells': min(abs(cells), MAX_CELLS) * (-1 if cells < 0 else 1),
            'reach': reach,
            **({'perLevel': per_level} if per_level else {}),
            **({'note': note} if note else {}),
            **({'review': {'was': authored, 'why': 'compiled RO reach is shorter than the played reach'}}
               if authored is not None and reach < authored - 1e-9 and skill_id not in DASH_SKILLS else {}),
        })

    if problems:
        raise SystemExit('\n'.join(problems))

    payload = {
        'source': {
            'repo': SOURCE_REPO,
            'path': SOURCE_PATH,
            'commit': SOURCE_COMMIT,
            'sha256': SOURCE_SHA256,
        },
        'units': {
            'cell': CELL_UNIT,
            'meleeEnvelope': MELEE_ENVELOPE,
            'maxCells': MAX_CELLS,
            'rule': 'reach = meleeEnvelope + (|cells| - 1) * cell, and meleeEnvelope when cells == 0; a negative (weapon-plus-N) row spends one cell on the weapon itself. The runtime raises any skill to the caster\'s own basic attack + 0.5.',
        },
        'skills': skills,
    }
    text = json.dumps(payload, indent=1, ensure_ascii=False) + '\n'
    if args.check:
        if not OUT.exists():
            raise SystemExit('src/skill-ranges.json is missing; run scripts/build_skill_ranges.py')
        if OUT.read_text(encoding='utf-8') != text:
            raise SystemExit('src/skill-ranges.json is stale; run scripts/build_skill_ranges.py')
        print(f'skill ranges up to date ({len(skills)} skills)')
        return
    OUT.write_text(text, encoding='utf-8')
    print(f'wrote {len(skills)} skill ranges to {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
