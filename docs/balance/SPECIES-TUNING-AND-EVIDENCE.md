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

## Solo and party results after the change

30-minute active session, default tactics, one potion stack. `survived` means no
characters were down at the end.

| Lv | Field | Solo | Solo kill rate | Party of 2 |
|----|-------|------|----------------|-----------|
| 10 | forest | survived (80% HP) | 561 kills | 1316 kills, 0 down |
| 25 | payon | survived (60% HP) | 497 | 1230, 0 down |
| 40 | pyramid-dungeon | survived (82% HP) | 418 | 1418, 0 down |
| 60 | sphinx | survived (48% HP) | 496 | 1232, 0 down |
| 75 | clock-tower | down at 1000 s | 279 | 1268, 0 down |
| 90 | glast-heim | down at 510 s | 130 | 1184, 0 down |
| 100 | juno-field | down at 1030 s | 223 | 1198, 0 down |
| 120 | abyss-lake | down at 710 s | 171 | 1184, 0 down |
| 140 | biolabs-2f | down at 1420 s | 348 | 1146, 0 down |

Read that honestly: solo holds to Lv 60 and then falls over between 8 and 24
minutes. No party member dies anywhere, at any level, for 30 minutes. The late
band is still party-shaped. Whether that is acceptable is a design decision, not
a bug fix: the sustained solo player at Lv 75+ will be revived-in-place or move
to an easier field. Do not read the table as "solo is viable to 150".

## Offline settlement

4-hour capped settlement, same characters:

| Lv | Field | Solo offline | Result |
|----|-------|--------------|--------|
| 10 | forest | 92,875 XP | survived |
| 25 | payon | 210,205 XP | survived |
| 40 | pyramid-dungeon | 2,024,298 XP | 3,426 kills, survived |
| 60 | sphinx | 2,853,657 XP | 3,935 kills, survived |
| 75+ | all late fields | — | character ends the session **down** with 223–348 kills |

Two findings worth more than the numbers:

- **Offline is far richer than active** below Lv 60 (a 4 h offline night at Lv 40
  produces more XP than 30 minutes of active play by several times over), because
  offline settlement has no potion limit and no corpse state. That is a design
  decision to revisit, not something this pass changed.
- **Late-game solo offline simply stops.** The character is downed early, no
  manual revival happens offline, and the remaining hours contribute nothing
  (223 kills at Lv 100 in 4 hours, versus 4,361 for a party). This is honest
  behaviour rather than a new bug: offline settlement was never allowed to
  revive. It does mean a solo player at Lv 75+ who closes the tab overnight makes
  almost no progress.

## Progression versus the 168-hour goal

Integrating the measured spot rates over the shipped base EXP curve
(`baseNeed`, 214.4M total for 1→150):

- solo, active: **~89 hours** 1→150;
- party of 2, active: **~107 hours**.

Both are below the owner's ~168 credited-hour goal before any offline time is
counted, and far below once a few offline nights are included. The curve is not
the binding constraint; the measured kill rate is higher than the analytical
8-kill/min assumption the goal was built on. The per-band split is dominated by
Lv 120–149 (about 27 + 21 hours even solo). Treat both as a floor, since the
integration uses spot rates measured at one seed and assumes a player always
farms a spot matching their level.

## Not measured / not claimed

- No human playtest, no browser run (`npm run test:build` needs Chromium, which is
  not installed here), no multi-seed distribution, no +4/+20 gear arm, no
  support/healer variant beyond the one party composition used above, and no boss
  or MVP difficulty claim. MVPs are still gated off.
- The four approved strong-trial boss HP/ATK values are untouched.
- Tuning the starter species (`FIELD_MONSTER_TUNING`, 20 hand-authored species)
  was left alone on purpose; they are the only species outside the curve and a
  test lists them explicitly.
