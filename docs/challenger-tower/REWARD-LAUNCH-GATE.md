# Challenger Tower reward launch gate

The Cloudflare Pages preview in #273 remains playable **without payouts**. No D1 migration, Worker binding, configuration, or account is deployed by these server modules. The Worker route is off when the owner-specific flag or namespace is absent. Do not enable rewards by reusing the preview’s client-local milestones or by invoking native field kills on a player's real maps.

## Agreed rewards

- **Weekly:** the MVP’s canonical, **repeatable** field/expedition drops and rates, not a new Tower table. All guards and waves must be cleared. The same owner and floor may roll once in each MYT payout week. No duplicate native first-clear prizes. Do not alter real field boss respawns, field cooldowns, quest counters, position, or records other than the acquisition that actually occurs.
- **Infinite:** **Enchanting Dust only**. The preexisting design amounts of 1, 2 and 5 on normal, mini and MVP clears are provisional until hourly pacing is compared with the field. Only completing a ten-floor segment resets its paid slots; leaving and repeating a partially paid segment does not reopen its paid floors. Nothing else drops from the Infinite Tower.

## Prepared server components

- A fixed isolated combat engine handles server-time pulses, bounded orders and produces evidence only after a real full clear. The browser cannot supply a kill, seed, payout time or floor completion.
- An owner-and-slot-scoped receipt transaction locks admission to an exact cloud save, tracks server checkpoints, charges once and updates inventory atomically. Replaying the same receipt returns the recorded roll. A full bag stores the exact rolled gear for later claim; no replacement draw. The separate claim transaction credits that exact item once.
- The save adapter keeps protected inventory and reader generations and clamps Tower HP/SP recovery to current field values. Canonical Weekly logic uses the repeat native simulation without touching real field state. Protected MVP card roll is server-held. Infinite has no fallback to a field table.
- Local D1 integration proves an actual Infinite fight grants one Dust payout and a full Weekly floor 6–10 sequence pays the floor 10 native MVP trophy once. Owner mismatch, stale revision, partial-wave battle and rollbacks are covered separately.

## Remaining release blockers

1. Host server battle authority behind an authenticated, disabled-by-default owner-scoped runtime. Keep verified orders/clock and receipts stable across delayed requests, disconnects and runtime restarts. Lock the selected crew’s loadout/ownership against a second encounter or concurrent field actions without blocking unrelated field adventurers.
2. Connect Tower’s ready, input, progress, reward receipt, leave/wipe and recovery UI to the authoritative endpoint. Render inputs locally while awaiting confirmation. Server-confirmed eligibility, not preview progress, unlocks rewarded checkpoints. Handle an interrupted run and invalidation without a free resource refill.
3. Connect the exact once-only pending gear claim to the account UI and test the final save handoff across old compressed/versioned rows. Prove server rejects attempts to award unfinished floors; browser/Worker tests must cover lost reply, two tabs, stale save and reconnect.
4. Measure Weekly progression and Infinite Dust/hour with multiple build/party-size/rotation profiles. Decide amounts only with comparison data. CI needs full mobile and desktop checks on the exact latest draft. Do not launch before review.

## Owner-only hosted test
The owner requested a real reward-enabled live test, not the visual/no-reward preview. Do not enable global entry or announce the live test until an authenticated game client can complete a fight, collect the right reward, and reload the same save. The owner runtime, signed-in RPC, exit settlement, client transport, immutable renderer overlay and checkpoint adoption are individually tested here. The actual 3D game wiring and Durable Object recovery must still be exercised before any owner test binding is enabled. The first matched Infinite trial overpays ideal field farming; tune the provisional segment amounts before any payout-enabled hosted test, or isolate the test economy from production.
