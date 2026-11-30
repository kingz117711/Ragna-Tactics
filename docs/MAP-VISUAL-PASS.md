# Map visual pass — modern Ragnarok field rendering

This document records how the six representative field/biome families are
painted, why each pass exists, and the rendering rules that keep Ragna Tactics'
81-destination atlas looking like distinct Ragnarok locations instead of
procedural noise. It is the reference for anyone changing the terrain renderer.

**Ragnarok Origin and Ragnarok Online 3 are visual references, not renderers to copy.**
Their published screenshots show fully modeled 3D characters and environments with
busy MMO presentation. Ragna Tactics keeps its original pixel sprites, fixed-angle
isometric terrain and compact tactical command HUD. This pass borrows only the
readable landmarks, layered environment depth and clear biome separation; it does
not convert the game to 3D or replace its tactical interface. Three complaints
drove the terrain work: textures overlapping, no solid "box" feel, and visible
transitions.

## Where the art lives

Rendering is layered: `src/terrain.js` paints ground/scenery recipes,
`src/terrain-mesh.js` supplies the relief-aware surface, `src/world-art.js` selects
field packages and props, and `src/renderer.js` composites the scene and picking.
`src/data.js` stays gameplay-only. The six core palettes are selected directly by
the original map IDs in `MAP_BIOME`; expanded atlas themes use
`BIOME_PALETTE_ALIAS` for the shared ground wash and fog while their own
material/prop recipes retain their visual identity:

| Map | Biome key | Reads as |
| --- | --- | --- |
| `meadow` (South Prontera) | `prontera` | olive grass, warm dirt roads, round trees |
| `forest` (Payon Forest) | `payon` | deep green, red-brown trails, bamboo |
| `payon` (Payon Cave) | `cave` | violet slate, cobbled walkway, crystals |
| `morroc` (Sograt Desert) | `sograt` | cream sand, palms, ochre ruin |
| `arena` (Labyrinth Forest) | `labyrinth` | mossy paving, standing stones |
| `lair` (Phreeoni) | `dune` | dark sand, ruins, bones |

Each biome carries `base`/`blend`/`path`/`edge` tiles, a `grade` tint, a mottle
palette, verge/rim/gravel colours, a decal mix, and a `props` vocabulary. Each
map has a recipe in `ART` (landmarks, groves, undergrowth, water, trails,
floorAreas). Nothing about the look is hard-coded per map anywhere else.

## The seam rules

These are the invariants. Breaking any one of them reintroduces visible borders.

1. **The ground painter is a pure function of world position.** Two chunks that
   cover the same world point must produce identical pixels. Chunk canvases are
   never clipped to the chunk diamond: `renderChunk` computes the diamond's
   projected bounding box, unprojects its four corners, and paints that whole
   world rect. Neighbouring chunks overlap with identical pixels.
2. **Patterns are cached per canvas context, not per image.** A `CanvasPattern`
   belongs to the context that created it. Every chunk has its own context, so a
   shared cache silently gave neighbouring chunks different tile phases.
3. **Pattern transforms are set in user space**, via `pattern.setTransform`, so
   the tile phase is anchored to world coordinates rather than to the canvas
   origin.
4. **Ground fills are axis-aligned.** Rotating a ground pattern makes its grid
   visible inside diagonal features. Repetition is broken with organic mottle
   instead.
5. **Never clip a circular radial gradient to an ellipse.** The gradient reaches
   past the clip, which leaves a hard elliptical rim. Use `softEllipse`, which
   scales the canvas and then draws a circular gradient.
6. **Never clip a single tile fill to a shape.** Use `softTileArea`, which paints
   the tile into a buffer and multiplies it by a multi-lobe soft mask.
7. **Fog geometry is a pure function of distance outside the bounds**, so chunks
   and the wide overview agree exactly. `APRON = 74` units keeps the field
   full-screen at gameplay zoom; the ramp only starts 26 units inside the apron.

## Pass order

`paintGround` runs these in order. The order matters: colour grade has to come
*after* roads and water so they share the biome light, and rim massing has to
come *before* the wilds so the treeline layers over the lip.

1. Base ground pattern.
2. Companion tile at a different scale — the two repeats never sync.
3. A very large companion pass for broad tonal drift.
4. Large soft mottling: the airbrushed patchiness of a painted field.
5. Patchy second tile family.
5b. **Floor areas** — soft regions of a second surface (cobbled paving, dark sand).
6. Water, then bridges over it.
7. Worn roads through the field.
7b. Colour grade.
8. **Edge massing** — plateau lip, rim light, boulder ring, treeline, fog.
9. Decals, undergrowth tint, prop contact shadows.
10. Canopy light and lantern glow.

## Scene-by-scene techniques

### Roads

A road is not a stroke. In order:

1. A pale **halo** of worn ground, two wide passes at 0.13 and 0.20 alpha.
2. **Ragged clods** of the path tile stamped along both shoulders, at a wandering
   offset and a randomised radius, clipped to an ellipse each. This is what breaks
   the silhouette so the road looks trodden rather than printed.
3. A **packed core** — three passes at rising width, 0.50 / 0.62 / 0.50 alpha.

Nothing is drawn at full opacity. Grass shows through everywhere, so there is no
hard edge where the path meets the field. Paths are traced with `pathTrace`, which
walks a quadratic spline through the authored control points, so a road bends
instead of turning on hips and corners.

### Floor areas (`softTileArea`)

Ruined paving and sand patches are painted by:

1. Computing the **four transformed corners** of the region. Under the isometric
   projection the rect is rotated 45°, so two opposite corners do not describe
   its extent — using only two produces a buffer far too small and a hard rectangle.
2. Painting the tile into a buffer at full strength, with a transform of
   `translate(-left, -top) ∘ worldToDevice`.
3. Building the mask on a **separate canvas** as the union of 14 overlapping
   falloff lobes drawn with `globalCompositeOperation = 'lighter'`. Lobe radii and
   reaches are drawn from wide ranges, so the union is a ragged blob, not an
   ellipse.
4. Compositing with `destination-in`, then drawing the buffer onto the target
   **in device space** (`setTransform(1,0,0,1,0,0)`).

Applying the lobes one at a time with `destination-in` *intersects* them and the
patch disappears. That mistake is easy to reintroduce; see the comment in the
function.

### Water

Mud verge → bank stones → flat deep-colour bed → channel light gradient → ripple
tile at 2.6× scale (which hides its repeat) → pale wet band above the waterline →
dark seam → foam. Meadow and forest streams run 105 units past the field edge so
a stream never stops in mid-sky.

### Bridges

Bridges are **derived, not authored**. `crossings(mapId, art)` walks every
polyline in `trails` in 0.4-unit steps, tests `inWater`, and emits entry/exit
pairs. `paintBridges` then draws a deck 5.4 units longer than the span, dark deck
shadow on the water, edge wear, a pale walked centre, rails and post heads.

`trails` are **invisible guide lines** used only to find water crossings. They are
never drawn; `roadsFor` returns only authored `road` polylines. (Painting trails
as roads produced blunt path stubs in the middle of fields.)

### Plateau massing

The field is a plateau, not a slab:

- An **annulus of shadow** just outside the walkable bounds, as two even-odd
  rounded-rect fills (darkest at the lip).
- **Dashed rim light** along the lip: short seeded line segments, so the edge
  looks eroded rather than outlined.
- A **boulder ring**: 42 seeded crag/boulder props on the rim, added to the
  scenery list so they sort in depth and cast contact shadows.
- A **treeline**: a deepening shadow wash plus overlapping canopy lobes that
  thicken with distance, with a few crisp leaves on top for bite. Density is
  suppressed for the first ~3 units outside the bounds so the hunting ground keeps
  a clean rim.

### Props

`propScale(id, scale) = 0.7 * PROP_FACTOR[id] * scale`; a hero is about 1.1–1.2
world units. Contact shadows are tight — `wUnits * 0.34` wide, 0.26 alpha, gone
within about a metre. Large soft ellipses under props read as smudges on a painted
field, so they are deliberately small.

### Performance

Chunks paint roughly twice their diamond area, which is the price of seamlessness.
Painters are **rect-culled**: every pass skips work that falls outside the
requested world rect (plus a small pad), so an apron chunk paints only the band
slice it actually contains — streams, pools and bridges by flow bounding box,
edge-band cells one at a time, rim dashes, road clods and scatter points
individually. Before culling, an apron chunk swept the whole apron grid twice
and repainted every stream end-to-end (~13 000 radial gradients, 87–110 ms per
chunk); afterwards apron chunks measure 10–25 ms and belt chunks ~3 ms. Note
that `paintRim`'s original early-return never fired (it compared opposite-signed
bounds); the fixed guard must not regress. Culling must stay pixel-faithful:
painting a chunk with its true rect and with a rect covering the whole apron
produces identical output on all probe chunks — the only differences are a few
dozen anti-aliasing edge pixels (worst channel 31) that the unculled painter
also shows.

The wide-zoom overview is a **two tier** painting: a cheap tier (coarser cells,
flat blobs instead of gradients, no decals) is available on the first frame, and
the detailed tier replaces it on the next frame without ever blocking input.

## Validation

- Painter purity: paint the same world rect into two canvases whose origins sit at
  different world points, then compare shared world pixels. Maximum channel
  difference should be single digits (anti-aliasing only). A large difference means
  a seam.
- `softTileArea` in isolation: call it under a plain `setTransform(20,0,0,20,...)`
  and under the isometric projection, and check the patch is a ragged blob with a
  feathered rim in both.
- Rect-culling faithfulness: paint one chunk with its true rect and with a
  whole-apron rect, then pixel-compare — only the pre-existing anti-aliasing
  edge pixels (worst observed channel 31) may differ.
- `npm test`, `npm run check`, `python3 scripts/import_assets.py --verify`,
  `npm run build`.
- Visual sweep completed 2026-11-30 for six representative fields at Fit and 72%
  gameplay zoom, plus the requested 11–24% map views and 72% combat view. Close
  crops of the road edge, waterline, bridge and rim remain a separate terrain-art pass.

## 2026-11-30 navigation, zoom and reference review

The flat 81-destination rail is now six region controls; selecting one opens a
scrollable destination branch to its right on desktop and a viewport-bounded sheet
on phones. The World Gate at South Prontera has its own world hit target, persistent
teal portal animation and a short expanding activation pulse. Its button and canvas
hit route open the Prontera branch. Browser checks cover both activation paths,
Escape dismissal, and phone menu scrolling above the command dock. The first-
expedition coach is now limited to South Prontera so its location copy does not
float over unrelated fields.

### Requested zooms

Captured at 1440×1000, centre camera, with the requested zoom readouts. The values
below are the projected bounding box of each playable diamond, derived from its
world bounds (the painted apron makes the visible art a little larger); they are
not pixel-area or walkable-cell percentages.

| Field | Zoom | Projected playable bounds | Share of 928×792 battlefield |
| --- | ---: | ---: | ---: |
| South Prontera (`meadow`, 42×32) | 11% | ≈358×179 px | 39% wide × 23% high |
| Payon Forest (`forest`, 32×27) | 14% | ≈363×182 px | 39% wide × 23% high |
| Sograt Desert (`morroc`, 33×27) | 13% | ≈343×172 px | 37% wide × 22% high |
| Byalan Dungeon (40×32) | 24% | ≈760×380 px | 82% wide × 48% high |

The first three have similar framing at the requested zooms, while Byalan reads much
closer and nearly fills the battlefield width. South Prontera's branching crossroads
and streams, Payon's forest loop and shrine markers, Sograt's sand basin/oasis, and
Byalan's underwater pools, coral, crystals and entrance stay distinct. The original
72% combat capture makes pixel sprites, hit text and local terrain props legible;
follow or recenter on a skirmish because that crop cannot show distant exits too.

### Six-map Fit and gameplay sweep

A second pass captured each map at `renderer.fit()` and at a fixed 72% gameplay zoom,
centred on the map origin, at the same 1440×1000 desktop viewport. These fit readouts
are a separate camera mode from the requested 11–24% framing above. Fit uses the
renderer’s 1.24 crop factor to fill the battlefield; distant edges/exits need a pan
or follow-camera at either close gameplay zoom.

| Map | Fit zoom | Fit capture | Gameplay capture |
| --- | ---: | --- | --- |
| South Prontera | 32% | `sweep-south-prontera-fit.png` | `sweep-south-prontera-gameplay-72.png` |
| Payon Forest | 39% | `sweep-payon-forest-fit.png` | `sweep-payon-forest-gameplay-72.png` |
| Sograt Desert | 39% | `sweep-sograt-desert-fit.png` | `sweep-sograt-desert-gameplay-72.png` |
| Byalan Dungeon | 33% | `sweep-byalan-dungeon-fit.png` | `sweep-byalan-dungeon-gameplay-72.png` |
| Glast Heim Chivalry 2F | 33% | `sweep-glast-heim-fit.png` | `sweep-glast-heim-gameplay-72.png` |
| Mjolnir Dead Pit | 33% | `sweep-mjolnir-dead-pit-fit.png` | `sweep-mjolnir-dead-pit-gameplay-72.png` |

At Fit, landmarks and field silhouettes remain legible across all six: Prontera’s
crossroads/gate, Payon’s loop/torii, Sograt’s oasis and palms, Byalan’s tidal pools
and coral, Glast Heim’s chivalry nave and memorial spires, and Mjolnir’s rail bed,
mine supports and crystals. At 72%, the authored pixel sprites and local material
textures read clearly, while far map edges are intentionally outside the camera.
The six-map pass exposed unmapped expanded-theme palette tags that could leave the
fog colour undefined; `BIOME_PALETTE_ALIAS` now resolves every atlas map, backed by
a data regression. The final sweep completed with no browser page errors.

### Direct visual comparison with Origin and RO3

The review used actual published reference stills—not just text descriptions—and
compared their scene rendering and UI against the local Fit and gameplay captures.

| Reference | Stills reviewed | Visual contrast and design decision |
| --- | --- | --- |
| Ragnarok Origin | [Prontera/town still](https://www.siliconera.com/wp-content/uploads/2020/03/Ragnarok-Origin-Screenshots-01.jpg), [combat still](https://www.siliconera.com/wp-content/uploads/2020/03/Ragnarok-Origin-Screenshots-06.jpg); [Siliconera screenshot article](https://www.siliconera.com/ragnarok-origin-screenshots-give-players-a-glimpse-of-a-new-take-on-the-classic-mmorpg/) | Fully modeled 3D characters and town/field spaces, with a mobile-oriented, information-dense HUD. Ragna Tactics keeps its crisp pixel characters and fixed-angle terrain; it takes the landmark clarity, not the 3D camera or denser mobile overlay. |
| Ragnarok Online 3 | [Prontera crowd still](https://onemoregame.ph/wp-content/uploads/2025/08/ragnarok-online-3-screenshot-1.jpg), [dungeon still](https://onemoregame.ph/wp-content/uploads/2025/08/ragnarok-online-3-screenshot-4.jpg); [One More Game screenshot article](https://onemoregame.ph/2025/08/ragnarok-online-3-reveals-gameplay-trailer/) | The 3D city/dungeon frames use detailed architecture, many modeled characters, bright volumetric-looking effects and a dense MMO presentation. Ragna Tactics instead keeps terrain and sprites as separate pixel-art layers, reserving the center for tactical map reading and the command deck for explicit Move/Hold/Farm/Retreat actions. |
| Ragna Tactics | [South Prontera Fit](../artifacts/visual-review/sweep-south-prontera-fit.png), [Payon Forest Fit](../artifacts/visual-review/sweep-payon-forest-fit.png), [Byalan at 72%](../artifacts/visual-review/sweep-byalan-dungeon-gameplay-72.png), [combat at 72%](../artifacts/visual-review/combat-zoom-72.png) | A smaller party-management battlefield with a deliberately compact tactical HUD, clear region navigation, and pixel-sprite units over textured isometric fields. The comparison informed readable landmarks, biome contrast, and the World Gate/region-navigation affordance without replacing that identity. |

The direct comparison is qualitative, not a matched-resolution or matched-camera
benchmark. The main 2026-11-30 captures—including the requested `south-prontera-11.png`,
`payon-forest-14.png`, `sograt-desert-13.png`, `byalan-dungeon-24.png`,
`combat-zoom-72.png`, phone navigation, gate opening, and all 12 sweep images—are
local review artifacts in `artifacts/visual-review/`, ignored by git. Reference
images remain linked at their source; none were copied into the repository.

## Known gaps

- Tree and hero scale still need a pass; some props read large next to monsters.
- The minimap overlay styling is unthemed compared with the field.
- Only meadow, forest and payon have derived water crossings, because only they
  have streams.
