# Solo MVP: start and end checkpoints

This release is off by default. It changes no map, HP table, authored attack
table, field-card rates, or legacy MVP card odds. Six cards are awarded at
1% on an eligible clear. The other eight use their existing native payout.
Do not enable co-op or an encounter timer with this release.

## Deployment gates

- Apply the additive `cloudflare/solo-mvp/schema.sql` in an approved staging
  database and use the accompanying Worker migration. Do not delete attempts
  or turn off the V2 reader when pausing the encounter feature.
- Set `MVP_CARD_CATALOG_V2=1` to enable the V2 save route. The authenticated
  profile continues to advertise the V2 reader to an upgraded save even when
  the encounter flags are turned off.
- Before activating new starts set a private random `SOLO_MVP_REWARD_KEY`
  (minimum 32 characters, stable across process restarts). Both
  `SOLO_MVP_CLIENT=1` and `SOLO_MVP_ENABLED=1` are required for the playable
  staged UI. Never set these for production before separate rollout approval.
- Stage a cloud preview against a disposable account and measure hosted Worker
  startup, CPU and long-fight cost; local Workerd verification is not a hosted
  resource qualification. Never exercise this with actual player data before
  approval.
- Mid-fight state is held in RAM. Begin and finish write the encounter record;
  normal progress from another party is preserved in a final checkpoint when
  needed. A lost or duplicate response returns the exact existing receipt.
  A confirmed ordinary MVP payout uses the same final transaction even when
  its separate card draw finds no card.

## Tests

Unit/simulation: on Node 24, run
`node --test tests/mvp-release-{card-supply,client,isolation,fights}.test.mjs`.

Worker/browser integration uses Miniflare 4.20260730.0, installed locally for
these checks: `npm install --no-save miniflare@4.20260730.0`. Run
`RT_SOLO_NATIVE_HANDOFF=1 RT_SOLO_TEST_ROLL=win node --test tests/mvp-release-entry.test.mjs`.
For browser, run
`npx playwright test tests/browser/mvp-release-controls.spec.js --config=playwright.mvp-workerd.config.mjs`
and repeat with `RT_SOLO_FIELD=1`. If bundling the Worker separately, point
`RT_SOLO_WORKER_BUNDLE` at the ESM bundle to run the exact bytes. Tests use
disposable saves and requests; no hosted service is contacted.
