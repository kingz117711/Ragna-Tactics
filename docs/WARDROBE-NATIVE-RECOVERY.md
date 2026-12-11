# Wardrobe accessory recovery
The picker, the field renderer and the Tavern must agree on availability. The
Tavern Fitting Room is the entry point to check; compare Priest, GX and Ranger
with the same roster selector. A save retaining an unfitted piece is not proof
that the piece is selectable or visible.

## Recovered coverage
The two GX models and two Ranger models can select and save the full current
98-piece catalog (28 Head, 22 Face, 22 Mouth, 26 Back). Other jobs are unchanged;
this is not a full-roster fitting release.

- **51** of those choices have original, per-class layers in the owner’s
  [Prontera Grind fourth-job assets](https://github.com/KzeR7/Prontera-Grind/tree/f47bf27e3092c385ba050da1cdb2fde4176f5183/assets/wardrobe/fourth/v1)
  and [native sitting assets](https://github.com/KzeR7/Prontera-Grind/tree/f47bf27e3092c385ba050da1cdb2fde4176f5183/assets/social/sitting).
  The renderer uses identical native body silhouettes to transfer those fits
  on idle, walking, bow/katar attacks and when sitting. The frames, timing and
  original pixels were preserved; rarer alternate weapon poses may lack a directly
  matched Back frame.
- The other **47** reuse the live, original assets. Head-mounted pieces follow
  the detached native head. Back offsets are calibrated against matching
  pixels on 16 native garments. When a different attack pose lacks enough
  matching pixels, it uses the closest measured position in the same facing.
  This is a calibrated costume fit, not a claim of a separate original source
  for every outfit/weapon/costume combination.
- Saved appearance IDs, account data, class stats, wardrobe prices, Bag and
  Atlas are unchanged. The two shared atlases and their placement tables load
  only when a recovered item is tried or worn.

## Verification
Run `node --test tests/wardrobe-native-catalog-recovery.test.js` and
`npm run test:browser -- tests/browser/native-wardrobe-recovery.spec.js`.
The unit test exercises every piece on both body models for each named job and
checks save round-tripping. The browser test checks all four grids and renders
real recovered and calibrated effects in the fitting room and Tavern.

## Rebuild
From the repository root, export the approved catalog with
`node --input-type=module -e "import {FREE_ACCESSORIES} from './src/wardrobe.js'; console.log(JSON.stringify(FREE_ACCESSORIES))" > fitting-current-options.json`.
Put the original fourth and sitting catalog and named assets in the donor
folders next to the checkout; verify SHA-256 and byte lengths from each catalog.
Use `scripts/build-wardrobe-native-recovery.py FOURTH_DIR SITTING_DIR f47bf27e3092c385ba050da1cdb2fde4176f5183`
to produce the direct asset records, and run `audit-native-back-transfer.py`,
`build-wardrobe-head-transfer.py`, then `assemble-wardrobe-fit-transfers.py`
for the calibrated placement table. If hashes change, update both the room
index and its iframe/script cache keys. The room is sandboxed; the only CORS
exception is for the publicly served, content-addressed costume atlas sheets.
