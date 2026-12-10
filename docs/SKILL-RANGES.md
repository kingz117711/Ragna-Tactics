# Skill ranges

Every attack skill in Ragna Tactics now resolves its reach from the real
Ragnarok Online skill database. This document records the method, the conversion
and the two places where the game deliberately departs from RO.

## The bug this fixes

The catalog was authored without a spatial field on most skills. `skillReach` in
`src/sim.js` fell back to the character's basic-attack range whenever a skill
declared neither `reach` nor `range`, so **every unauthored skill resolved as
melee**. That is why Assassin Cross *Soul Destroyer* — a ranged physical
shockwave in every RO build — behaved like a katar swing, and why Fire Bolt,
Arrow Vulcan, Acid Demonstration, Hunters' traps and roughly sixty other ranged
skills all played as melee.

Only eighteen of the 241 attack skills carried an explicit range, and the
`separation` numbers in `src/skill-review-combat.js` (e.g. `soul_destroyer:
1.65`) are presentation spacing for the review scene, not mechanics.

Since then the registry has grown to cover **all 241** attack skills — every
`strike`, `area`, `ground` and `taunt` row in the catalog has a compiled RO cell
count, including the Renewal tables in `src/renewal-advanced-*.js` that used to
carry a hand-typed `renewal.reach`.

## Method

1. **Source.** `scripts/build_skill_ranges.py` reads rAthena's
   `db/re/skill_db.yml` at commit
   `6b917c1808cc93c65f27f47079b2c58a11df7c6c`, the same pin the equipment ladder
   uses. The commit and the file's SHA-256
   (`e7d6748f…bc0fdb`) are recorded in `src/skill-ranges.json` under `source`, and the script refuses to emit if the
   downloaded file does not match that hash. Its `Range` field
   is the rAthena base input, not the final in-game distance.
2. **Mapping.** `SKILL_SOURCES` in the script maps each Tactics skill id to the
   RO row it actually is. This is explicit, not name-matched: Tactics has two
   Meteor Assaults (Assassin and Assassin Cross), calls Sniper's *Focused
   Arrow Strike* "Sharp Shooting", calls the Archer's *Charge Arrow* "Arrow
   Repel", and calls the Rogue's *Double Strafe* "Rogue Double Strafe". A
   name-matching heuristic silently attached the wrong rows during development
   and is not used.
3. **Output.** `src/skill-ranges.json`: one row per skill with the signed RO
   cell count (`cells`), the resolved simulator reach (`reach`), the RO row it
   came from (`ro`, `roId`), and a per-rank ladder (`perLevel`) where the matched source scales by rank.
4. **Wiring.** `src/skills-catalog.js` layers the registry onto the authored
   catalog at import time. `npm run check` and
   `python3 scripts/build_skill_ranges.py --check` both fail if the registry is
   stale.

## RO's signed range field

| `Range` | Meaning | Examples |
|---|---|---|
| `9`, `11`, `13` | fixed cast range in cells | Fire Bolt, Sharp Shooting, Vulcan Arm |
| `-9`, `-15` | signed base range; rAthena can fall back to weapon range by configuration | Double Strafe, Tracking, Mass Spiral |
| `0` / blank | cast on the caster: a sweep around you | Magnum Break, Frost Nova, Meteor Assault, Rolling Cutter |
| `1`, `2`, `3` | a short lunge or shield reach | Smite, Investigate, Ankle Snare |

Tactics keeps the sign and applies its own conversion, not weapon range plus N.
Zero-range offensive sweeps retain their own area radius.

## Cell → unit conversion

RO's caster classes swing at the adjacent tile and sit *inside* a Mage's 9-cell
bolt; Tactics gives casters a 4–6 unit basic attack and a Sniper a 9-unit bow.
The conversion is therefore:

```
reach = 2.6 + (|cells| − 1) × 0.43        (0 cells → 2.6)
```

- `2.6` units is Tactics' melee envelope: RO's "adjacent tile" plus one step.
- `0.43` units per cell matches the tile scale the maps are drawn at.
- A negative row spends one cell on the weapon itself, so `-9` resolves one step
  inside a `9`.
- `|cells|` is clamped to 14, the client's own ceiling (`-14` for rifles).

That gives the ladder actually in the game, over all 241 attack skills:

| Cells | Reach | Rows | Players who notice it |
|---|---|---|---|
| 14 | 8.2 | 1 | Gravity Field (RO's 18, clamped) |
| 13 | 7.8 | 2 | Cross Ripper Slasher, Vulcan Arm |
| 11 | 6.9 | 24 | Soul Expansion, Crimson Rock, Cart Cannon, Blood Sucker |
| 9 | 6.0 | 79 | Fire Bolt, Arrow Storm, Soul Curse, Acid Demonstration, Storm Gust |
| 7 | 5.2 | 16 | Grimtooth, Cross Impact, Cannon Spear, Banishing Point |
| 6 | 4.8 | 1 | Earth Strain |
| 5 | 4.3 | 6 | Blitz Beat, Desperado, Pinpoint Attack |
| 4 | 3.9 | 4 | **Soul Destroyer**, Head Crush, Joint Beat, Spiral Pierce |
| 3 | 3.5 | 8 | traps, Cluster Bomb, Manhole |
| 2 | 3.0 | 7 | Fatal Menace, Overbrand, Investigate |
| 1 | 2.6 | 19 | Shield Press, Venom Splasher, Cart Revolution |
| 0 | 2.6 | 38 | Magnum Break, Frost Nova, Rolling Cutter (radius does the work) |
| −1 … −2 | 2.2–2.6 | 22 | Bash, Mammonite, Asura, Bowling Bash, Tiger Cannon |
| −4 | 2.2 | 1 | Spear Stab |
| −9 | 5.6 | 11 | Double Strafe, Arrow Repel, Charge Arrow, Rogue Double Strafe |
| −11 | 6.5 | 1 | Crimson Marker |
| −14 | 8.2 | 2 | Anti-Material Blast, Mass Spiral |

### One rule applied per character, not per row

Ordinary compiled ranged skills keep a floor of **their own caster's** basic attack + 0.5
(`skillReach` in `src/sim.js`). Rank-based skills use the learned rank and keep deliberate authored exceptions. A Warlock shoots a staff bolt 6 units, so a
4-cell skill would otherwise be a downgrade for the class that owns it. RO has
the same shape of rule: a Ranger's arrows outrange an Archer's bow, and a bolt
spell outranges both. Self-centred sweeps (0 cells) are exempt — Magnum Break
really is a step-and-swing — and so are the three dash skills below.

## Deliberate departures from RO

Notable adaptations and review rules:

1. **Gravity Field** — RO files 18 cells; the client clamps any server-side cast
   range to 14, so Tactics plays the clamped 14.
2. **Dimension Door, Warg Dash, Detonator** — these are movements, not casts.
   They keep their tuned dash reach (`3.2 + rank × 0.35`, `3.2 + rank × 0.45`,
   `4.5 + rank × 0.4`) instead of a cast range.
3. **76 rows play longer than RO files them.** RO's `Range` is the *cast*
   distance, and several Renewal skills in this game are authored with a longer
   played reach (Storm Gust 8 vs 6.0, Arrow Vulcan 6.2 vs 6.0, Dragon Breath 7.5
   vs 6.0, Bloody Lust 6.5 vs 5.2). Rather than silently shortening the skill a
   player already knows, the registry stores the old number as `review.was` and
   the runtime keeps the longer of the two. `docs/SKILL-RANGES.md` plus the
   `review` list in `src/skill-ranges.json` is the queue for a designer to accept
   or reject each one; nothing is shortened without that decision.
4. **Ragnarok Origin** — ROO uses metres and openly rescales ranges (it widened
   Overbrand to 10 m and keeps Soul Destroyer ranged while trimming it to 4
   cells). ROO is used here as a decision check, not a number source: where RO
   and ROO disagree about *whether* a skill is ranged (Soul Destroyer, Arrow
   Vulcan, Meteor Assault), Tactics follows RO's cell table, which is the finer
   resolution of the two.

### Skills RO leaves blank

rAthena gives about twenty of these rows no `Range` field at all (Bard songs,
Single Action, Knuckle Arrow, Triangle Shot, Sacrifice, Moonlight Fantasy…).
Each one carries a note in `SKILL_SOURCES` explaining the authored reach:
songs stay at the melee envelope, thrown/archer skills take the signed ranged
convention, and party support keeps the 9-cell ally reach it already had.

## What changed for players

- Soul Destroyer, Fire Bolt, Holy Light, Acid Demonstration, Arrow Vulcan and
  ~60 others now fire from beyond the character's own swing.
- Self-centred RO sweeps (Magnum Break, Frost Nova, Meteor Assault, Rolling
  Cutter) always centre on the caster, so they no longer leak damage through the
  caster's wall line via a chosen victim.
- Seven rank-scaled skills (Grimtooth, Cart Cannon, Axe Boomerang, Cross Ripper
  Slasher, Dark Illusion, Kunai Explosion, Sonic Wave) reach further at higher
  ranks, exactly as RO's own per-level `Range` table does.
- `damage()` re-checks reach against the skill's own compiled reach instead of
  whatever value the caller passed, so a ranged skill can no longer land past
  its declared range because a caller reused `st.range`.

## Reproducing

```sh
python3 scripts/build_skill_ranges.py            # rewrite src/skill-ranges.json
python3 scripts/build_skill_ranges.py --check    # fail if stale (CI gate)
node --test tests/skill-ranges.test.js           # the contract for this system
```

`db/skill_db.yml` is gitignored, like the item database the equipment ladder
pins; the script downloads it from the pinned commit on first use and verifies
the hash every time.

## Appendix: the review queue

Every row where RO's cast range is shorter than the reach the skill played at
before this change. The runtime keeps the played reach, so nothing below got
weaker; the question for each row is whether RO's tighter number is the one this
game wants.

| Skill | RO row | Cells | Compiled | Played |
|---|---|---|---|---|
| `ko_swirling_petal` | KO_HUUMARANKA | 11 | 6.9 | 8.5 |
| `lord_of_vermilion` | WZ_VERMILION | 9 | 6 | 8 |
| `magnus_exorcismus` | PR_MAGNUS | 9 | 6 | 8 |
| `meteor_storm` | WZ_METEOR | 9 | 6 | 8 |
| `nj_huuma` | NJ_HUUMA | 9 | 6 | 8 |
| `rg_cannon_spear` | LG_CANNONSPEAR | 7 | 5.2 | 8 |
| `rk_sonic_wave` | RK_SONICWAVE | 11 | 6.9 | 8 |
| `rl_crimson_marker` | RL_C_MARKER | -11 | 6.5 | 8 |
| `rl_dragon_tail` | RL_D_TAIL | 11 | 6.9 | 8 |
| `so_cloud_kill` | SO_CLOUD_KILL | 9 | 6 | 8 |
| `so_earth_grave` | SO_EARTHGRAVE | 9 | 6 | 8 |
| `so_poison_buster` | SO_POISON_BUSTER | 9 | 6 | 8 |
| `so_varetyr_spear` | SO_VARETYR_SPEAR | 9 | 6 | 8 |
| `storm_gust` | WZ_STORMGUST | 9 | 6 | 8 |
| `wl_crimson_rock` | WL_CRIMSONROCK | 11 | 6.9 | 8 |
| `wl_earth_strain` | WL_EARTHSTRAIN | 6 | 4.8 | 8 |
| `wl_hell_inferno` | WL_HELLINFERNO | 11 | 6.9 | 8 |
| `wl_soul_expansion` | WL_SOULEXPANSION | 11 | 6.9 | 8 |
| `wl_tetra_vortex` | WL_TETRAVORTEX | 11 | 6.9 | 8 |
| `dragon_breath` | RK_DRAGONBREATH | 9 | 6 | 7.5 |
| `ko_kunai_explosion` | KO_BAKURETSU | 11 | 6.9 | 7.5 |
| `rogue_double_strafe` | AC_DOUBLE | -9 | 5.6 | 7.5 |
| `sniper_mark` | SN_SHARPSHOOTING | 11 | 6.9 | 7.5 |
| `hw_stave_crasher` | HW_MAGICCRASHER | 9 | 6 | 7 |
| `ninja_fire` | NJ_KOUENKA | 9 | 6 | 7 |
| `ninja_kunai` | NJ_KUNAI | 9 | 6 | 7 |
| `ninja_lightning` | NJ_RAIGEKISAI | 9 | 6 | 7 |
| `ninja_shuriken` | NJ_SYURIKEN | 9 | 6 | 7 |
| `nj_ice_spear` | NJ_HYOUSENSOU | 9 | 6 | 7 |
| `nj_wind_blade` | NJ_KAMAITACHI | 9 | 6 | 7 |
| `rg_banishing_point` | LG_BANISHINGPOINT | 7 | 5.2 | 7 |
| `sc_chaos_panic` | SC_CHAOSPANIC | 7 | 5.2 | 7 |
| `sl_esma` | SL_SMA | 9 | 6 | 7 |
| `sl_estun` | SL_STUN | 9 | 6 | 7 |
| `sn_bolt` | MG_FIREBOLT | 9 | 6 | 7 |
| `sn_cold_bolt` | MG_COLDBOLT | 9 | 6 | 7 |
| `so_vacuum` | SO_VACUUM_EXTREME | 9 | 6 | 7 |
| `so_warmer` | SO_WARMER | 9 | 6 | 7 |
| `sr_knuckle_arrow` | SR_KNUCKLEARROW | -2 | 2.6 | 7 |
| `sre_curse_explosion` | SP_CURSEEXPLOSION | 9 | 6 | 7 |
| `sre_espa` | SP_SPA | 9 | 6 | 7 |
| `sre_eswhoo` | SP_SWHOO | 9 | 6 | 7 |
| `sre_soul_curse` | SP_SOULCURSE | 9 | 6 | 7 |
| `th_throw_stone` | TF_THROWSTONE | 7 | 5.2 | 7 |
| `deep_sleep_lullaby` | WM_LULLABY_DEEPSLEEP | 9 | 6 | 6.8 |
| `sre_esha` | SP_SHA | 9 | 6 | 6.8 |
| `gen_demonic_fire` | GN_DEMONIC_FIRE | 9 | 6 | 6.5 |
| `sc_deadly_infection` | SC_BLOODYLUST | 7 | 5.2 | 6.5 |
| `gypsy_arrow_vulcan` | CG_ARROWVULCAN | 9 | 6 | 6.2 |
| `cultivate_plant` | CR_CULTIVATION | 1 | 2.6 | 6 |
| `gen_illusion_doping` | GN_ILLUSIONDOPING | 7 | 5.2 | 6 |
| `gloria_domini` | PA_GOSPEL | 0 | 2.6 | 6 |
| `ko_shadow_snare` | KO_IZAYOI | 7 | 5.2 | 6 |
| `rg_pinpoint_attack` | LG_PINPOINTATTACK | 5 | 4.3 | 6 |
| `gx_poison_smoke` | GC_POISONSMOKE | 5 | 4.3 | 5.8 |
| `dagger_ambush` | SC_FEINTBOMB | 0 | 2.6 | 5.2 |
| `ab_oratio` | AB_ORATIO | 0 | 2.6 | 4.4 |
| `ac_venom_splasher` | AS_SPLASHER | 1 | 2.6 | 4 |
| `gun_dust` | GS_DUST | 2 | 3 | 4 |
| `rg_overbrand` | LG_OVERBRAND | 2 | 3 | 4 |
| `se_solar_explosion` | SJ_SOLARBURST | 0 | 2.6 | 4 |
| `sr_rampage_blaster` | SR_RAMPAGEBLASTER | 1 | 2.6 | 4 |
| `rl_round_trip` | RL_R_TRIP | 0 | 2.6 | 3.8 |
| `rk_wind_cutter` | RK_WINDCUTTER | 0 | 2.6 | 3.6 |
| `se_full_moon_kick` | SJ_FULLMOONKICK | 0 | 2.6 | 3.6 |
| `sc_fatal_menace` | SC_FATALMENACE | 2 | 3 | 3.5 |
| `sr_earth_shaker` | SR_EARTHSHAKER | 1 | 2.6 | 3.5 |
| `gx_counter_slash` | GC_COUNTERSLASH | 0 | 2.6 | 3.2 |
| `raging_palm_strike` | CH_PALMSTRIKE | -2 | 2.6 | 3.1 |
| `sr_tiger_cannon` | SR_TIGERCANNON | 1 | 2.6 | 3 |
| `se_blaze_kick` | SJ_PROMINENCEKICK | 1 | 2.6 | 2.9 |
| `chain_crush_combo` | CH_CHAINCRUSH | -2 | 2.6 | 2.8 |
| `glacier_fist` | CH_TIGERFIST | -2 | 2.6 | 2.8 |
| `martyrs_reckoning` | PA_SACRIFICE | 0 | 2.6 | 2.8 |
| `se_flash_kick` | SJ_FLASHKICK | 1 | 2.6 | 2.8 |
| `sn_bash` | SM_BASH | -1 | 2.2 | 2.25 |
