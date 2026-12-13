# Tavern and Wardrobe

Sign in and choose **Tavern** in the top menu or below Field Destinations. The room displays
a resting copy of the current account's adventurer roster. Opening or leaving
does not deploy, move, heal, or change orders for the actual adventurers.
Choose an adventurer by tapping their sprite or using **Adventurer roster**.
Click open floor to walk or an empty stool to sit. Other adventurers do not block walking; furniture, walls and occupied seats still do. The innkeeper is scenery.
The room is private. Up to five active characters and ten resting guests can
share the Hall. Only the active roster deploys to the field; resting does not
change a guest’s gear, skills, appearance or progress.

On a Pages branch preview, the Tavern also opens from the disposable demo profile
without a special Tavern flag. Use `/?skip-login=1` on the review deployment for
direct demo entry. Do not enter real credentials on preview deployments. The
production Tavern still requires a signed-in account.

## Hearth Hall

- **Hall** opens at 29° above horizontal with a wider view of the dining room.
  Drag with a finger or the left mouse button to pan. Choose **Hall** again to
  reset the view. Right-drag to orbit or use the wheel to zoom.
- The 25 seats comprise seven at the feast table, four at the bar, three at
  each window table and four each at the games and chart tables. The first
  five guests sit together. Up to 24 get assigned seats and bar stool 2 stays
  available for manual seating. Guests may still stand up for a stroll.
- **Close up** frames the selected guest at 22°. Without a selection it picks the
  first guest. Change guests from the roster without leaving the close view.
- **Outfit** shows the standing sprite at 21° against a softened room. Turn with
  the arrows to inspect eight directions. Switching views preserves the seat.
  **Wardrobe** opens on the selected guest and uses the normal save path.
- **Back to field** restores the destination rail and chat. Reduced motion
  freezes candlelight and the fire along with idle guest movement.

## Appearance and rendering

Open **Wardrobe** in the room header to edit one adventurer. Outfit colours,
including 10 ALT, are available for the 57 selectable classes and the two
native body models. Changes are free, save with the normal character
checkpoint, and have no equipment, combat stat or currency effect. The fitting
preview and the actual battlefield render the saved look. The room uses the existing native
standing, walking and seated poses with fitted hair, dyes and accessories.
An unfitted item stays saved even if the room cannot display it.

The HTML room and its reviewed asset renderer are loaded only when the room
opens, under an opaque-origin sandbox. The game posts only synthetic guest IDs,
character names, job IDs, presentation sex and validated cosmetic choices.
Tapping a guest returns a synthetic handle checked against the current picker.
The iframe receives no account ID, tokens, saves or gear. There is no room API, D1 migration, or new
credential configuration. The wardrobe colour tables are lazy-loaded and
recolour only the fitted native body layers. Original palettes remain
available.

The Hall geometry, seating, collision and lighting live in
`public/assets/tavern-37ce29448945/hearth-model.js` and `hearth-hall.js`.
Both the dev server and static export call `prepareTavern` in
`scripts/tavern-overflow.mjs` to integrate with the generated renderer.
An unexpected source marker stops the build. Keep the camera, depth buffer
and sprite anchors on the same projection. The WebGL room is redrawn on
camera changes. Edge smoothing applies to its color buffer before characters
are drawn, keeping the depth buffer and native sprites sharp. The existing sprite canvas handles fire and candle animation.

Run `node --test tests/tavern-*.test.js` and
`npm run test:browser -- --workers=1 tests/browser/tavern-hearth.spec.js tests/browser/tavern-viewport.spec.js`
for the room, Wardrobe selection, camera and Hall-only entry. The release
browser checks cover ordinary Pages preview entry at phone and desktop widths,
cloud sign-in on the isolated local server, room exit/reopen, and saved looks.
