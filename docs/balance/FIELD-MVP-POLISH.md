# Field MVP lifecycle and rewards: readiness checkpoint

This increment is based on foundation `3713cab3f87301c167df833f681b05747c1f13e5`.
It supersedes descriptions in older handoffs that said art, owner payouts or
field telegraphs were unimplemented. It does not activate any encounter in a
normal game. `FIELD_MVP_SPAWN_GATE.enabled` remains empty and the all-art-ready
switch remains off. Ordinary farming and the four dedicated MVP expeditions
are not retuned by this increment.

## Verified paths

- All ten registered encounters have imported authentic art, authored health
  and attack, a bounded patrol, and a shared avoidable area telegraph. Only
  deliberately engaged players can draw their attacks or be hit by the cast.
- The field danger banner reads the current cast before applying the warning
  style; it no longer throws when an MVP is first shown.
- The patrol now follows the live simulation clock even when an old save
  supplies the earlier fixed `roamPhase: 0`. It stays on walkable terrain.
- Background/offline time clears the active wind-up, consent, threat and
  contribution history of an unfinished attempt. Returning to live play
  restores passive roaming; a fresh focus deliberately reopens the encounter.
  A partial retreat removes the departing player from consent without resetting
  the remaining fighters' progress. A complete departure abandons the attempt.
  A wipe with downed players still in the field leaves their reachability,
  manual revival cooldowns, and the boss's damage intact.
- The existing 15-minute respawn timer runs only in live play, and returns
  the defeated boss to its own spawn anchor. Neither offline settlement nor
  reload manufactures a defeat, a respawn, or a first clear.
- The reward ledger already grants a first-clear bonus, a shared EXP pool,
  one trophy and the existing map-token batch where applicable (currently
  Eddga/Forest Ridge), with an owner/boss rewarded-clear window of 10 minutes.
  A participant must both opt in and genuinely contribute to qualify, and
  remain on the field when the boss falls. Damage, tanking and effective
  support count. A departed high-level contributor still sets the 20-level
  protection for the remaining fighters; the departed player is not paid.
  Nothing changes the approved reward amounts or windows.

The Golden Thief Bug browser exercise uses a synthetic guest save and a short
1-HP fixture to test the actual visible danger cue, click-to-engage, clear,
and saved first-clear record. It is not a normal-hit-point balance claim or a
production activation.

## Separate release decisions and work

1. Decide whether to open a player-facing pilot and on which map. The prior
   activation memo recommends Golden Thief Bug first, not a ten-boss switch.
   Rerun the full-HP encounter with current density, job builds, party sizes,
   several seeds and actual movement controls; the old balance probe predates
   the current live build. In particular, Ifrit's ranged behavior needs a
   separate counterplay check before considering its rollout.
2. Choose a richer field MVP loot/equipment/card pool and token spend
   after testing the current owner-ledger economics. A trophy and applicable
   token batch are not the proposed full drop table. Forest Ridge cannot award
   a new token in a normal game while its only source, Eddga, remains gated;
   existing tokens and saves remain valid.
3. The legacy dedicated expeditions still use their previous reward rules;
   migrating them is a separate review, not part of this field-MVP fix. The
   local-owner save ledger is not an authoritative multiplayer economy.

## Reconciliation with released card drops

The two live card-award paths remain intact. One eligible Field MVP clear still rolls once per owner at the released 1% rate and persists through reload. The Golden Thief Bug regression covers both a drop and a miss with two eligible fighters. Existing Phreeoni coverage verifies a drop and a miss, not a guaranteed card. Normal play still cannot spawn Field MVPs.
