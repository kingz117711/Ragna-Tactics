# Imported environment proportions

The three imported landscapes now use a 1.75x presentation scale. Trees,
buildings, bridges, ground, water level and elevation enlarge together around
their existing source anchors. The shared character/monster sprite scale stays
at 1.2; wardrobe layers, native animation timing, relative mob sizes, shadows,
attached effects and portraits are not reduced. Other 78 destinations retain
their original presentation.

## Coordinate contract

`src/map-presentation.js` owns the imported-only scale and overview rectangle.
The renderer applies it after projection and elevation, and removes it before
inverse picking. The imported WebGL terrain applies the same uniform. Scenery
anchors, baked-image offsets, dimensions and culling use that factor too.
Source buffers, images and manifests are unchanged.

Minimap images, roster markers, camera footprints, floor outlines, hunt areas,
Hold areas and telegraphs remain registered to their logical world positions.
The 2D imported fallback uses the same enlarged rectangle and scenery; it does
not add the legacy field decorations over the imported map.

Camera bounds enlarge with the landscape. Fit and manual zoom share a
map-specific minimum: 0.2 / 1.75 for imported maps, 0.2 elsewhere. Maximum zoom
stays at 1.8. At the same zoom characters have the same rendered pixel size,
while the environment is larger. Fit deliberately pulls farther back to retain
the same overview coverage, so characters appear smaller in that overview.

This is a render-only change. Gameplay bounds, positions, navigation grids,
travel time in the simulation, monster tuning, combat ranges and save schema
are unchanged. Existing saves need no additional migration. Pointer tolerances
and minimum actor click targets remain in screen pixels.

## Review and verification

`tools/capture-imported-scale.mjs` compares the merged PR #33 baseline against
this renderer at identical 72% zoom. It captures all three maps plus the
phone-width Fit view. Set `PLAYWRIGHT_CHROMIUM_PATH` to an installed Chromium
browser when the default test binary is unavailable. `SCALE_BASELINE` can select
the baseline commit (default: 19d27b8). Files go to
`artifacts/imported-scale/`, which is not source asset storage.

The captures showed taller trees and properly enlarged structures next to the
unchanged actors. Their entry projections round-tripped without error, and all
six before/after captures reported no JavaScript or WebGL errors. The source
assets still verify against the existing 33-file manifest: no extra texture
downloads or asset re-encoding are introduced by this change.

Tests cover scenery draw bounds and source rectangles, ground anchors, minimap
and screen inverse picking, authored-map isolation, native floor-safe routes,
save compatibility and deterministic simulation. Existing input/minimap
fixtures now use the live projected surface rather than assume the old flat
22/11 projection. The concurrent-farming UI fixture gives its Novices Base
level 5 before testing the level 4-8 Payon field; it still checks actual kills,
independent farming areas, separate maps and saved reloads.

Existing limitations remain: source model images are fixed-camera bakes, static
water and original client animations/shaders are not reproduced, and magnifying
an existing bake cannot add source detail. No extra map areas or asset-hosting
migration are included.

## Final results

- Syntax/import check: 33 modules passed.
- Unit suite: 401/401 passed, no skips.
- Full desktop Chromium browser suite: 84/84 passed (installed Edge, two workers).
- All asset checks passed, including the unchanged 33 imported asset hashes.
- Production build and built-site startup passed without failed requests or runtime errors.
- jsdom smoke: 18/18 passed.
- All three maps reviewed before/after at identical 72% zoom, plus phone Fit.

Windows verification used workspace-local npm/Pillow dependencies, Python UTF-8
mode and a test-only python3 command shim. The final Playwright run used the
same suite/configuration with an externally managed local server to ensure
Windows server cleanup. No such helpers are shipped with the game.

GitHub connector writes still returned 403 and the sandbox could not use the
user's desktop Git credentials. The branch is prepared locally for publication
from the user's authenticated PowerShell; no PR or deployment is claimed here.
