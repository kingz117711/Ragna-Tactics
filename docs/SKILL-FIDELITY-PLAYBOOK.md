# Skill fidelity continuation playbook

Status: **first prioritized pass, not a complete review**. Current-job auto-allocation now reserves for the existing cap preview, and matching selected build IDs and an existing auto-training opt-in continue on promotion; this is not a full-route feasibility guarantee. See `SKILL-ALLOCATION-AUDIT.md` for the complete current roster/build point-budget regression and the important incremental-versus-bulk allocation discrepancy. Requested priority: Guillotine Cross, Ranger, Monk, Priest and Ninja, including their predecessor and successor lines. Do not describe all five as finished. See `SKILL-FIDELITY-AUDIT.md` for the preliminary 421-skill rank inventory and unresolved mappings.

## Decisions to preserve across agents

- Use **modern iRO Renewal** as the primary behavior reference, with the pinned rAthena Renewal database in `SKILL-FIDELITY-AUDIT.md` as a secondary cross-check. Origin, Classic, older Renewal and current iRO are not interchangeable. Note any conflicting versions and the exact chosen source/date in this file before changing a skill. Tactics uses different spatial, stat, hit, enemy and equipment systems: do not copy foreign damage percentages or fixed-cast mechanics blindly.
- User says skill damage is already **ramped up and still being tested**. DPS may increase as timing and skill behavior become more faithful; do not silently undo existing ramp, lower damage or retune monsters to compensate. Record changes and measure damage, resource use and survival before a separately reviewed mob retune. No monster stats or encounter tuning changed in this pass.
- Preserve existing characters and cloud saves: no silent rank truncation, skill-point loss or invalidated prerequisites. In particular, **do not simply raise Arrow Storm from 5 to 10**: older clients and workers accept a maximum of 5. Check `src/skill-rank-save-protocol.js`, `cloudflare/worker.js`, account capability negotiation, rolling deployments, old-client rejection, rollback, local/cloud round-trip and skill-point accounting. An existing protocol capability may not prove a worker knows a newly added rank cap. Do not reduce existing over-cap ranks without a separately tested grandfather/refund/migration strategy.
- Auto Skills follows fixed configured priority: scan from first skill each time; no hidden round robin. Skills-only mode must wait when nothing is usable or SP is insufficient; never insert a basic-attack fallback. Do not invent a hidden 10-spin threshold or consume counters to force a combo. Use explicit user configuration if a different policy is later approved.
- Keep both field and manual paths consistent; test auto, manual, skills-only, insufficient SP, cooldown, target/weapon restrictions, death/movement, save/load and offline worker where relevant. `src/farm-worker-compat/` is generated and ignored; run `node scripts/offline-worker-compat.mjs` or `npm run build`, do not hand-edit it.
- Treat existing job-specific skill names, build guidance and rank goals as potential custom Tactics mechanics. Do not change a name-only database match without verifying actual skill identity, mechanics and prerequisites. Keep a dated entry for every change: prior/new behavior, source, save effect, damage effects, tests and unresolved discrepancies.

## Implemented in this pass

### GX — Rolling Cutter and Cross Ripper Slasher

Sources: [iRO Rolling Cutter](https://irowiki.org/wiki/Rolling_Cutter), [iRO Cross Ripper Slasher](https://irowiki.org/wiki/Cross_Ripper_Slasher), [RateMyServer](https://ratemyserver.net/index.php?page=skill_db&skid=2036), checked 2026-12-11 UTC. Both are rank 5 maximum in this reference. Current iRO has 5 SP / 0.2 s Rolling Cutter after-cast delay; spin count lasts 10 s, maximum 10, increases Ripper damage and is not consumed by Ripper. Movement or most other skills reset it.

- Replaced 9 s / 28 base SP Rolling Cutter with 0.2 s / 5 SP and a katar requirement. Removed its Tactics-only bleeding status. Cross Ripper: 7 s / 26 base SP becomes 0.2 s / 20–36 SP. The usual Tactics offensive SP discount is bypassed for these two; card effects still apply. Shared action delay is 0.2 s for Cutter and 0.5–0.3 s for Ripper. Existing Tactics damage coefficients and the 14% multiplier per count are retained; faster casting can substantially increase DPS.
- Counters now survive Ripper, last 10 s and are invalidated by position change or another successful skill except Dark Illusion. **Known limitations:** only landed Cutter casts generate a counter; the full RO damage formula, rank-dependent area, empty/missed casts, all displacement edge cases and Dark Illusion movement need verification. Counters are transient simulation state, not saved.
- Fixed priority is unchanged. The GX Katar Ripper build now recommends Ripper before Cutter so the build actually uses both; existing players’ manually configured slots are not reordered. With Ripper first it casts as soon as one counter exists; with Cutter first it keeps spinning while Cutter is usable. The game does **not** automatically build ten stacks then switch. Test: `tests/renewal-advanced-magic.test.js`, `tests/auto-battle.test.js`.

### Ranger — Arrow Storm, partial

Source: [iRO Arrow Storm](https://irowiki.org/wiki/Arrow_Storm), checked 2026-12-11 UTC. It is a target-centered attack, max rank 10, 3.2 s cooldown in this reference.

- Set Arrow Storm's catalog cooldown from 10 s to 3.2 s, exempted it from Tactics' additional field-tempo cooldown reduction, and made target-centered aim and line-of-sight explicit. Existing damage coefficients, SP scaling, rank-5 maximum, prerequisites, radius, target count and cast handling are unchanged. Faster casts can substantially increase DPS; no enemy stats were altered. Test: `tests/ranged-area-spells.test.js`.
- **Not complete:** rank 10 is blocked on safe cloud/old-client deployment and migration design. Its current Tactics build training expects five ranks. Source has Aimed Bolt 5 prerequisite, rank-dependent area and cast details; no existing Ranger builds were invalidated to add those gates. Tactics Aimed Bolt uses size-based contacts, whereas the current [iRO Aimed Bolt page](https://irowiki.org/wiki/Aimed_Bolt) describes five contacts irrespective of size. Do not silently alter the existing ramp; investigate and benchmark before changing.

### Priest — Magnus Exorcismus, partial

Source: [iRO Magnus Exorcismus](https://irowiki.org/wiki/Magnus_Exorcismus), checked 2026-12-11 UTC. It is Holy magic and has maximum rank 10.

- Set `magic:true` for Magnus across Priest and inherited builds; previously some non-Archbishop-exorcist builds used physical attack and physical damage. This may materially change DPS for existing players. Existing Tactics coefficient, SP, rank, cooldown, instant-area implementation and target-centered aim were not changed. Test: `tests/ranged-area-spells.test.js` checks INT versus STR in an ordinary Priest build.
- **Not complete:** Renewal describes a ground effect with repeated waves, enemy-category interactions and a gemstone; current Tactics uses one immediate area hit without the catalyst. Kyrie, Lex and the rest of the Priest line need individual review; do not present the instant hit as a complete RO implementation.

### Ninja — Throw Kunai, partial

Source: [iRO Throw Kunai](https://irowiki.org/wiki/Throw_Kunai), checked 2026-12-11 UTC. Current iRO documents 5 levels, 10 SP and a 0.2 s cooldown, and requires ammunition.

- Changed Tactics Throw Kunai from 4 s / 12 base SP to 0.2 s / 10 SP, bypassed the generic offensive SP discount and set its shared action delay to 0.2 s. Card effects still apply. Existing damage coefficients, 10-rank cap, bleed effect and ammunition-free behavior are retained for compatibility. Faster casts can substantially increase DPS. Test: `tests/auto-battle.test.js`.
- **Not complete:** existing rank 6–10 characters and build prerequisites prevent safely lowering the cap without a migration/refund design; Kagerou/Oboro Kunai Explosion and Splash also differ. Bleeding, ammunition, weapon and elemental semantics need explicit review.

### Monk — Trifecta → Chain Combo, partial

Sources: [iRO Trifecta](https://irowiki.org/wiki/Raging_Trifecta_Blow), [Quadruple Blow / Chain Combo](https://irowiki.org/wiki/Raging_Quadruple_Blow), [Raging Thrust](https://irowiki.org/wiki/Raging_Thrust), [Champion combo guide](https://irowiki.org/wiki/Champion), checked 2026-12-11 UTC. Renewal uses a passive Trifecta trigger followed by conditional Quadruple Blow and Raging Thrust; Champion can follow with Glacier/Chain Crush/Asura.

- A landed Tactics Raging Trifecta opens a five-second, single-use Chain Combo window against the same living enemy. Another successful skill cancels the opening. If a character has not learned Trifecta, Chain Combo remains usable on its own to preserve old builds; once learned, follow-up gating applies. Fixed Auto Skills priority remains unchanged: put Chain Combo first and Trifecta after it to take the opening. This is transient battle state and is not retained across save/reload or field transfer. Damage coefficients, cooldowns, skill ranks and mob stats are unchanged; combat sequences and DPS may change. Tests: `tests/renewal-advanced-magic.test.js` and `tests/auto-battle.test.js`.
- **Not a full RO Monk combo:** Trifecta remains a manually slotted active skill rather than an auto-attack passive; the five-second window and same-target restriction are Tactics adaptations, and Raging Thrust is not implemented. Champion's existing Glacier→Chain Crush opening, Zen and spheres differ from the reference. Do not claim passive-proc, sphere or full Asura combo parity. A further redesign must preserve old builds and test skill-only/auto priority, manual commands, passive-proc control, attack cadence, resource costs and offline/save boundaries against recorded damage baselines.

## Test baseline for this pass

Focused node tests covering GX, Ranger, Monk, Priest, Ninja, combat priority, builds, save ranks and shared damage/weapon systems: 255 passed. Command:

```sh
node --test tests/renewal-advanced-magic.test.js tests/gx-sura-build-guide.test.js tests/progression-weapons.test.js tests/auto-battle.test.js tests/auto-sp-ready-attack.test.js tests/manual-skill.test.js tests/skill-ranges.test.js tests/combat-tuning-bundle.test.js tests/ranged-area-spells.test.js tests/ranger-renewal.test.js tests/expanded-combat.test.js tests/regular-rotation-sp.test.js tests/skill-rank-save-protocol.test.js tests/class-stage-routes.test.js
```

`npm run build` and `npm run test:build` passed using `PLAYWRIGHT_CHROMIUM_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023/lib` in this sandbox; those paths are environment-specific. Prior project-wide test failures are documented in the earlier PR and must not be represented as a clean full suite.
