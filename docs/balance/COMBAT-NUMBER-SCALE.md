# Larger real combat numbers

This draft stacks on the ten Field MVP fights in #83. It does not turn them on
in normal play. It increases actual outgoing damage and enemy durability,
rather than changing the font or multiplying numbers only in the renderer.
No drop rates, EXP tables, cooldowns, spawn rates, or account data are retuned.

- Player damage and damage-over-time are **2×** in the simulator. It still
  checks actual range, affinity, hit rolls, crits, status and the existing
  regular-field modifier. The floating number is the amount subtracted.
- Ordinary, elite, miniboss, field MVP and expedition boss HP are **2×**
  their prior effective HP. Authored species values remain the baseline; old
  saves migrate their living HP fractions once. Full, injured, and dead
  compact rows are tested, as are respawn state and existing inventory.
- Enemy pressure is calibrated separately. Ordinary attacks start around
  **+12%** and rise to about **+35%** at the top late bands, before integer
  rounding. Elites get **+20%**, minibosses **+22%**, Field MVPs **+16%**,
  and dedicated MVPs **+12%**. The scaling retains existing hit odds and
  relative defense; it does not also make every attack more accurate.
- Character ATK/MATK and boss HP displays use the larger combat values.
  Gear comparisons use the same display scale. The underlying stats still
  drive existing setup and gear formulas before converting the resolved hit.

## Matched runs on the #83 source

- A seeded Bash on the same Poring changed from **185 to 370** actual
  damage (with the same floating number); Poring HP **38 to 76**.
- Ten maps, two seeds, solo and two-character parties: **3,714 kills in
  each build**, the same count in all **40** matched five-minute runs,
  no knockouts. That's a useful tempo check, not a 168-hour playthrough.
- Ten Field MVPs, same Knight/Priest-line duo and seed with and without
  reacting: **20/20 clears** in each build, with all clear times within
  five seconds of the prior build. Dark Lord's minimum party HP on the
  unreaction arm fell from **29% to 13%**; the reacting arm ended with a
  **55%** minimum. These are single-seed probes, not final difficulty for
  all builds.
- All four dedicated expeditions cleared with the same synthetic three-person
  parties, no knockouts. End-to-end times matched in the sampled seed
  (216/276/217/324 seconds). Check other gear and class mixes as needed.

Reproduce with `node tools/balance-research/regular-mob-pressure.mjs`,
`node tools/balance-research/field-mvp-roster-pilot.mjs` and
`node tools/balance-research/v4-bosses.mjs`. For the matches above use
`SECONDS_TOTAL=300 SEEDS=41,5095` for regular fields;
`SEEDS=11 TIME_LIMIT=420` for Field MVPs; and
`SEEDS=11 SIZES=3 FIGHT_LIMIT=500` for dedicated expeditions.

## Isolated playtests

On the branch preview, use `?combat-sample=farm` for Orc Village or
`?combat-sample=boss` for Golden Thief Bug. The samples boot the real game
with a prebuilt pair and a separate local checkpoint. Click Golden Thief
Bug to engage. These URLs do not use a live account or cloud save. The
canonical Pages host alone points to the production account Worker;
previews use same-origin `/api`, preventing draft save revisions from
being written to the live database. The playtest query is ignored on the
production host.

Once the combat tempo is accepted, the next work is to review loot per hour
and drop rates, then recalibrate EXP for 168 credited hours.

Focused Node checks and both browser playtest cases passed. The broad suite
also exercises unrelated maps; the Juno Gorge route-to-hunt-pocket assertion
fails the same way on the unmodified #83 base and was not touched here.
