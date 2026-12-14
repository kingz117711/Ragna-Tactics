# Private Tower test deployment

This is a hosted test for verified reward behavior. It is not the production release. The tester signs into a separate test account; use no production password or save. The game has a production host and a distinct Tower pilot host, which cannot share browser save namespaces or account API endpoints.

## Before enabling

1. Use the dedicated sandbox Worker entry/configuration, never the production account Worker. Provision a **new** D1 test database and confirm that the resource ID does not match production. Only bind it as TOWER_SANDBOX_DB; the sandbox entry refuses a DB binding.
2. Apply base account and registration schema, then Tower receipt, pending gear and exit migrations to that test database only. Use an opted-in synthetic main account, record its numeric owner ID, and seed a legitimate test crew at known checkpoints. Set the exact owner ID as the allowlist, configure the reward secret privately, and keep TOWER_OWNER_LIVE_TEST off until the signed-in checks below pass. Restrict allowed origins to the test app.
3. Point only the exact Tower pilot Pages host at the sandbox Worker and allow only that host in its build's CSP. The normal Pages origin keeps its existing Worker and save namespace. Verify both resolutions in the built versions before login.
4. Make a signed-in test run on the hosted sandbox with genuine Worker and private D1. Verify one Weekly MVP clear uses its normal repeat table plus one Infinite Dust result, then reload and verify the checkpoint in the test bag. Verify the second account is denied, a duplicate claim does not pay twice, and leaving writes only the test save. The currently documented preliminary Dust formula should not be enabled in production.
5. Verify the game still serves the existing production app unmodified. Share only the exact owner sandbox link and explain that credits remain in test storage.

The sandbox persists the starting and next-floor snapshots and a server-proven clear before acknowledging it. A cold restart after a clear restores Collect & continue. A committed but unacknowledged payout is recovered from its exact D1 receipt, not rolled again. A partly fought floor may restart at Ready; completed credits never roll back. A pre-update clear that had neither a stored proof nor a committed receipt cannot be reconstructed from the client. Production launch still requires durable in-fight recovery, a supported save reader handoff, and balanced Dust.

### Playtest acceptance

- Open the exact pilot alias and sign in. The alias is exempt from generic Pages demo authentication; every other branch preview remains a local demo.
- Check the widened front camera in a full desktop viewport and at 390px. The south stairs, fighting floor and north gate must all be visible. Inspect the walk-up at entry and the walk to the opened gate after Collect & continue. Reduced-motion keeps the same ready/settlement behavior without the animation.
- Hiding and returning to the same tab pauses the current room rather than leaving it. Reloading a practice preview still restores the safe outside-Tower projection. A living member can cast Resurrection during combat; full wipes require leaving first. Fallen guild members can then use Revive on the field or Recover in Town. Supplies spent in battle are not restored.
