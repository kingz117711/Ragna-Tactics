# Field MVP roster checkpoint

This is the encounter build, not a stat/loot/EXP retune. All ten registered
field encounters use the real field map and source art. The four dedicated
expeditions (Baphomet, Phreeoni, Thanatos, and Eremes) are separate and
unchanged. The public spawn gate is still closed.

Every field MVP has a distinct named wind-up in the danger banner, with
explicit engagement and escape instructions. The countdown no longer replaces
the live-region announcement every fraction of a second. The blast cannot
hit through a solid wall; in particular the same-room test on Drake's
native map tests an actual divider rather than relying on room IDs alone.

A server/build can now withdraw a configured encounter on the player's next
load. This clears its active target and warning but retains earned loot,
first-clear data and the unserved respawn timer, even across an offline
settlement or a second reload. A later re-enable resumes a defeated boss
as a corpse on the original countdown. Normal spawns and dedicated boss
expeditions are not withdrawn.

## Verification

- All ten field maps passed a browser admission check (12 browser checks
  including the existing manual focus, clear, and reload cases).
- Focused Node checks cover placement, passive ordinary farming, consent,
  save/reload, withdrawal, cooldowns, and the Drake divider regression.
- `node tools/balance-research/field-mvp-roster-pilot.mjs` exercises full-HP
  fights on real fields with the ordinary mobs intact, three seeds each,
  using actual movement/focus commands in the dodge arm. The probe uses
  simple trained Knight/Priest-line duos with starter equipment and does not
  model all builds. 59 of 60 fights finished within six minutes, no KOs.
  The one exception was a moving Detardeurus team with 1,184 of 267,675 HP
  remaining. The same run cleared in 363 seconds without a KO when given
  four more seconds. The longer verification can be reproduced with
  `MVPS=detardeurus SEEDS=11 TIME_LIMIT=420 node tools/balance-research/field-mvp-roster-pilot.mjs`.
- Current live numbers are not held out as final balance. Dodging helped
  Ifrit's observed minimum HP across all three seeds. On Dark Lord, these
  early test tactics traded extra time for no survival improvement, which
  is a candidate for the next balance pass.

## Remaining work in order

1. Rebalance real player damage and all normal/elite/miniboss/MVP health and
   attack at the chosen larger scale. Preserve or explicitly migrate current
   HP fractions and existing saves; verify time to kill, incoming pressure,
   won/lost fights, and display of the actual damage.
2. Review drop tables and rates against the new kill pace, maintaining the
   agreed card rates until a replacement is explicitly chosen.
3. Only then calibrate the level 1–150 EXP curve to 168 credited hours.
   Pyramid 1F remains diagnostic evidence only and has not been retuned.

## Tactical skill follow-up

The [original balance roadmap](BUILD-ROADMAP.md#remaining-in-dependency-order) specifies
readable attacks with a response beyond ordinary attacks and HP scaling.
This pass keeps the baseline damage formula but adds locked attack geometry,
skill-specific escape instructions, and an interruption opportunity.

| MVP | Signature | Response |
| --- | --- | --- |
| Golden Thief Bug | Gilded Quake | Leave the marked ground. |
| Eddga | Tiger Flame | Step sideways/out of the locked frontal cone. |
| Drake | Drowned Broadside | Dodge the ship-deck cone; walls block the hit. |
| Osiris | Tomb Seal | Take the safe center or move outside the outer ring. |
| Pharaoh | Scarab Eclipse | Take the clear center or move beyond the wider ring. |
| Orc Lord | Warlord Stomp | Step out of the wider ground burst. |
| Dark Lord | Gravefire | Stun to interrupt, or move out of the cast circle. |
| Ifrit | Magma Eruption | Move off the marked ground; the cast does not follow you. |
| Detardeurus | Abyssal Breaker | Move out of the locked frontal cone. |
| Gloom Under Night | Nightfall / Blackout | Alternate inside/outside ring positioning with leaving a marked burst. |

The visual shapes and actual damage checks share the same geometry. Tests
check the safe center and cone flank, saving and reloading a committed cast,
alternation, stun interruption, and the browser's cue in real fights. These
moves are Ragna Tactics encounter designs, not claims of retail Ragnarok
boss behavior. The upcoming stats pass will test whether enough builds
actually need to respond; one successful synthetic fight is not approval of
difficulty, drops or EXP.
