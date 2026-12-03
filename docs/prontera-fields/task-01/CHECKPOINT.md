# task-01 — Prontera & Izlude fields (Rag-Map handoff)

Target: South Prontera (`meadow`), West Prontera Cloverfield (`meadow-west`),
Izlude Canal Causeway (`meadow-east`). Region `prontera`, all Field, from
`kingz117711/Rag-Map` `tasks/task-01.md`.

Each map is a separate checkpoint below. Every number comes from
`node tools/check-prontera-fields.mjs meadow meadow-east meadow-west` (machine copy:
`checks.json` in this folder) or `tools/imported-maps/prontera-adaptation.json`,
both committed, so a reviewer can re-run them without a browser.

## Re-run the checks from this checkpoint

```sh
node tools/check-prontera-fields.mjs meadow               # South Prontera pilot only
node tools/check-prontera-fields.mjs meadow meadow-east meadow-west
npm test
node --test tests/prontera-fields.test.js tests/prontera-visuals.test.js
```

The 30-second combat check uses the game's fixed step and asserts the actual
elapsed simulation time. Earlier reports used 1,800 ticks at 0.1 seconds
(180 simulated seconds). Those previous kill totals are superseded.
Route checks now test entire navigation segments, not just endpoints.

### Regenerate only in a fresh disposable copy

Do not use the committed derived grids as inputs. To reproduce the original
task-01 import, start with the task-01 source code, then restore the listed
inputs from its pinned pre-adaptation base, not from the branch head:

```sh
git restore --source=d5f3b41284a4572d7a22fb2b9588a833d214b32f -- \
  src/imported-map-data.json public/assets/imported-maps/meadow/scene.json \
  public/assets/imported-maps/meadow/preview.webp
```

The tool refuses `all` if an adaptation record already exists. In the disposable
copy, move `tools/imported-maps/prontera-adaptation.json` aside before running
`python3 tools/imported-maps/adapt-prontera-fields.py all`. Do not do this in a
working copy with map changes. Run the read-only checks above after generation.

## Checkpoint 1 — `meadow` / South Prontera (`prt_fild08`, LV 1–4)

Already merged through PR #33, so this is an adaptation of the shipped pilot: the
native floor, the 574 scenery instances and the relief are kept, and no
wholesale re-export happens.

| fact | before | after |
| --- | --- | --- |
| floor cells | 89,481 | 89,501 (20 pinch cells opened, nothing removed) |
| connected components | 1 | 1 (guarded: the tool aborts on a fragment) |
| Poring Pasture anchor | cell (16,290), openness 0.447, half off the floor | cell (142,177), openness 0.992 |
| Fabre Orchard anchor | openness 0.646, 1-cell pinch | kept, 37-cell clearance disc 6 |
| Prontera Gate / arrival | on the gate road | kept: no cell with clearance ≥ 2 exists inside that district, recorded instead of moved |
| arrival → pockets | routes pinch to clearance 1 | reachable in 1 / 8 / 3 routing decisions, 0 off-floor steps |
| tall sprites over an actor anchor | 3 covering arrival or pockets | re-placed off the sightlines, listed in `movedObjects` |

Gameplay: 4 kills in 30 simulated seconds for two level-1 Novices. Packs stay
within 1.8 of their anchor; the saved run reports the measured offline settlement time.

`meadow-fit.webp`, `meadow-combat.webp`, `meadow-pocket-prontera-gate.webp` (78 % gameplay zoom
centred on the engagement): the hero, the Fabre and the nearest tree cluster are in one
frame, actor sprites at unchanged scale, nothing important behind a wall.

### Independent South Prontera review

Fixed-zoom (0.78), fixed-position browser captures compared the pre-PR base
against PR #36 at Prontera Gate and Fabre Orchard. Both rendered with 574
scenery instances and no WebGL errors. The gate views are nearly identical.
At Fabre Orchard the Poring is more visible in the adapted scene, but moving
the foreground scenery leaves a conspicuous break in the stone wall. Visual
approval is pending. Prefer preserving wall continuity and addressing
visibility by moving the encounter slightly inland or fading foreground art
rather than enlarging buildings or trees. The staged comparison uses
identical sprite positions and is not a gameplay recording.

With the same seed and two fresh Novices, both the pre-PR base and the
adapted South Prontera had their first kill at 2.2 seconds and had 4 kills
after 30 seconds. This is one deterministic scenario, not a balance guarantee.

To reproduce the staged captures with two local checkouts:

```sh
PLAYWRIGHT_CHROMIUM_PATH=/path/to/chromium node tools/capture-meadow-comparison.mjs /path/to/pre-pr-checkout
```

Not done on purpose: no disc-filling of the walk grid. Opening terrain around each
anchor did raise the openness report to 0.60–0.99 everywhere, but it also re-shaped
the connected floor the whole economy walks on — 30-minute offline settlement went
from ~3 s to ~150 s and its kill throughput dropped 56 %, and packs started
following a snapped roam target across the map. Play data is registered onto
ground the source already left broad instead, and the metric is reported honestly
(the gate pocket stays at 0.317 openness / 0 clearance in a 3×3 sense because the
native road is walled on both sides).

## Checkpoint 2 — `meadow-east` / Izlude Canal Causeway (authored variant `prt_fild08e`)

A new destination sharing the reviewed `prt_fild08` package, cropped to the east
canal section: window `x[199,400) y[64,336)`, 201 × 272 cells at 0.32, re-centred
origin. It is **not** a native map code — `prt_fild08e` is registered as
`variantCode`, `roCode` for the destination, and the provenance says so; `MAPS.id`
stays `meadow-east`.

| fact | value |
| --- | --- |
| floor cells | 35,255 (35,225 retained + 30 pinch cells), one component |
| excluded source components | one stray 25-cell island, listed in `provenance.json` |
| scenery | 140 of the parent's 574 instances kept, 118 re-snapped onto retained floor, 2 re-placed off sightlines |
| roads | 2 source route polylines carried into the new frame |
| arrival | cell (24,18) on the carried causeway road, clearance 5 |
| Causeway Post | openness 0.998, clearance 9, 31 cells from the camp |
| Canal Bank | openness 0.729, clearance 9; 217 native water cells within reach |
| Spore Terrace | openness 0.938, clearance 3; densest baked tree cluster in the window |
| navigation | every pocket reached, 0 off-floor steps, no stalls |
| combat | 1 kill in 30 simulated seconds for two Lv1 Novices (this is the LV 3–6 band), drift 1.8, 30-min offline in ~1.0 s |

Distinct from `meadow`, not a copy: different frame (201×272 vs 400×400), different
ground (the canal water is native to this quadrant: 5,982 cells), different pockets,
different roads, its own species/level band, and a zone set that does not overlap
South Prontera's.

`meadow-east-fit.webp`, `meadow-east-combat.webp`, `meadow-east-pocket-causeway-post.webp`
and `meadow-east-phone.webp` are the live captures.

### Recorded gap — no crossing landmark

The brief names this section after a causeway. Measured on the retained geometry, the
carried gate-road polyline reaches the water line (separation 0 cells) but leaves **no
walkable cell inside it**, and the crop contains no bridge or causeway model. So no
crossing structure is claimed anywhere in the derived data; the pockets are named for
ground the window actually has (`Causeway Post`, `Canal Bank`, `Spore Terrace`), and
`provenance.json` carries the measurement. The rendered landmarks use the names above. The legacy atlas title and description were left unchanged in this map-only release. A genuinely bridged section would need `prt_fild` sources that are
not in the committed package.

## Checkpoint 3 — `meadow-west` / West Prontera Cloverfield (`prt_fild07`, LV 2–5)

`meadow-west` **is a live, registered, playable field** — it is not blocked and
something was shipped. An earlier note on this branch claimed "blocked, nothing
shipped / metadata-only"; that was wrong and is corrected here. The map has shipped
on `codex/foundation` for a while through the pre-existing **authored world-art**
pipeline, which is a different path from the `imported-maps/` client-import pipeline
used for `meadow` and `meadow-east`:

* `src/overhaul-content.js` registers it (`roCode prt_fild07`, `rocker, pupa,
  lunatic`, LV 2–5, `subtitle: Clover Crossroads · Rocker Terrace · Chrysalis Dell`);
* `public/assets/world-art/meadow-west/` carries the authored scene (`layout.json`,
  `surface.json`, `surface-mask.png`, `preview.webp`) with `roCode prt_fild07`;
* `src/dungeon-fields.json` carries its play geometry (bounds 80 × 64 cells, deploy,
  3 routes, 3 hunt zones), and `scripts/build-dungeon-fields.mjs --check` validates it
  like the other 81 fields.

What is genuinely unreachable is only the **native `prt_fild07` client payload
bytes**: the `map-sources-v2` release asset bodies (`objects.githubusercontent.com`,
`release-assets.githubusercontent.com`) sit outside the sandbox allowlist, so
`scripts/import_ragnago_maps.py` — which needs the prontera ZIP to run — has no input
here. Rag-Map's own record agrees the assets are *verified but not integrated*
(`catalog/export-summary.json`: `prt_fild07`, 15 payloads, 715 instances, 74,716
walkable). So the map ships as **authored world-art**, not as an exact-source client
import; no fake native ID is attached and no unverified byte is fabricated.

| fact | value |
| --- | --- |
| geometry | authored world-art (`public/assets/world-art/meadow-west/`), 161 × 129 cells |
| floor cells | 17,870, one connected component |
| arrival clearance | 3 units |
| Clover Crossroads | openness 1.000, clearance 3 |
| Rocker Terrace | openness 1.000, clearance 3 |
| Chrysalis Dell | openness 0.959, clearance 3 |
| navigation | every pocket reached from arrival, 0 off-floor steps, no stalls |
| combat | 1 kill in 30 simulated seconds for two Lv1 Novices, packs drift 1.8, 30-min offline in ~5.1 s |

### Visibility fix on this branch

A sightline pass over the authored props found one real defect: an `oak` at
(16.6, 64.7), 19.3 depth units in front of the **Chrysalis Dell** hunting anchor,
covered the actor's screen cell. It was re-placed to the nearest blocked cell that
clears every anchor — (18.0, 65.0) — with its height unchanged. This is a single
per-map prop move, not a global scale change: no renderer, camera, actor-scale or
blanket multiplier edit is involved. `scripts/verify_world_art_sightlines.py` now
reproduces the renderer's iso projection + prop width and fails if any tall prop
covers an anchor, and it can be run with `python3 scripts/verify_world_art_sightlines.py`.

`meadow-west-fit.webp`, `meadow-west-combat.webp`,
`meadow-west-pocket-clover-crossroads.webp` are the live captures (captured with the
same headless browser run as the other two fields, `glError 0`, no page errors).

### To finish it as an exact-source import (optional, not required to ship)

Fetch `Ragna-Tactics-prontera.zip` from the `map-sources-v2` release, verify it against
`SHA256SUMS.txt`, then run `scripts/import_ragnago_maps.py` for `prt_fild07` and add an
`adaptMeadowWest` mode beside the existing ones. That would replace the authored
floor with the exact client ground; the map already ships and plays without it.

## Manifest / provenance state

`tools/imported-maps/assets.json` pins 43 files across 4 pilot maps and
`npm run assets:verify` passes offline: "Verified 43 imported assets across 4 pilot
maps." Because the release archive is unreachable, `prontera-adaptation.json` chains
each derived map to the committed owner export record
(`RagnaGo-map-export-20261202-151321.zip`, `sha256 a64e85c6…`, 14 verified files) and
`prontera-fields.json` states that the archive checksum could not be recomputed here.
Nothing under `source-assets/`, no release ZIP and no client archive is committed.

## Map-only release

The release retains the current foundation versions of the shared simulation
and map registry. It does not include the earlier PR's global wander change
or its Izlude spawn-count retuning. The newer foundation passes this map
fixture without either change: all nine routes stay on the floor, maximum
idle pack drift is 1.8, and every map records a kill within 30 seconds. The
checked-in results here are from the map-only candidate.

## PR #36 visual pass

The player-to-monster sprite ratio, camera, walk grids and combat rules were
not rescaled. This pass adjusts the **environment relative to the sprites**
and is deliberately limited to the three assigned maps. Source asset records
remain intact.

| Map | Treatment |
| --- | --- |
| South Prontera | 131 of 448 tagged broadleaf trees hidden in denser groups; three existing anchors use taller native silhouettes. Restores the original Fabre Orchard wall alignment. |
| Izlude Canal Causeway | 27 of 98 tagged trees hidden. The new imported canal section keeps its distinct floor and has no dry bridge; the outer crop boundary is still visible from some camera positions. |
| West Prontera | 43 of 152 tagged trees hidden. The existing authored map gets the same visibility behavior; it is not a new native-source import. |

Canopies are enlarged separately from palms and saplings. Freestanding
buildings grow in both dimensions; linked wall segments grow vertically but
keep their widths and foot positions so seams stay aligned. Foreground props
go translucent when they overlap a player's visible sprite from the front;
the props stay solid elsewhere. No world bounds, collision paths or character
and monster sizes were modified by this visual pass.

The command above checks the three map gameplay fixtures. At the
reviewed foundation tip, all nine routes reached their targets with no
off-floor segments. The 30-second two-Novice runs yield 4, 1, and 1 kills
respectively; this is a smoke check, not economy sign-off.

`tools/capture-prontera-visual-pass.mjs` renders before/after frames with the
same state, camera and actor sizes, and verifies that the orchard wall fades
with the actor behind it but returns to full opacity after the actor leaves.
