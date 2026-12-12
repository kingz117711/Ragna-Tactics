# Combat and build pass after #97

> Historical balance snapshot: GX Rolling Cutter/Ripper behavior has since changed. See `docs/SKILL-FIDELITY-PLAYBOOK.md` for current behavior.

This candidate increases real resolved player damage and monster HP from
2× to 3× the unscaled units. Enemy ATK grows separately (roughly 4–14%
above the prior tier), so defence stays useful and existing warnings remain
necessary. Revision-1 saves migrate living HP proportionally once; dead
monsters, EXP requirements, cards, gear reward odds and respawn durations
are unchanged. It does not alter Field MVP eligibility or solo counter rules.

- Assassin-line dagger and katar basic attacks gain sustained pressure.
  Guillotine Cross Venom Blades adds a dedicated steady-damage rotation,
  distinct from Katar Ripper charge/spend and Dark Claw melee burst.
  The bonus checks the real primary weapon. This pass does not edit
  separately developed second-dagger equipment or its animations.
- Sura MVP Finisher loads Asura, Fury and gap-closing Knuckle Arrow. Only
  Sura's real Asura cast gains the SP-dependent multiplier against Field
  MVPs or dedicated bosses. Ordinary mobs and mini-bosses retain regular
  skill scaling; no fake damage, new strike, or tooltip-only multiplier.
- The Skills build chooser now loads the attack rotation and Auto-Buff bar
  separately, with learned-only limits and real order. This matters especially
  for Tetra, which needs all four separate orbs, and for Priest’s MATK,
  party-heal and melee-Duple routes.

In the measured 60s Abyss Lake run (one matched seed), Comet did 7,134 to
10,701 maximum real landed damage at the same 10 kills; Frost Control
retained 11 kills. GX Katar Ripper changed 21 to 22, Wound stayed at 19,
and Venom Blades reached 25. Priest exorcist remained 14, Duple 12,
and party Covenant 11. These are different roles, not targets to equalize.

In an actual manual hotbar Orc Lord opening at Lv120, full-SP Asura rose
from 4,798 to 15,531, vs 11,103 at quarter SP. Same candidate setups:
Cross Impact 7,488, Ignition Break 7,863, Comet 9,765. The opening fixture
uses representative gear, not identical ATK/MATK or every gear combination.
Repeated skills, defense, recovery and real map holding make sustained
DPS different from this single burst check.

Reproduce with `tools/balance-research/all-job-calibration.mjs`,
`mvp-burst-window.mjs` and `sustained-target.mjs`. Test against
`6e811d9679b5508f56b5eed6bf69248cff66f643` first. The 168-hour target
remains a representative party benchmark, not a guarantee for every build.

Short matched leveling check on the reference Knight/Priest-line duo:
nine ordinary maps, two seeds per map, 150 seconds active and actual
offline settlement per pair, both source revisions (72 cases, 3 hours of
credited combat samples). All nine per-character XP rates matched exactly,
with no KOs. On these samples the unchanged EXP curve projects **165.9
credited hours** to Lv150 before and after. The independent older 10-minute
anchor benchmark was 168.1. Neither value is a complete playthrough, a
calendar-time promise, or a model of acquiring high-end loot. No EXP change
is indicated by the matched comparison.

The unchanged at-level Golden Thief Bug warning test still requires a real
party-health penalty if ignored, rather than relying on the ordinary melee
swing. Field MVP attack pressure was checked with that fixture; solo counter
timing, eligibility and rewards remain under the same existing rules.

Integrated verification: 85 representative 30-second field runs covering 59
classes after the GX equipment change, zero knock-outs across those samples.
This is a coverage pass, not a promise that every optional build clears each
MVP. The real phone-width class drawer loads separate Warlock combo and four
orb slots; local browser tests also equip a real second dagger and compose
both GX bodies in eight directions. The paired weapon payload totals under
10 KB and is loaded on demand.
