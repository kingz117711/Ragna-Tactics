# South Prontera visual finish

Use Variant A as the map-wide baseline. Its source-derived terrain and
navigation remain unchanged; the expanded Variant B is not included.

Fabre Orchard now has three taller native tree silhouettes at existing
tree anchors and six fewer short, round trees. The remaining smaller trees
and low foliage create a size gradient. No new asset files or map IDs are
introduced. Character and mob scales, camera behavior, encounter placement,
floor, movement and reward tables are unchanged. The restored stone wall
keeps its original continuity and fades when it covers a player.

Verify with:
- `node --test tests/prontera-visuals.test.js tests/prontera-fields.test.js tests/imported-maps.test.js`
- `node tools/check-prontera-fields.mjs meadow`
- `node tools/capture-south-final.mjs OUTPUT_FOLDER PATH_TO_VARIANT_A_CHECKOUT`
  (set PLAYWRIGHT_CHROMIUM_PATH if using a system Chromium).

The captures compare the same actor and mob at 0.78 zoom and the same
viewport. South Prontera is the only map that uses this grove override.
