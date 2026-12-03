# Species tuning and end-to-end balance evidence

Date: 2026-12-02. Branch `arena/eef54589-ragna-tactics`. This is measured
evidence for roadmap items 5 and 6, not a claim that balance is finished or that
a human playtest happened.

Everything below comes from `tools/balance-research/species-tuning.mjs` (written
by this pass, reproducible: `node tools/balance-research/species-tuning.mjs` or
`OFFLINE=1 ...` for the offline arm) and from the CSV it produced,
`docs/balance/species-tuning-2026-12-02.csv`. Seeds: a single seed (11) per
scenario. One seed is a smoke test of the direction, not a distribution — treat
every number as ±a few percent.

## What was wrong

Two separate defects, both found by measuring rather than by reading the table.

1. **A roster-species override dropped its own level.** The tuned roster species
   (Merman, Nine Tail, Li Mei Mang Ryang, Kapha, Petit, Crab, ...) had new stats
   written under their old roster level. Merman advertised level 124 but carried
   593 HP and 38 ATK; Nine Tail advertised 128 with 433 HP. Level feeds EXP
   eligibility (`monsterLevel`), bounties and the displayed level, so the scare
   numbers were wrong in three places at once. Fixed by writing the level back
   in `src/overhaul-content.js`.
2. **Monster ATK was a party number applied to a solo game.** With the coherent
   data, a level-appropriate character with the default (safe) tactics was downed
   in 80–160 seconds on *every* field from Lv 40 to Lv 140, while a
   two-character party with a healer finished a 30-minute session untouched.
   Fixing (1) alone does not fix (2): the ATK curve itself was the problem.

## What changed

- `fieldCurve(level, kind)` in `src/overhaul-content.js` is now the single curve
  for ordinary species and minibosses; the near-duplicate block in the
  `EXTRA_SPECIES` loop and the roster override both use it. Identity now comes
  from element, range, attack delay, drops and level placement, not from bespoke
  HP.
- `FIELD_ATK_PRESSURE = 0.62` scales ATK only. Measured sweep (30-minute
  sessions, solo): 0.85x survives 150–260 s, 0.70x survives 270–780 s, 0.62x
  survives 510–1420 s, 0.50x survives everything. 0.62x is the tested band that
  gives a workable solo session without making a party trivial. HP is unchanged:
  fight length should come from durability, not a one-sided damage race.
- Eight fields mixed species from incompatible bands (a level-103 Stalactic Golem
  beside level-36 Sea Otters, a level-12 Wolf on a 54–60 field). Each was replaced
  by a species already in the game at the right band (Crab, Orc Archer/Zenorc,
  Clock, Harpy, Magmaring, Kasa, Aqua Elemental, Seyren, Marionette, Sky
  Deleter). No new species, art or metrics were invented to do it.
- Sky Deleter (the only ordinary Dragon Tooth source, needed by the dragon
  emblem) now actually appears on a 32–39 field. Before this pass the emblem's
  ingredient existed only on species that were not placed anywhere, and the
  insignia-source test had been failing on it.
- `fieldBalanceVersion` 2 migrates a save once: any living non-MVP monster whose
  stored HP exceeds its data maximum is clamped to the maximum. Monster HP did
  not change in this pass, so this only repairs instances left impossible by the
  old level/stats mismatch. Two new data tests pin the two regressions
  (stats-vs-level coherence, and no field mixing incompatible levels).

## Sustain: what actually killed solo play

Monster ATK was not the only culprit, and the second measure showed it. With the
ATK curve alone, a solo character still fell over between 8 and 24 minutes from
Lv 75 up. The cause was that the game had no way to recover HP:

- Potions healed a flat **65 HP** at every level. At Lv 1 that is most of the
  bar; at Lv 100 it is 2% of it.
- There was **no on-field HP regeneration at all**. `stats().regen` was SP only,
  so a character's HP on a field only ever went down, and the only recovery was a
  potion or a party healer.

Both now scale with the character's own pool (`src/sim.js`):

| Constant | Value | Effect |
|---|---|---|
| `POTION_HEAL_FRACTION` | 0.18 | a potion heals 18% of max HP, with the old 65 HP kept as a floor |
| `FIELD_HP_REGEN_PER_SECOND` | 0.0015 | field recovery of 0.15% max HP/s (10 potions' worth per hour is still not free) |
| `FIELD_HP_REGEN_CEILING` | 0.9 | recovery stops at 90% of max HP, so a comfortable fight is not free |

The ceiling matters: it means recovery helps a character that is losing more than
one that is winning, which is the opposite of a flat regen that pins everyone at
full. A measured sweep of the regen rate (0 to 0.8%/s, four level bands, solo and
party) showed anything at or above 0.2%/s makes every band unloseable even with
the potion fix alone, so the chosen 0.15%/s keeps pressure in the fight.

## Solo and party results, 30-minute active sessions

Default tactics and one potion stack, seed 11, after both the sustain change and
the EXP recalibration below.

| Lv | Field | Solo | Solo kills | Party of 2 |
|----|-------|------|-----------|-----------|
| 10 | forest | survived (90% HP) | 566 | 1296 kills, 0 down |
| 25 | payon | survived (46%) | 506 | 1184, 0 down |
| 40 | pyramid-dungeon | survived (59%) | 410 | 1406, 0 down |
| 60 | sphinx | survived (89%) | 496 | 1228, 0 down |
| 75 | clock-tower | survived (47%) | 499 | 1268, 0 down |
| 90 | glast-heim | survived (61%) | 447 | 1120, 0 down |
| 100 | juno-field | survived (84%) | 385 | 1086, 0 down |
| 120 | abyss-lake | survived (71%) | 408 | 1126, 0 down |
| 140 | biolabs-2f | survived (90%) | 441 | 1102, 0 down |

Solo now holds every band for the full session, and the HP numbers do not sit at
100%: Lv 25 ends at 46% and Lv 75 at 47%, so the field is still applying
pressure. No party member dies at any level. This is the "buff sustain, do not
nerf ATK" direction the owner chose, and it is a single seed: the shape is the
finding, not the third digit.

## Offline settlement (proposal, not a change)

4-hour capped settlement, same characters, after the sustain fix:

| Lv | Field | 4h offline XP | Solo down? |
|----|-------|---------------|-----------|
| 10 | forest | 109,122 | no |
| 25 | payon | 270,253 | no |
| 40 | pyramid-dungeon | 2,115,894 | no |
| 60 | sphinx | 2,913,119 | no |
| 75 | clock-tower | 4,426,737 | no |
| 90 | glast-heim | 7,861,656 | no |
| 100 | juno-field | 6,455,768 | no |
| 120 | abyss-lake | 10,983,675 | no |
| 140 | biolabs-2f | 12,334,487 | no |

The sustain fix also removed the "offline simply stops above Lv 75" problem, and
that exposes the other half: offline is now worth **1.02x the active solo rate at
every band** (offline XP/min tracks active XP/min within 10% from Lv 10 to 140).
Two problems the owner asked to have described before they are changed:

1. **Offline is not a supplement, it is the game.** With a 4h cap, reaching Lv 150
   takes about 37 offline nights and roughly zero active hours. The active loop is
   optional, which makes gear, positioning, tactics and parties optional too.
2. **The cap is a duration, not a budget.** 4h offline at Lv 140 pays 12.3M XP,
   which is about one and a half levels at that point (`baseNeed(140)` is 5.5M);
   4h at Lv 10 pays 109K, which is many levels. So the cap rewards being parked
   in the late band for long stretches.

Options, cheapest first:

- **A. Offline efficiency multiplier** (recommended). Pay offline at, say, 35–50%
  of the measured active rate. No new mechanics, no new save state, and it keeps
  the 4h cap and the "no offline combat, no offline bosses" rule intact.
- **B. Daily offline EXP budget** scaled to `baseNeed(current level)`, so a night
  can never pay more than a fixed fraction of a level. Fixes the late-band
  inflation precisely, but adds a second cap the UI has to explain.
- **C. Leave the rate and cut the cap** to ~1h. Blunt: it also cuts the early
  bands, where offline is the only sane way for a new player to progress while
  learning the systems.

None of these are implemented. The numbers to tune against are in the table
above and in `docs/balance/species-tuning-2026-12-02.csv`.

## Progression and the 168-hour goal

The EXP budget was recalibrated to the measured kill rate rather than the
analytical 8-kills-a-minute assumption it was built on
(`PROGRESSION_SCALE`, `MEASURED_GAP_FACTOR = 0.6` in `src/data.js`). The shipped
budget is now 342,960,270 base EXP for 1→150, up from 214,350,166.

Integrated against the measured rates:

| Path | Hours to Lv 150 (active) | Versus ~168h goal |
|---|---|---|
| Solo | ~144 | 14% under |
| Party of 2 | ~171 | 2% over |

A single multiplier cannot put both paths on 168, because measured solo kill rate
is higher than party kill rate. Party is used as the anchor: it is the intended
way to play and the slower path, so solo undershoots the goal rather than the
target being unreachable for a party. This is a judgement call, stated here so it
can be reversed with one constant.

## Not measured / not claimed

- No human playtest, no browser run (`npm run test:build` needs Chromium, which is
  not installed here), no multi-seed distribution, no +4/+20 gear arm, no
  support/healer variant beyond the one party composition used above, and no boss
  or MVP difficulty claim. MVPs are still gated off.
- The sustain numbers were only swept for the regen rate. Potion fraction, potion
  price, `MAX_POTIONS` and the retreat threshold were not swept, and a character
  with no potions at all was not measured separately.
- The four approved strong-trial boss HP/ATK values are untouched.
- Tuning the starter species (`FIELD_MONSTER_TUNING`, 20 hand-authored species)
  was left alone on purpose; they are the only species outside the curve and a
  test lists them explicitly.
