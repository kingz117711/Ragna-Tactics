# Challenger Tower: reward proposal and balance gate

**Status: owner direction recorded, quantities provisional.** The owner selected a no-reward pilot and has since requested normal MVP drops on the weekly ladder and Enchanting Dust in Endless. The standalone combat lab is detached; the in-game pilot uses the live guild and saves local progress. Neither awards anything. Rates and amounts below remain unvalidated.

## Suggested first-clear rewards

For Regular, keep the handoff's simple weekly materials route. Players choose
Oridecon or Elunium for the attempt. Multiply amounts by the band (1 for
floors 1–20, 2 for 21–40, up to 5 for 81–100).

| Floor type | Enchanting Dust | Chosen ore | Zeny |
| --- | ---: | ---: | ---: |
| Normal | 1 × band | 0 | 3,000 × band |
| Mini (5, 15, …) | 3 × band | 1 × band | 15,000 × band |
| MVP (10, 20, …) | 6 × band | 2 × band | 30,000 × band |

A first full clear of floors 1–10 in a week would give 17 Dust, 3 chosen ore
and 69,000 Zeny; floors 1–20 give 34 Dust, 6 ore and 138,000 Zeny. A full
100-floor clear is 510 Dust, 90 ore and 2,070,000 Zeny. These quantities are
not validated rates. Keep awards per account, floor and server week, not per
character. Checkpoints must not pay skipped floors, and a retry must return the
original receipt. Proposed reset: Monday 00:00 Malaysia time.

For a **Regular weekly MVP floor**, include that species’ normal repeatable MVP drop table at its existing rates, in addition to the proposed floor materials. This includes cards and equipment only where the source table actually offers them; the sources have different implementations and pools. Do not recreate first-clear-only guaranteed awards or automatically increment field hunt credit. Recommend one normal-table roll per eligible account, floor and week, committed atomically with the floor receipt; retry returns the original result. Exact source-table mapping and how the Tower interacts with existing boss cooldowns require design and verification before rollout. Do not pay ordinary mob drops, miniboss tokens, kill EXP or extra kill Zeny as part of this proposal.

**Endless must not roll the normal MVP drop table.** It should provide Enchanting Dust; the amounts below remain a proposal. Titles are deferred, not part of this release.

For Endless, the handoff suggests 15 Dust and 1 chosen ore per completed ten,
with no Zeny. Keep that as a candidate, **not a launch rate**. Limit repayment
with an authoritative segment cursor, so resetting after an easy floor cannot
pay it repeatedly. If tests show excessive income, lower payouts or apply a
server-side rolling cap rather than making deeper floors multiply payouts.

## Why the repeatable rate needs measurement

The handoff's intended encounter times add up to approximately 295–630 seconds
for eight normal floors, a mini and an MVP, **before** transition and setup
costs. At those idealized times 15 Dust per ten is about 86–183 Dust per active
hour. The existing [Dust evidence](../balance/FORGE-DUST-ROUTE-EVIDENCE.json)
includes two 15-minute level-25 meadow samples at approximately 38–41 Dust/hour
for **one** synthetic solo farmer; five such independent farmers would be about
190–206 Dust/hour if those short samples generalized. This comparison is only a
rough warning: different levels, teams, maps, downtime, drop variance, ore,
Zeny and player behavior make it unsuitable as an approval benchmark. The
proposed Endless 25–40%-of-field target must use equal-time trials with the
same real party and all relevant material value, net of consumables.

## Combat probe, 30 seeds per floor

`SEEDS=30 FLOORS=1,5,10 node tools/balance-research/tower-pilot.mjs`

This detached, reward-free probe uses five synthetic level-30 characters
(Knight, Priest, Hunter, Wizard, Blacksmith), default equipment and skills,
10 red potions each, no manual orders, and a 240-second limit. Timings include
the lab's formation countdown and first-wave warning. It doesn't prove the
outcome of a normally progressed or manually controlled team; F10's handoff
suggests a team closer to level 43.

| Floor | Clears / 30 | Wipes / 30 | Median clear | Deaths |
| --- | ---: | ---: | ---: | ---: |
| 1 | 30 | 0 | 48.6 s | 0 |
| 5 | 30 | 0 | 145.9 s | 0 |
| 10 | 0 | 30 | — | 150 |

F5 exceeds the handoff's 45–90 second mini target for this fixture; F10 is not
a viable clear for this under-level fixture. Neither observation establishes a
final balance adjustment. Current tower attack values and warning mechanics are
provisional; compare level-appropriate parties, real gear, class compositions,
manual orders, deaths, consumables and multiple seeds before setting rewards.

## Release blockers

Before any grant, finish the real instance and safe party restoration; exclude
participants from field and offline settlement; add authoritative, idempotent
per-floor receipts and separately versioned Regular and Endless ledgers; handle
full bags, concurrent tabs, disconnects, retries and week boundaries. Old
clients must not overwrite the new state. Run combat and economy comparisons,
including the F100 fixtures in the handoff, before turning payouts on.

## Follow-up: floor-specific MVP tuning (owner direction)

The owner confirmed that Tower MVPs may be weaker based on their floor. The
regular field MVPs and their drop rates must remain unchanged. The combat lab
now offers an adjustable test-party level and MVP-only HP and attack multipliers as **temporary test controls**;
they do not modify the authored plan, field bosses, guild saves or drops.

For a second synthetic benchmark, the same five default-gear jobs were set to
Lv43, with no manual orders, 10 red potions each, and a 240-second cap. This is
a diagnostic fixture, not a realistic gear progression or a player success rate:

| F10 experimental MVP HP / ATK | Clears / 30 | Wipes / 30 | Timeouts / 30 | Median clear |
| --- | ---: | ---: | ---: | ---: |
| 100% / 100% | 0 | 30 | 0 | — |
| 25% / 25% | 0 | 0 | 30 | — |
| 10% / 10% | 30 | 0 | 0 | 171.8 s |

The multipliers affect the MVP only; guards retain their authored HP and
existing attack. At 10%/10%, clears ranged from 167.8 to 175.9 seconds, with
no deaths and an average of 18.13 red potions used. These are not approved
production coefficients: compare geared and mixed parties, manual movement,
other floors and MVPs, then choose a floor curve. Reproduce with
`SEEDS=30 FLOORS=10 LEVEL=43 BOSS_HP_MULTIPLIER=0.1 BOSS_ATTACK_MULTIPLIER=0.1 node tools/balance-research/tower-pilot.mjs`.

### Weekly rotation and floor tuning diagnostic (experimental)

A built five-character synthetic fixture (auto-allocated stats, selected +4
weapons and basic +4 armor, auto skills, ten potions each, no manual dodging)
was tested at each floor's recommended level. With the experimental floor HP
curve and MVP HP curve, week 0 cleared all 100 floors in three seeds per floor;
normal clear medians ranged 20.6–43.3 seconds, mini floors 43.4–69.5 seconds,
and MVP floors 82.4–163.3 seconds. One independent seed on week 1 also
cleared every floor, but before guard normalization its medians ranged
20.3–117.6 seconds for normals and 31.4–238.4 seconds for minis. This exposes
significant native species differences: **normal and mini weekly balance is
not established**. All 14 isolated F100 bosses cleared in three independent
seeds each, with median times 51.5–53.0 seconds; that excludes guards and is
not evidence for every party or boss mechanic.

MVP guards were subsequently normalized using floor-based attack, defense,
level, and AI, and one independent seed for each of F10–100 in both weeks
cleared with medians 60.0–87.0 seconds. These post-change samples supersede
only the earlier MVP timings, not the normal/mini observations. They do not
include successive-floor attrition or manual tactics. The floor curve was fitted
on week 0, so these are diagnostics, not independent proof of balance.

Reproduce with `FLOORS=$(seq -s, 1 100) SEEDS=3 LEVEL=auto PROFILE=built
BOSS_HP_MULTIPLIER=template FLOOR_TEMPLATE=1 node
tools/balance-research/tower-pilot.mjs`. Use `WEEK=1 SEED_OFFSET=100` for
independent rosters/seeds, or `ISOLATE_MVP=1` for the boss-only diagnostic.
Reward grants remain disabled pending live-guild integration, server-selected
week/receipts, real-party tests and economy validation.
