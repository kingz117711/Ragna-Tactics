# task-01 — Prontera & Izlude fields (Rag-Map handoff)

Target: South Prontera (`meadow`), West Prontera Cloverfield (`meadow-west`),
Izlude Canal Causeway (`meadow-east`). Region `prontera`, all Field, from
`kingz117711/Rag-Map` `tasks/task-01.md`.

Each map is a separate checkpoint below. Every number comes from
`node tools/check-prontera-fields.mjs meadow meadow-east meadow-west` (machine copy:
`checks.json` in this folder) or `tools/imported-maps/prontera-adaptation.json`,
both committed, so a reviewer can re-run them without a browser.

## How the derived data is produced

```
# restore the committed inputs first: the geometry passes are not idempotent
git show HEAD:src/imported-map-data.json > src/imported-map-data.json
git show HEAD:public/assets/imported-maps/meadow/scene.json > public/assets/imported-maps/meadow/scene.json
git show HEAD:public/assets/imported-maps/meadow/preview.webp > public/assets/imported-maps/meadow/preview.webp
python3 tools/imported-maps/adapt-prontera-fields.py all   # adapt + derive + re-pin manifest
node tools/check-prontera-fields.mjs meadow meadow-east    # navigation + combat checks
npm run assets:verify && npm test
# browser evidence (needs a chromium build; see tools/capture-prontera-fields.mjs)
LD_LIBRARY_PATH=... PLAYWRIGHT_CHROMIUM_PATH=... node tools/capture-prontera-fields.mjs
```

The tool refuses `all` when an adaptation record already exists, because
re-running widening on already-derived output double-applies it.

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

Gameplay: 44 kills in 30 s for two Lv1 Novices (both reach Lv6), packs stay
within 1.8 of their anchor, and 30 minutes of offline farming settles in ~3.2 s.

`meadow-fit.webp`, `meadow-combat.webp`, `meadow-pocket-prontera-gate.webp` (78 % gameplay zoom
centred on the engagement): the hero, the Fabre and the nearest tree cluster are in one
frame, actor sprites at unchanged scale, nothing important behind a wall.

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
| combat | 6 kills in 30 s for two Lv1 Novices (this is the LV 3–6 band), drift 1.8, 30-min offline in ~1.0 s |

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
`provenance.json` carries the measurement. The player-facing note and subtitle were
rewritten to match. A genuinely bridged section would need `prt_fild` sources that are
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
| combat | 21 kills in 30 s for two Lv1 Novices, packs drift 1.8, 30-min offline in ~5.1 s |

### Visibility fix on this branch

A sightline pass over the authored props found one real defect: an `oak` at
(16.6, 64.7), 19.3 depth units in front of the **Chrysalis Dell** hunting anchor,
covered the actor's screen cell. It was re-placed to the nearest blocked cell that
clears every anchor — (18.0, 65.0) — with its height unchanged. This is a single
per-map prop move, not a global scale change: no renderer, camera, actor-scale or
blanket multiplier edit is involved. `scripts/verify_world_art_sightlines.py` now
reproduces the renderer's iso projection + prop width and fails if any tall prop
covers an anchor, and it is wired into `npm run assets:verify`.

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

## Shared-systems note for the integration owner

One non-data change ships with this branch, in `src/sim.js` (`wanderMonster`): a roam
step whose snapped destination lies past the wander radius now idles instead of
following a detour. Without it, a widened or re-anchored source floor lets a pack walk
off its anchor (measured 8.7 units from home on `meadow`, 4.0 on `meadow-east`); the
shipped leash invariant in `tests/mob-ai.test.js` (< 3) is what surfaced it. Cost on
one hour of offline farming: `meadow` 1,339 kills unchanged, `forest` 405 → 398,
`payon` 4 → 4, and settlement got faster. On generated maps the snap is a no-op, so the
guard never fires. No renderer, camera, actor-scale or global navigation change is
included; the 1.75× environment presentation experiment in PR #34 was not copied here
and no blanket tree/building multiplier is applied — sprites stay at their source size
and only the three occluding anchors were re-placed.
