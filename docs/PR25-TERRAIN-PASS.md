# PR 25 terrain pass — what I changed, and how it relates to `ed8d051`

This document is the answer to three questions, kept separate on purpose:

1. [What was already in `ed8d051`](#1-what-was-already-in-ed8d051-the-other-agent-s-update)
2. [What I changed on top of it](#2-what-i-changed)
3. [What is still open](#3-what-is-still-open)

Everything below was measured on this branch, against `ed8d051` as the base.

---

## 1. What was already in `ed8d051` (the other agent's update)

I did not write any of this; it was in the branch when I picked it up.

| Area | `ed8d051` |
| --- | --- |
| Map scale | Every one of the 81 maps has **2× width and height** versus `tools/world-art/pr25-map-baseline.json`. Verified by `tools/world-art/check.mjs` against live `MAPS[id].bounds`. |
| Route generation | `tools/world-art/regional-topology.py` builds a per-theme network: branching seams for mines, drainage galleries for culverts, offset decks for shipwrecks, processional wings for temples. Replaces the old ring/grid/rotunda templates. |
| Connectivity | Every floor is proven reachable from its arrival portal to its hunt districts; same generated coordinates drive movement, terrain, sprite roots and minimap registration. |
| Save migration | `geometryVersion: 2` snaps stale characters, home points and pending destinations onto connected ground once. |
| Recall | Manual and safety retreat both teleport instantly, with a `butterflyWing` effect. `docs/PR25-COMPLETION.md` states explicitly that this is **not** the native RO teleport animation. |
| Navigation | Region → theme → three-destination groups in the sidebar, World Atlas and the deployment modal. |
| Evidence | Review captures in `docs/world-art/pr25/`. |

So the *scale* requirement and the *distinct layout* requirement were structurally
satisfied before I started. What was not satisfied was the part the user could see:
the maps still looked like a flat plate with a fence around it.

## 2. What I changed

### 2.1 The map panel blinked — fixed (`src/app.js`, `src/styles/hud.css`)

The sidebar repainted its whole branch every 500 ms UI tick, which wiped the open
theme group and repainted the popover. It read as a blink while browsing.

- `renderMapNavigation()` now builds the region rail and the theme branch **once**
  per signature (`region + destination list + current map`) and afterwards only
  patches the strings that can actually change (`navStates` map of
  `current|status` per map, status text, arrow glyph, `holds-current` dot).
- Opening a tab is a **local DOM edit** (`bindMapNav` → `paintBranch`), not a
  re-render, with a 0.17 s staggered reveal (`map-branch-reveal`), guarded by
  `prefers-reduced-motion`.
- Arrow keys move between theme tabs.
- No `<details>` elements are used in `#map-destinations`; the branch is a
  two-column grid (theme rail + three maps) that is exactly one panel tall.

Also fixed alongside it: `sheets.css`'s `.destination-group` rules were global and
were leaking into the new markup. They are now scoped to `#deployment-form`.

### 2.2 Phone layout (`src/styles/responsive.css`)

Below 920 px the rail becomes a horizontal strip that scrolls sideways above the
map list, the branch becomes a single column, and the theme tabs drop their map
counts and chevrons so three tabs fit without a vertical scrollbar.

### 2.3 Mobs were too few for the doubled floor — fixed (`src/data.js`)

`ed8d051` doubled every map but left `count` at the authored 9–12 seeds, so a
starter meadow and a 95×79 field spawned the same head count.

```js
export const FIELD_SLOTS = 26;
export function fieldPopulation(map) {
  if (!map) return 0;
  if (map.boss) return Math.round((map.count || 7) * 1.6);
  const area = 4 * (map.bounds?.x || 20) * (map.bounds?.y || 20);
  const baseline = 4 * 32 * 26;                       // original South Prontera
  const scaled = Math.round((map.count || 9) * Math.sqrt(Math.max(0.5, area / baseline)) * 1.35);
  return Math.max((map.count || 9) + 4, Math.min(FIELD_SLOTS, scaled));
}
```

`MAPS[id].count = fieldPopulation(MAPS[id])` resolves at module load, so the sim,
the tests and the HUD all read the same number.

Measured result: **77 fields average 25.1 monsters** (was 9–12), range 8–26,
which holds density between **712 and 1817 world units² per monster**. Boss floors
scale ×1.6. The spawner never has to place more than `FIELD_SLOTS = 26`, which is
what the existing placement loop and tests were written for.

### 2.4 Terrain: the mask was a flat blurred plate — rewritten

The old `surface-mask.png` was three unrelated images: a few thin road lines in R,
a full-map checkerboard in B, and near-uniform bright A. The shader therefore had
nothing to work with and every map came out as one muddy colour.

`tools/world-art/build-overhaul-worlds.py` now composes the mask in world units:

- **Lanes** are sampled from a Catmull–Rom smoothed route spline, `path_half = 2.5`
  world units (about three character strides), with two low-frequency waves on the
  edge so a lane wanders instead of reading as a ruler line.
- **Shore** is `water_half = 6.0`, with a separate bank band so the shader's
  `g*(1-r)` bank term has a real gradient.
- **Hunt pockets are open ground.** They add a faint worn threshold
  (`worn = 0.30`), never a paved disc. The old painted discs looked like coins
  dropped on grass; this was one of the repetitive shapes.
- **Boss halls** get a small stone apron (`fill 120`) and a 7 px causeway, down
  from a full white ellipse with a 14 px road. The old apron was the white blob
  visible on Thanatos and Byalan.
- **Material slots were re-matched per biome.** Fields had cobblestone lanes —
  now they have dirt or sand. Crypts had pale limestone floors that bleached to
  white paper — Thanatos now runs a pale floor with a darker trodden lane, Glast Heim
  a slate floor with pale stone lanes. Shallow-water and wood biomes were
  re-slotted too.
- **Lighting** is composed in A with a real floor (1.0 inner, 0.80 shoulder, 0.62
  rim), a y-axis sun, dapple, and a slow ±0.05 macro wave. The shader multiplies
  by `.56 + .44*A`, so the old near-uniform A produced a flat fill; the macro wave
  is what lets a 190-unit field read as land rather than paint.
- **Tone drift** was added to the shader (`src/terrain-mesh.js`): ground blends
  30 %/20 % between three material samples on two smoothsteps, the road gets a soft
  shoulder before the full lane, and height relief shades ±5.5 %.

`relief`: walkable ground is `1.6 + undulation*(1-0.80·radial)` so open floor stays
nearly flat, water sits at `-8.5`, walls rise `3.0 + boost*(1-radial) + 17*rim^1.4`
with boost 15 for dungeons and 8.5 for fields. Mesh still spans ±extent exactly
(`check.mjs` asserts it).

### 2.5 Props: fewer, on-theme, and no more fence — rewritten

The user's three complaints on this pass were "still too many over-detailed
sprites", "some off-theme", and "repetitive designs". Each had a concrete cause:

| Symptom | Cause | Fix |
| --- | --- | --- |
| Maps were cluttered | ~500 objects per map, mostly a three-band ring at 2.6–6.2 spacing | **mean 158 objects** (was ~500; range 76–235). Treeline spacing 3.6–4.4 units, inner dressings cut. |
| "Flower fence" | Rim built from small saturated accents (`flower`, `tree_bush_bright`) every band | Understorey is now rocks, crystals, fallen columns only — no flowering props in the rim. |
| Off-theme props | `pavilion` (a floating Juno sky island) was scattered as a tree on Sunken Ship; `ship`, `darktower`, `pyramid`, `sphinx`, `volcano`, `glacier` likewise | `SCENERY_BANNED` set: whole set-pieces may only appear as the single landmark, never as scenery. |
| One species, hundreds of copies | Profiles repeated one or two props at rim scale | `clean_profile()` de-duplicates every `trees`/`accents`/`rim` list, and `BIOME_VARIETY` gives each biome a supporting cast that belongs to it. |
| Floating props in the sky | The card's rotated plate used its own "nice" size while props used a different projection | Plate size is now derived from the same `P(x,y)` projection, and the frame behind it is filled with blurred distant country. |
| Straight hedge | Perimeter walked at a fixed radius, so it collapsed to the rectangle's corners in a straight run | Perimeter is walked **per side** with a wobbling offset and a density that swells and thins; plus a taller second rank so the horizon closes. |

### 2.6 Atlas cards were floor plans floating in a void — rewritten

`render_card()` no longer resizes the mask to 700×390 and stamps it down. It:

- grows the plate so the play diamond **overflows** the card (a card shows the
  place, not a plot on a surveyor's mat),
- samples the real material tiles at the shader's **texel density** (~26 tiles per
  map) instead of one stretched tile, tinted toward each biome's `CARD_TINT`,
- composites a hillshade, drift shadows, contact shadows under every prop, a soft
  key light, and a faint corner haze,
- draws props back-to-front from `props.json` with their anchors, in the same
  projection.

All 81 previews were rebuilt together (≈3 min 10 s), so the atlas is internally
consistent for the first time in this PR. Reference-size cards for the handoff
protocol spots are in `docs/world-art/terrain-pass/`.

### 2.7 Numbers

| | before (`ed8d051`) | now |
| --- | --- | --- |
| Field monsters | 9–12 | **25.1 avg**, 8–26 |
| Objects per map | ~500 | **158 mean** (76–235) |
| Atlas cards consistent | 3 / 81 | **81 / 81** |
| Field lanes | cobblestone | dirt / sand / boardwalk per biome |
| Tests | 311 | **311 pass, 0 fail** |
| `assets:verify` / `check.mjs` / `build` | pass | **pass** |

## 3. What is still open

- **Browser evidence is still not possible in this sandbox.** Playwright's Chromium
  download fails and no system browser is installed, so I could not capture the
  11 % / 14 % / 13 % / 24 % protocol framings or the phone navigation. The cards
  above are the offline renderer; the live 3D view is rendered by the same mask
  and materials (I re-implemented the shader blend in NumPy to check it). This
  needs one pass on a machine with a browser before the PR is signed off.
- **The native RO teleport animation is still not reproduced.** `ed8d051` ships a
  custom `butterflyWing` flourish and says so. Matching RO frame-for-frame needs
  the original STR effect frames and a renderer path — not something to fake.
- **Handoff protocol runs** (fresh guild → South Prontera; progressed guild →
  Sunken Ship / Glast Heim / Thanatos / Biolabs 3F; two groups + a retreat) are
  scripted in the sim but the timing, route-problem and reward-pacing records have
  not been filled in.
- **Phone layout** is written and passes `npm run check`, but has never been seen
  rendered.

## Reproduction

```bash
python3 tools/world-art/build-overhaul-worlds.py     # 81 packages + dungeon-fields
node tools/world-art/check.mjs                      # asset gates
npm test                                            # 311
npm run check && npm run assets:verify && npm run build
```
