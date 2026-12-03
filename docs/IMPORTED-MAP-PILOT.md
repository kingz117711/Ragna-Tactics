# Imported three-map pilot

The owner's RagnaGO export now supplies the live geometry for South Prontera
(`meadow` / `prt_fild08`), Payon Forest (`forest` / `pay_fild01`) and Prontera
Culvert (`prontera-culvert` / `prt_sewb1`). The remaining 78 destinations keep
their authored packages. This work does not enable staged monsters or change
levels, rewards, job rules, population tuning or the four-hour offline cap.

## Source and conversion

`scripts/import_ragnago_maps.py <owner-export.zip>` verifies all 43 source
payloads before converting them. It decodes raw DEFLATE and the RGT1/BC7
textures with Pillow's DDS decoder. Runtime ground/scenery images are WebP,
so BC7 GPU support is no longer required. NumPy and Pillow are build-time tools;
the browser still has no new runtime dependencies.

The source atlas V coordinate must be inverted for both terrain and model
payloads. Correcting only the models left the grass, paths and cliffs sampling
unrelated atlas tiles. Live ground now also samples the source baked-lighting
and cell-color buffers. Atlas mip levels are bounded to reduce gutter bleeding.
The source textures remain visibly tiled; no generated replacement grass is used.

Actual model triangles are baked into fixed-camera alpha sprite sheets and
placed in the same depth-sorted queue as actors. This supports foreground trees
and scenery without replacing the game's native character sprites or their
layers, directions, anchors and timings. It is not a freely rotating 3D camera.
Depth sorting is per model instance, so very large/intersecting structures can
still have ordering limits compared with a fully shared 3D depth buffer.

Each public package under `public/assets/imported-maps/<game-id>` contains
ground triangles, decoded textures, scenery sheets, heights, a registered
overview/atlas card and provenance. `tools/imported-maps/assets.json` pins the
derived files; `python scripts/verify_imported_maps.py` checks them offline and
is included in `npm run assets:verify`.

## Coordinates, movement and saves

Source X/Z positions are uniformly scaled and centred inside existing world
bounds. This preserves source proportions and destination IDs. Some margin in
the older rectangular world bounds is consequently blocked. The source height
grid drives actor feet and picking; the GPU uses the same projection and camera.
Atlas cards, minimap scenery and live world geometry share that registration.

`src/imported-map-data.json` retains native cell resolution and the largest
connected walkable component, excluding isolated source islands that would need
warps not implemented in this game. Entrance and existing encounter anchors are
snapped onto that component. Other maps keep their previous navigation.

Native routing uses deterministic A* with immutable exact start/goal caching;
cache warming cannot change live/offline paths. Nearest-floor queries search
local cell rings instead of scanning the entire grid. Supercover line tests
continue to reject corner cutting. At Fit zoom native cells may be subpixel;
pointer input corrects only nearby misses (3px mouse, 8px touch) onto walkable
floor. The simulation still validates the resulting command.

`importedMapVersion: 1` repairs old guild positions, homes, destinations and
hunting centres once. Enemy positions and homes are repaired too. Progression,
inventory, IDs, RNG and assignments remain intact. The save envelope stays v1.
Existing destination bounds and the older geometry migration remain unchanged.

## Validation and review

`tests/imported-maps.test.js` covers payload dimensions, reachable source-floor
routes, projection inversion, legacy saves, blocked moves, spawn placement and
exact live/offline parity with teams on different fields. Existing tests whose
fixtures assumed unrestricted flat ground now choose valid source-floor points.
Browser scenarios use the current command/chat tabs and the actual GPU pass.

Run the repository's full required checks. `tools/capture-imported-pilot.mjs`
starts its own server and captures Fit/combat views of all three maps plus the
phone-width meadow. Set `PLAYWRIGHT_CHROMIUM_PATH` if needed. Evidence lives in
`artifacts/imported-maps/` and is not committed as source assets.

## Remaining fidelity and scope

The source water level is represented by a static plane. Original water textures,
waves, animated model motion, original client shaders and complete original-client
lighting are not reproduced. Hunt pockets and arrival markers are this game's
authored encounters registered to the imported floor, not copied NPC scripts or
original-server spawn databases. No multiplayer/backend or balance work is added.

Only the three reviewed maps are enabled. Later source exports can extend the
same pipeline after inspecting their texture formats, connected floors and
encounter placement. Do not treat the previous 75 candidate source selections
as a completed one-to-one visual match for all 81 destinations.

## Delivery

This work was developed on `codex/imported-map-pilot` from commit
`4fc249870408f15657696f5c8a96ae4cb3fb290e`. Git push had no configured credentials,
and the connected GitHub blob-write API returned 403 (resource not accessible by
integration). No remote branch, PR, deployment or default-branch update is claimed.
A playable static build and an incremental Git bundle are the review handoff.

Imported pointer picking also handles subpixel floor cells at steep cliffs by
checking visible floor centres within a small screen tolerance when the height
inverse resolves to blocked ground. A pressed ground point is retained through
panel layout changes until release. The multi-hunt browser scenario exercises
actual clicks, concurrent field combat and reload persistence.

Verified delivery checks: syntax/import check (32 modules), 399/399 unit tests,
all asset checks including 33 imported files, production build and built-site
browser boot passed. The jsdom asset smoke passed 18/18. Gameplay captures of
all three imports reported no JavaScript errors or WebGL errors. The portable
launcher passed index, JavaScript/JSON MIME and cache header checks; the playable
ZIP passed CRC checks and its runtime modules match the committed source.

Browser regression follow-up: the full suite exercised 84 scenarios. The hunt
scenario needed a longer wait for the periodic persisted checkpoint after the
visible retreat completed; its 8-second wait could expire after a 3-second cast plus a 5-second
save cadence and browser scheduling overhead. The terrain fallback fixture now exercises an authored map, with
its overview timeout passed to expect.poll correctly. Both scenarios passed their
focused follow-up; test assertions still check actual farming, reload persistence
and no idle terrain rebuilds. See the final delivery note for full-run totals.

Final full browser run: 82 passed, 2 failed. The hunt test's old 8-second
checkpoint wait was corrected; the updated hunt plus fallback focused run passed
2/2. The other full-run failure was the existing injected-MVP participant
checkpoint assertion (5-second polling timeout), which passed its unchanged
standalone rerun 1/1. The new imported/authored GPU-switch scenario passed in the
full run. Thus every scenario has passed, but a single clean 84/84 full run is
not claimed. Final runtime changes had 399/399 unit passes with no skips.
