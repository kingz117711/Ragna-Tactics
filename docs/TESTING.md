# Development and testing

## Setup and preview

Node.js 22+, Python 3.9+ with Pillow for asset verification, and a current browser.

```sh
npm ci
npm start
```

`npm run assets:verify` imports Pillow; install it into the Python environment used
by the scripts (`python3 -m pip install Pillow`). Preview: `http://localhost:5173`;
`PORT` can override the default. One browser tab
owns the guild; close it before opening the same guild in another tab. Runtime
does not require installing packages; `npm ci` installs browser-test tooling.

## Required checks

```sh
npm run check
npm test
npm run assets:verify
npm run build
```

Check validates syntax/module imports. Unit tests execute the actual simulation
and persistence modules, including two-to-five roster gates, Novice advancement,
all six jobs, role-specific tactics, bounded settings validation, party leadership
and failover, concurrent maps, party EXP, equipment transfers, retreat/defeat,
boss rewards, deterministic results, exact offline/live parity, four-hour cap,
legacy tactics defaults, corrupt-save recovery, and invalid import rejection.

Asset verification is offline. It checks all 192 original subset files against pinned
hashes/lengths and checks the derived runtime index against original catalogs.
Build emits only runtime files/assets and credits in `dist/`, excluding repo
metadata, test tools, secrets, and development documentation.

## Browser checks

```sh
npx playwright install chromium
npm run test:browser
npm run test:build
```

Linux CI may need `npx playwright install --with-deps chromium` instead. The runner
starts this checkout on its own port (5183 by default, configurable with TEST_PORT). When the
download is unavailable (offline or blocked), point `PLAYWRIGHT_CHROMIUM_PATH` at any installed
Chromium executable — `test:browser` and `test:build` both honour it.

Scenarios cover fresh deployment/parties/camera switching/orders/reload, job changes
and boss deployment, per-character tactics and party leadership, the world overview,
region-branching navigation, both World Gate activation paths, the South Prontera-only
first-expedition coach, immediate manual and safety retreats, a 390px viewport,
cross-tab writer protection, third-character recruitment, a six-hour absence capped
at four hours, hidden-tab checkpoint retention, and mobile camp/additive-selection
controls. Data tests also verify all 81 atlas maps resolve a complete ground/fog
palette. Tests construct their own save fixtures in isolated browser contexts. There
are no production cheat buttons or global state hooks.

South Prontera scenarios: two hunting areas kept across a map switch, a guild reload
that checks areas, radii, maps and kills, minimap navigation with Find, the phone
details sheet, and no page scrolling at 1366×768, 1440×900 and 390×844.
Playwright test timeouts use `test.setTimeout()` inside the test body. The options
object form is ignored.

Screenshots: `artifacts/viewport-1366x768.png`, `viewport-1440x900.png`,
`viewport-390x844.png`, and `artifacts/foundation-desktop.png`, `foundation-boss.png`,
`foundation-mobile.png`, and `world-overview.png`. The 2026-11-30 map review captures
the requested South Prontera 11%, Payon Forest 14%, Sograt 13%, Byalan Dungeon 24%,
72% combat view, phone destination sheet and gate opening, plus six-map Fit and 72%
gameplay sweeps (`artifacts/visual-review/sweep-*-fit.png` and
`sweep-*-gameplay-72.png`). These artifacts are ignored by git. See
[`MAP-VISUAL-PASS.md`](MAP-VISUAL-PASS.md) for the comparison notes and reference
stills. The [CI template](ci/README.md) uploads configured screenshots when enabled.
A skipped run is not a pass.

`test:build` serves the actual exported `dist/` folder on an ephemeral loopback
port and checks a fresh browser boot, asset requests, two Novices, and runtime
errors. It also verifies the output contains only the intended public files.

The checked browser is desktop Chromium with a narrow viewport scenario, not
physical-device or full multi-browser verification. The source has responsive and
touch controls, but do not claim device coverage without testing those devices.

## Manual gameplay gate

1. Start fresh (export your existing save first). Deploy two Novices together.
2. Open region branches, switch to Payon/Sograt/Byalan, and return to South Prontera.
   Activate the World Gate button, then click the field portal; both should open the
   Prontera destination list. Dismiss with Escape and an outside click.
3. Form/split a party. Send one to a different map. Confirm both earn progress
   while you view either map. Use Move/Hold/Farm and focus an enemy. In combat, confirm
   switching is refused and Retreat returns the selected adventurer immediately.
4. Buy Red Potions at the camp merchant (no refill). Advance each Novice at Job Lv. 10
   into different jobs. Check stats, original sprites, healing, skills and class saves.
5. Fight Baphomet, dodge a telegraph, and inspect the reward. Recruit the third
   character. Verify it starts at Novice Lv. 1.
6. Export, reload, import deliberately, and confirm assignments/equipment persist.
7. Hide the tab, return after an absence, and inspect the report. Bosses must not
   award offline victory. Close a hidden tab and reopen: away time must survive.
8. Use phone-width layout: open camp from the top ⌂ button, browse the horizontal
   region bar, scroll the destination sheet without covering the command dock, toggle
   Multi and issue Move by tap. Confirm no horizontal page overflow.

## Balance measurements

Seeded foundation measurement: a default linked duo farming South Prontera for
300 simulated seconds reached Base Lv. 7 / Novice Job Lv. 10. After returning,
recovering, choosing Swordsman/Acolyte, and buying potions, they defeated the introductory
boss within a 180-second simulated encounter without manual dodging. This demonstrates
loop viability; it is not final difficulty tuning or an end-to-end UI measurement.

## Staged roster regression checks (2026-11-29)

`npm test` includes `tests/roster.test.js`: exact 42/51 staging/live totals, 21
unplaced atlas entries with two candidate species each, generated-file freshness,
rewards/cards/affinities/basic-gear pools, bestiary placement gating, PNG texture
routing and deduplicated loading, a real 300-kill loot/save round-trip, and
First Aid self-only vs ally-healer behavior. Existing RO-art tests still require
all 46 cards to have genuine 300×400 artwork; there is no staging-art exception.

`npm run test:browser -- tests/browser/roster.spec.js` checks desktop/phone
startup requests (nine placed textures only), hidden staged book entries, party
controls in the command deck, no camp-card merchant, context-menu character
navigation and healer-only tactics. Screenshots: `artifacts/roster-1440.png` and
`artifacts/roster-390.png`. `npm run smoke` now uses current character Gear-tab
navigation and basics-only merchant rules. jsdom is a declared dev dependency.

## Latest verification — 2026-11-30

- `npm run check` — passed (27 modules); `npm test` — passed (303/303).
- `npm run assets:verify` — passed; `npm run build` and `npm run test:build` — passed.
- `npx playwright test` — passed (61/61 desktop Chromium scenarios), including six-region navigation, both World Gate paths, focus restoration, immediate retreats and the phone sheet scroll/geometry assertions.
- Completed Fit and 72% gameplay captures for six representative maps, plus the requested map zooms, combat crop, phone sheet and gate pulse. The browser capture ended with no page errors; the visual notes and Origin/RO3 comparison are in `MAP-VISUAL-PASS.md`.

The browser suite ran in headless Chromium with a temporary local binary; that helper was not added to project dependencies. This still is not physical-device or full multi-browser verification.
