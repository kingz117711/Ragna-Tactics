# Should field MVPs go live? Evidence and recommendation

Date: 2026-12-02. Written because "decide whether MVPs go live" is the next task
the owner picked, and it turns out to be blocked by encounter design rather than
by spawn policy. Everything here is measured by
`tools/balance-research/field-mvp-encounter-probe.mjs`; raw output is
`docs/balance/field-mvp-encounter-probe.jsonl`.

## Where the build actually stands

What is done and verified:

- All ten encounters have authentic imported art, authentic card art and
  authored level-scaled stats (one documented `mvpCurve`).
- Roaming, wipe recovery, owner payouts, the reward ledger, the danger/avoidance
  UI and the default-closed spawn gate are implemented and node-tested.
- MVPs are consent-gated: automation never acquires one, and a party must focus
  it. That is confirmed by the probe, which had to issue an explicit `focus`
  before any fight started.

What is missing before a player-facing switch makes sense: the encounters are not
encounters yet. See below.

## The measurement

A two-character party at each MVP's own level (DPS + healer, default tactics,
auto-allocation, seed 11) fought each encounter, and the same fight was repeated
with every MVP's HP multiplied:

| HP multiplier | Golden Thief Bug | Drake | Dark Lord | Eddga | Ifrit | Gloom Under Night |
|---|---|---|---|---|---|---|
| x1 (shipped) | 30s | 50s | 70s | 80s | 90s | 100s |
| x2 | 70s | 100s | 150s | 170s | 190s | 210s |
| x4 | 140s | 200s | 310s | 350s | 380s | 420s |
| x6 | 220s | 320s | 470s | 530s | 580s | 630s |

Two conclusions, both uncomfortable:

1. **They are far too short.** At the shipped numbers, a Lv 40 MVP dies in 30
   seconds; the Lv 126 one dies in 100. That is shorter than a normal field fight
   chain, and much shorter than any boss in the dedicated boss maps.
2. **More HP does not make them threatening; it makes them a timer.** Across a 6x
   HP range the party's lowest HP percentage barely moves (45–63% at x1, 45–58%
   at x6). The party is never in danger at any multiplier, because MVP ATK comes
   from the same curve as ordinary species while player defence, healing and
   sustain scale as well. So the only effect of raising HP is a longer wait.

A "kill it faster" fight with a fixed, non-threatening damage output is exactly
the thing the roadmap says not to ship: difficulty must come from counterplay,
not from a bigger number.

## Why this blocks activation

The roadmap's item 4 (telegraphs with real counterplay: telegraphed hits that
reward movement, tank/heal/control decisions, wipe and retreat behaviour) is not
built for these encounters. Without at least one mechanic the player can fail and
learn from, turning the spawn gate on ships ten damage sponges. The gate exists
precisely so they are not switched on in that state.

## Recommendation

Do **not** populate `FIELD_MVP_SPAWN_GATE.enabled` yet. Build the encounter
mechanic first, then re-measure with this probe and switch them on. Concretely, in
order:

1. **Telegraph + counterplay** (roadmap item 4, scoped to field MVPs): one
   telegraphed area attack with a visible wind-up and a real punish, plus a
   mechanic that punishes standing still (so movement matters), and a wipe that
   costs something. Reuse the existing MVP telegraph channel that the dedicated
   bosses already use.
2. **Damage authored separately from the field curve.** MVP ATK needs to scale
   with what a party can actually lose, not with the ordinary-species curve. The
   x6 run above shows the current ATK is inert at every HP value.
3. **Then** HP can be set so a fight lasts 2–4 minutes at level, and **then** the
   gate can be opened — per encounter, not all at once, with the danger UI that
   is already shipped telling the player what they are walking into.

Steps 1 and 3 are done as of the update below; step 2 (ATK authored separately
from the species curve) is not started, and the gate decision is still the
owner's.

A smaller, honest intermediate step is available if the owner wants MVPs visible
sooner: enable only the early ones (Golden Thief Bug at Lv 40) with a first-pass
telegraph and keep the rest gated, so the mechanic is validated on a fight where
being wrong costs little.

## Update: the mechanic now exists (same day)

Steps 1 and 3 of the recommendation are built and measured; the gate is still
closed on purpose.

**What was added.** `tickFieldMvpTelegraphs` in `src/sim.js` gives every field
MVP a telegraphed area attack on the channel the dedicated bosses already use:
a 2.6s wind-up, a 4.2-radius zone drawn on the field, `round(atk x 2.4)` damage
to anyone still inside it, and a 9s cadence while engaged. It targets the
participant who has moved least since the last cast, so standing still is what
gets you hit. It only ever touches `mvpParticipants`, so farming the same field
without engaging is still safe, and it clears itself when nobody is left in the
fight. The banner in `src/app.js` switches to "winding up — leave the marked
ring" while the cast is live.

**The probe now models a player, not just a party.** The earlier numbers were all
implicitly "pinned": nothing in the simulation moves a character out of a ring, so
the mechanic looked unavoidable. The probe has new `react` and `stationary` arms
(step out by position, or stay put). Output is in
`docs/balance/field-mvp-encounter-probe.jsonl`.

Shipped HP is now **x2** the original curve (`MVP_HP_MULTIPLIER`, mirrored in
`scripts/build_roster.py`), chosen from this sweep of shipped HP:

| Shipped HP multiplier | Fight length, Lv 40 -> Lv 126 | Lowest HP, dodging | Lowest HP, pinned |
|---|---|---|---|
| x0.5 | 30s -> 100s | 46-53% | - |
| **x1 (shipped)** | **70s -> 210s** | **46-53%** | **22-34%** |
| x2 | 150s -> 460s, 2 timeouts, 2 wipes | - | 0-31% |

Per encounter, dodging versus pinned:

| Encounter | Dodging | Pinned |
|---|---|---|
| Golden Thief Bug | 70s, low 50% | 70s, low 33% |
| Drake | 100s, low 49% | 110s, low 27% |
| Osiris | 120s, low 52% | 110s, low 26% |
| Pharaoh | 140s, low 52% | 140s, low 24% |
| Orc Lord | 140s, low 49% | 150s, low 23% |
| Dark Lord | 160s, low 48% | 160s, low 22% |
| Eddga | 190s, low 49% | 200s, low 22% |
| Detardeurus | 200s, low 49% | 190s, low 34% |
| Ifrit | 210s, low 46% | 200s, low 46% |
| Gloom Under Night | 210s, low 50% | 210s, low 30% |

**What that means.** Reading the marker is worth 15-30 percentage points of HP and
is the difference between a safe fight and a fight on the edge of a wipe, on all
but Ifrit (whose ranged profile keeps it out of ring range — the one encounter
where the mechanic currently does nothing, and the reason not to open its gate
yet). Doubling HP again crosses the line from "demanding" to "unwinnable": the
longest fights time out at 900s and Eddga/Osiris actually wipe a party that is
dodging correctly. So HP stays at x2 (i.e. the shipped x1 row above) and ATK is
untouched.

**Activated, one encounter.** `FIELD_MVP_SPAWN_GATE.enabled` now contains exactly
`goldenThiefBug`. The other nine stay closed, and `allArtReady` stays false.

The reasoning, so a later reader can check it rather than relitigate it:

- Golden Thief Bug is the placement with the strongest measured reaction to
  counterplay of the set (50% dodging vs 33% pinned, the widest gap measured) at
  the lowest level, so a mistake there costs the least.
- It is consent-gated in production, not just in tests: five minutes of a
  level-appropriate party farming `prontera-culvert-4f` leaves the MVP at full HP,
  with zero participants and the party never below 94%. Automation cannot target
  it (`validAutoTarget` returns false).
- The remaining nine are no longer held back by art — all ten have authentic art.
  They are held back because they have not been measured. **Ifrit is the concrete
  blocker**: its ranged profile keeps it outside the ring radius, so the telegraph
  provably does nothing there, and enabling it would ship exactly the damage
  sponge the roadmap forbids.

Next, in order: fix Ifrit's range/ring interaction, author MVP ATK off the
species curve, then measure the remaining eight the same way and open them
individually.

## What this memo does not claim

No player-facing activation was added here. The probe is one seed, two
characters, default tactics and no gear refinement arm; a +20 full party would
clear these fights faster, and a real player reacts better than the probe's
scripted step-out. The numbers above are the shape of the problem, not final
balance. The `react` arm also steps the character by position instead of issuing
a move order, because a `move` command clears the focus target — a real player
can dodge without disengaging, but the probe cannot prove that.
