# Travel pack rollout

Each adventurer can pack 500 of each HP/SP recovery potion,
50 of each speed potion, and 100 of each element converter.
Shared merchant stock, boost duration, prices and reward rates
are unchanged. Existing shared stock is not moved automatically.

Deploy the matching Worker before calling the feature live.
The game does not expose expanded packing until the authenticated
Worker advertises `travelPackProtocol:1`. Verify it using the
existing v2 card catalog configuration; do not modify production
flags or D1 schema for this update. The v5 checkpoint marker
keeps the existing v2 card route and adds explicit pack capability
on writes, reads and deletions. Old clients cannot change a v5
slot even when given its current checkpoint. Solo MVP settlement
preserves the marker and writes only the final carried counts.
Rollback the page if needed, but keep the v5 reader deployed.

Test locally before production: `node --test tests/travel-supplies.test.js`;
the native Solo Workerd integration with `RT_SOLO_NATIVE_HANDOFF=1
RT_SOLO_TEST_ROLL=win`; and the guide/carry desktop and mobile
tests with `RT_TRAVEL_PACK_DEV=1`. No player account is used.

Generation 5 intentionally reserves a separate marker from the
unshipped progression prototypes' generations 3 and 4. Rebase
those prototypes onto this reader and add an explicit migration
test before attempting to release broader progression work.
