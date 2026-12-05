# Tavern and Wardrobe

Sign in and choose **Tavern** below the Field Destinations list. The room displays
a resting copy of the current account's adventurer roster. Opening or leaving
does not deploy, move, heal, or change orders for the actual adventurers.
Use floor clicks to walk, or the seat picker to sit. The room is personal;
there is no public room, visitor feature or multiplayer lobby.

Open **Wardrobe** in the room header to edit one adventurer. Outfit colours,
including 10 ALT, are available for the 57 selectable classes and the two
native body models. Changes are free, save with the normal character
checkpoint, and have no equipment, combat stat or currency effect. The fitting
preview and the actual battlefield render the saved look. The room's seated
guest art uses its existing fixed outfits (and its Novice fallback where
no native sitting outfit has been imported) without changing the saved look.

The HTML room and its reviewed asset renderer are loaded only when the room
opens, under an opaque-origin sandbox. The game posts only synthetic guest IDs,
character names, job IDs and presentation sex; no account ID, tokens, saves
or equipment cross the boundary. There is no room API, D1 migration, or new
credential configuration. The wardrobe colour tables are lazy-loaded and
recolour only the fitted native body layers. Original palettes remain
available.

Run tests/wardrobe.test.js and tests/outfit-dyes.test.js for cosmetic save and
coverage regressions; run tests/browser/tavern-live.spec.js on localhost for
signed-in room entry, seating, Wardrobe apply, close focus, and saved reload
at desktop and mobile widths.
