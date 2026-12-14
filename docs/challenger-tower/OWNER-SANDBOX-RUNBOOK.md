# Private Tower test deployment

This is a hosted test for verified reward behavior. It is not the production release. The tester signs into a separate test account; use no production password or save. The game has a production host and a distinct Tower pilot host, which cannot share browser save namespaces or account API endpoints.

## Before enabling

1. Use the dedicated sandbox Worker entry/configuration, never the production account Worker. Provision a **new** D1 test database and confirm that the resource ID does not match production. Only bind it as TOWER_SANDBOX_DB; the sandbox entry refuses a DB binding.
2. Apply base account and registration schema, then Tower receipt, pending gear and exit migrations to that test database only. Use an opted-in synthetic main account, record its numeric owner ID, and seed a legitimate test crew at known checkpoints. Set the exact owner ID as the allowlist, configure the reward secret privately, and keep TOWER_OWNER_LIVE_TEST off until the signed-in checks below pass. Restrict allowed origins to the test app.
3. Point only the exact Tower pilot Pages host at the sandbox Worker and allow only that host in its build's CSP. The normal Pages origin keeps its existing Worker and save namespace. Verify both resolutions in the built versions before login.
4. Make a signed-in test run on the hosted sandbox with genuine Worker and private D1. Verify one Weekly MVP clear uses its normal repeat table plus one Infinite Dust result, then reload and verify the checkpoint in the test bag. Verify the second account is denied, a duplicate claim does not pay twice, and leaving writes only the test save. The currently documented preliminary Dust formula should not be enabled in production.
5. Verify the game still serves the existing production app unmodified. Share only the exact owner sandbox link and explain that credits remain in test storage.

An interrupted sandbox combat may restart without a payout. Its already committed receipts remain. Do not reuse this recovery behavior for the production roster. Production launch still requires durable in-run recovery, supported save reader handoff, and balanced Dust.
