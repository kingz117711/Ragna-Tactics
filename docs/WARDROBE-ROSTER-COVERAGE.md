# All-class Wardrobe coverage

The Wardrobe panel was not removed. The app added a class-specific accessory
gate in the first all-class Wardrobe release (#94). It offered hairstyles on
expanded jobs but only accepted accessories from the 19 original layered jobs.
The native Tavern update (#193) added 36 fitted GX entries, but no Back entry;
the save change (#195) preserved accessories that a different job hid. So a
working picker on Priest did not imply a working picker on Ranger. The recent
HUD update was not shown to introduce that gate.

The Wardrobe contract is now 98 free accessories for all 57 selectable jobs,
on both models (28 Head, 22 Face, 22 Mouth, 26 Back). Old saved accessory IDs,
the save schema, combat and main HUD layout are unchanged. #255 separately
protects legacy appearances with invalid hair fields.

## Fitting methods and limits

- The 19 original field fits and the restored GX/Ranger fits are unchanged.
  Tavern now includes Black Thunder on the 19 original jobs and the missing
  Back accessories on the 13 classic jobs, instead of dropping their saved IDs.
- The 36 remaining jobs use original accessory artwork and their own original
  character sprites. A per-frame same-facing transfer matches the detached head
  silhouette where possible; Back uses a neck/upper-back anchor. It otherwise
  uses the closest same-facing source pose. Tavern uses its own existing
  standing, walking and seated head tracks. Rigid Back accessories use
  shifts measured from each body’s shoulder pixels, not from hair motion.
  Authored animated effects retain their original timing.
- The generated field table is not a claim of class-authored accessory art.
  Large garments and unusual attack frames can require extra fit adjustments.
  These transforms are scoped to cosmetics and do not change base animations.

## Regression coverage

The normal suite audits every selectable job and both models, verifies each accepted ID reaches the Tavern roster, round-trips
a four-slot costume, and checks the generated per-frame sources and exact
body atlas pins. When a body atlas changes, regenerate fits and review them.
The browser test exercises the visible picker and samples actual sandboxed
Tavern renders in stand/walk/sit on both body models of all 57 jobs. A
second browser fixture verifies live Tavern rendering from saved Priest and
Lord Knight looks, not just the in-memory picker.
This checks repeatable behavior, not every pairing of accessory, direction
and animation frame by eye.

To rebuild, run `python scripts/build-wardrobe-roster-fits.py` from the repo
root (Python Pillow and Node required). It reads the current catalog, pinned
sprite metadata and original reference frames. It does not fetch or generate
new art. It also updates the shared cache key between the parent and Tavern
renderer when the generated catalog changes.
