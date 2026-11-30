# Field mob AI

Field monsters keep their combat stats and sprite mappings in the existing
monster/roster catalogs. `src/mob-ai.js` defines the compact, data-driven
behavior profile consumed by `tickMonster` in `src/sim.js`; adding an encounter
behavior does not require changing an asset or the general monster record.

## Current behavior profiles

- **Passive** species (`poring`, `fabre`, `pupa`, `lunatic`, `drops`, `rocker`,
  and `spore`) do not acquire adventurers on proximity. A direct hit still gives
  them a target, so they retaliate normally.
- **Aggressive** field mobs acquire within five map units. Ranged mobs are
  inferred from a native attack range of at least 3.5; their aggro radius is at
  least six units, and they hold at a comfortable fraction of their attack
  range instead of walking into melee.
- **Elites**, **Mini-Bosses**, and map bosses override passive behavior and get
  progressively broader aggro/leash radii. Existing boss telegraphs remain in
  the dedicated boss simulation.
- Species in `MOB_PACKS` can call nearby aggressive members of their own pack
  when a fight starts. Passive pack members stay passive unless directly hit.
- Every mob has a persisted home point. A target that leaves the mob's leash is
  dropped and the mob returns home; older saves without a home point migrate to
  the mob's current position on load.

All decisions are deterministic and add no random draws, preserving seeded
combat behavior outside the new target/movement choices. To tune a species,
change the profile sets or pack membership in `src/mob-ai.js`; keep its combat
numbers, material/drop data, and sprite/catalog entry in their existing source
files. Run `npm test` and `npm run check` after editing AI behavior.

Normal field monsters now spawn in small seeded packs and respawn near their
original anchors. Live empty fields stagger deterministic bounded wandering without
consuming combat RNG; bulk advances skip untouched empty fields. Attack motions
hold units stationary unless the player explicitly orders a character to move.
See [field feel research](RO-FIELD-FEEL.md) for references and tuning boundaries.
