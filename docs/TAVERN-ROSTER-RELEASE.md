# Tavern roster review gate
Keep the existing free Recruit behavior. Rest is available to living adventurers
at camp; it does not replace Retreat or take a player out of an encounter.
Dismiss is irreversible for character progression. Return equipment (including
bound/locked instances and legacy socket/refine state) and unused supplies
atomically; block on storage limits rather than delete anything. Worn gear on
resting guests counts toward the same equipment cap. Character IDs do not get
recycled after dismissal. The two original adventurers can rest but cannot be
dismissed until their first jobs are chosen, so the tutorial stays completable.
The active cap and ten guest slots stay separate.
There is no swap when both are full; this is a remaining UX choice, not a new
automatic dismissal.

## Rollout safeguards
Deploy the backwards-compatible Worker first, then the UI; verify the same
client can Rest, save, reload and Rejoin an ordinary non-Forge account and an
account with its existing protected save capabilities. The Tavern marker
wraps the existing save generation; it does not raise a plain save to Forge
or erase an existing rank/Forge/field generation. Older clients cannot read
or write a Tavern save. Do not roll back to a Worker that cannot read wrapped
rows after enabling this feature. Do not toggle any existing save feature flag
as part of this release.

Before release, run the Tavern and Tavern cloud compatibility engine suites
and the native room/management matrix plus the real-app reload test. Include
ordinary and protected accounts, paused admissions, and a negative test for
older readers. Keep the native seats, Quick Skills and party controls intact.

The Worker also catches up to the already published Pages rules for all 14
verified MVPs. First-time earlier-job training remains disabled unless
`JOB_CATCH_UP_V1=1` is separately approved. Existing compatible ledgers retain
access, including when their characters are resting. Before the Worker
switch, verify no unresolved fight pins; an unfinished in-memory fight
cannot be resumed across an engine change without a replay. Settled receipts
remain idempotent. Keep the existing database, reward secret and bindings.
