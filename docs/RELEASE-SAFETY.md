# Release safety

The **Ragna Tactics release safety** workflow runs on pull requests and
merge-queue candidates. Do not use a path filter for it: a content change,
renamed script or regenerated file can break a route far from the diff.

- The required unit/simulation smoke covers game rules, data, save migration
  and combat. Keep running the full `npm test` suite separately; the initial
  production baseline already has failures outside this gate, so a passing
  smoke must not be described as a clean full-suite run.
- The real production build boots from exported files, with its release marker,
  no initial runtime exceptions or missing requests, and the starter roster.
  It also verifies first-frame canvas sizing without ResizeObserver in desktop
  Chromium and phone-size WebKit, so a Chromium viewport alone is not the
  only mobile release signal.
- The browser smoke walks through the **visible main menu** at desktop and phone
  sizes: Bag opens inventory controls; World opens the current Atlas and
  search; Tavern opens Wardrobe, shows actual accessories in all four slots,
  applies a look, and retains it after reload. A separate signed-in journey
  changes a promoted adventurer's hairstyle and verifies the stored accessory
  after Save & leave. The unit contracts cover the save protocol, replay,
  combat, and skill-training rules.
  Fixtures run locally, not on production accounts.
- A passing smoke is not visual approval for each asset. When a feature has
  job, body, device or save-version variants, add regression assertions for
  the entire supported set. For Wardrobe, keep an explicit roster/slot fit
  contract; do not replace it with a count of visible tabs on one class.

## Tavern roster (2026-12-12)

- Deploy the Cloudflare Worker **before** or together with the client build.
  The client refuses Tavern store/recall/dismiss and blocks cloud sync of a
  v2 save until `/auth/me` advertises `tavernProtocol`, so an old Worker
  degrades to a reload prompt rather than data loss.
- `tests/tavern-cloud.test.js` proves the row contract: `rt-card-vT:` rows are
  unreadable, unwritable and undeletable without the reader flag, never
  downgrade their marker, and are refused outright by a pre-Tavern Worker and
  a pre-Tavern local reader when `RT_PREVIOUS_ROOT` points at one.
- `tests/tavern.test.js` covers the roster rules (store/recall/dismiss guards,
  party-leader handoff, returned gear, identity, v1/v2 shape refusal and wire units).
- Use `tests/tavern-cloud-compat.test.js` and both Tavern Workerd fixtures to cover ordinary and protected generations. See [Tavern roster release gate](TAVERN-ROSTER-RELEASE.md).

## Enforce before the next release

The repository owner must require the **Ragna Tactics release safety** status
check on the production branch (`codex/foundation`) in GitHub branch protection
or a ruleset. Require pull requests, require an up-to-date branch (or merge
queue), and check that direct pushes and bypasses are limited. Adding the
workflow alone does not enforce this. Do not deploy a branch built from a
different commit than the one reviewed. Confirm in the deployment preview:
Bag, World Atlas, and Wardrobe, one gameplay action, and a reload with a
disposable account. If a deployed release fails those checks, restore the last
known-good build artifact; never restore over newer player saves.

To reproduce locally on Node 22+:

```sh
npm ci
npx playwright install chromium webkit
node scripts/release-safety.mjs unit
npm run build
npm run test:build
PLAYWRIGHT_BUILD_BROWSER=webkit npm run test:build
node scripts/release-safety.mjs browser
```

The static verifier defaults to Chromium (as CI does). To verify the same
export in WebKit, install that Playwright engine, then run
`PLAYWRIGHT_BUILD_BROWSER=webkit npm run test:build`. A custom local executable
can be selected with `PLAYWRIGHT_BUILD_EXECUTABLE_PATH`. Keep browser errors
visible; the original production export failed the no-observer check with a
first-frame renderer error. This is now covered in CI, not suppressed.
