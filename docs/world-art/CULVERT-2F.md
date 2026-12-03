# Culvert Floodgate 2F (`prontera-culvert-2f`)

Review checkpoint for the second map of `task-02`. Source package:
`prt_sewb2` (native id exists; **exact-id-pending-visual-review**). The
destination already existed in the 81-map authored set; this checkpoint improves
it rather than replacing it. South Prontera, West Prontera, Izlude, the shared
renderer, navigation, actor sizes and balance are untouched.

## Result in one line

The Iron Floodgate stood **inside** the Valve Gallery hunt pocket, hiding the
monsters that pocket exists to farm. It now stands on the built-up shoulder just
outside the pocket. Floor, routes, anchors, population and balance are unchanged.

## What was inspected

| Check | Result |
| --- | --- |
| Source preview (`viewer/previews/prt_sewb2.webp`) | Raised brick quays over channels; narrow, structured floor |
| Source ZIP + SHA256 | **Not retrievable in this environment** — see "Missing source package" |
| Current 2F floor (`src/dungeon-fields.json`) | One connected component, 12,373 walkable cells, 1.7 units average walkable height vs 18.6 on the shoulders |
| Routes / entry / exit | Every route sample on floor; all three pockets and the exit reachable on foot by both party members |
| Pocket coverage | Cistern Walk 100 %, Floodgate Basin 100 %, Valve Gallery 98 % of the pocket disc on walkable floor |
| Visible ground vs collision | Mask + relief agree with the walk grid: 0 % of non-walkable cells are painted as travel surface, 98.9 % of non-walkable cells are raised, and walkable cells average 1.7 world units of height against 18.6 on the shoulders |
| Props on combat floor | **Two**: `grate` (Iron Floodgate) inside Valve Gallery, `arch` (Maintenance Arch) on the floor beside the arrival point |
| Draw footprint | The grate's sprite centre was 6.3 units from the Valve Gallery centre, and its drawn half-width is 3.9 world units, so the sprite covered the middle of the 12-unit pocket rather than only its edge |
| Player navigation art | Full-floor authored route map with every hunting pocket marked — generated from the package, not hand-drawn |
| Auto-farm (two Novices, Lv 10, 8 seeds, 300 s) | 182.3 average kills, **8/8 runs survived** |
| Auto-farm (two Novices, Lv 13, 6 seeds) | 198.3 average kills, 6/6 survived |
| Solo Lv 10 Novice | Dies after 9–18 kills; 2F's opening pack is the densest of the three culvert floors (6 monsters within 14 units of arrival vs 4 on 1F and 2 on 4F) |

The solo death is reported as an observation, not repaired: population density is
balance, and balance is out of scope for this checkpoint.

## Defects found, and what this checkpoint does

1. **Landmark on a hunt pocket (fixed).** The landmark placement rule accepted an
   anchor whenever `is_walk()` was false. On 2F the anchor fell on the notch
   between two lobes of the floor, so the Iron Floodgate was placed on the
   walkable floor inside Valve Gallery. The generator now rejects anchors that
   land on a pocket for reviewed destinations and walks outward to the first
   built-up cell instead.
2. **Landmark on the walkable floor (fixed).** The same move takes the grate off
   the floor entirely; the arrival arch is deliberately left where it is, because
   it frames the entrance and is not inside a pocket.
3. **Visible ground without the WebGL 2 mesh (flagged, not fixed).** The
   Canvas2D fallback paints the six legacy recipes and falls back to the meadow
   recipe for the other 75 destinations, so a browser without WebGL 2 sees meadow
   cottages and violet cave dressing on a brick culvert. This affects every
   expansion destination, not only 2F, and lives in the shared renderer. Fixing
   it needs an integration-owner decision: generate per-map Canvas2D recipes from
   the packages, or stop shipping a fallback that contradicts them.
4. **Existing generator drift (observed, not changed).** Re-running the shared
   generator on a clean checkout already rewrites ten *other* destinations'
   layout files without this checkpoint: `abyss-sanctum`, `biolabs-1f`,
   `clock-belfry`, `geffen-cellar`, `juno-gorge`, `magma-2f`, `mjolnir-dead-pit`,
   `orc-outpost`, `rachel-nave` and `turtle-island` differ in their hunt
   `kind`/`encounterCandidates` lists (e.g. `clock-belfry`'s second and third
   pockets). None of those files is touched here; the committed art is the source
   of truth until the drift is reviewed.
5. **Landmark landform mismatch (flagged, not fixed).** The "North Intake Sluice"
   and "Iron Floodgate" props are the aqueduct pieces the package carries; the
   native source's raised quay-over-channel topography is not reproduced by the
   package relief. Matching it is a terrain-authoring change to the shared
   generator, not a per-map edit.

## Shared-system needs (flagged, not changed)

- **Navigation is verified, not changed.** `tests/dungeons.test.js` already walks
  both pockets and casts retreat from any floor for every non-boss expansion map,
  and this checkpoint re-walked every pocket plus the exit for both party members.
  No navigation change was required.
- **Canvas2D fallback art** (defect 3 above) is the only shared-system change this
  map would benefit from.

## Missing source package

The assigned region archive is `Ragna-Tactics-prontera.zip` from release
`map-sources-v2` in `kingz117711/Rag-Map`:

- expected size 48,414,286 bytes
- expected SHA256 `7219e76164c3300b2a51da5ba845db714ed794d1e531003c39ad07ea755e42b8`
  (from `catalog/package-index.json`)

This environment allows `github.com`, `codeload.github.com`, `api.github.com`,
`registry.npmjs.org`, `pypi.org` and `files.pythonhosted.org` only. The release
asset redirects to `objects.githubusercontent.com` /
`release-assets.githubusercontent.com`, which is outside that allowlist, so the
archive and its SHA256 could not be downloaded or verified. Absent files are
`source-assets/prt_sewb2/` (`package.json`, `native-manifest.json`,
`objects.json`, cached minimap), the native geometry/navigation payloads, the
portable lossless textures and the original hashed source payloads.

What this checkpoint therefore **does not** claim:

- the package has not passed `scripts/verify_assets.py` here;
- no native geometry, texture or hash was imported;
- no source geometry/navigation payload was inspected;
- "exact" source matching remains unverified — only the metadata and geometry
  preview published in the repository were reviewed.

The map remains on its authored package. Nothing is presented as a completed
native import.

## Changes

| File | Change |
| --- | --- |
| `tools/world-art/build-overhaul-worlds.py` | `LANDMARK_CLEAR_OF_HUNTS` gate + pocket-aware landmark placement; output for the other 80 destinations is unchanged |
| `public/assets/world-art/prontera-culvert-2f/layout.json` | Iron Floodgate landmark/prop moved to the shoulder (78.6, −45.88) |
| `public/assets/world-art/prontera-culvert-2f/surface.json` | Same move in the scenery object list |
| `public/assets/world-art/prontera-culvert-2f/preview.webp` | Regenerated atlas card |
| `tests/map-geometry.test.js` | Two regression tests: focal landmarks off reviewed pockets, and outside them by drawn footprint |
| `docs/world-art/CULVERT-2F.md` | This checkpoint |

## Verification

| Command | Result |
| --- | --- |
| `npm run check` | 38 modules |
| `npm test` | 464/464 (462 before the two new regression tests) |
| `npm run assets:verify` | All stages pass, including 81 connected floors |
| `npm run build` | Built |
| `npm run smoke` (dev server) | 29/29 |
| `npm run test:build` | **Not run** — needs a Playwright browser; the browser CDN is blocked here |
| `npm run test:browser` | **Not run** — same reason |
| Regression test against the previous art | Fails on the old layout, passes on the new one |

Gameplay evidence lives under `artifacts/culvert-2f/` (ignored by Git):
`autofarm-prontera-culvert*.json` and `autofarm-2f-lv13.json` (auto-farm runs),
`after-solo.json` (solo observation), `before-map.png` / `after-map.png` and
`valve-gallery-before-after.png` / `after-valve-gallery-closeup.png` (registered
overviews), `after-valve-gallery.png` (the game's production renderer on its
Canvas2D path) and `before-game.png` (the same renderer before the change). All frame images are composited from the
authored package art, the game's production actor sprites and the real
simulation, because this environment has no WebGL 2 and no browser. They are
labelled as composites, not GPU captures; a desktop and phone gameplay capture
still has to be taken on a machine with a browser.

## Next for this map

1. Confirm the archive digest when the release assets are reachable and run
   `scripts/verify_assets.py`, then re-review the source geometry.
2. Owner review of the scale/visibility gate for 2F (buildings and trees) at
   fixed gameplay zoom, on a machine with a browser.
3. Decide the Canvas2D-fallback question above; it blocks an honest
   non-WebGL presentation for all 75 authored destinations.
4. Only then start Culvert Deep Drain 4F.
