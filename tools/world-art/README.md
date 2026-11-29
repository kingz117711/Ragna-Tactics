# Map packages

The runtime directory is public/assets/world-art. The nine active fields load through src/renderer.js. All 27 destinations expose their own preview in the World Atlas. Each folder uses the stable atlas ID.

| File | Purpose |
| --- | --- |
| ground.webp | Full-bleed finished environment with integrated lighting, ground materials, major scenery and buildings |
| detail/ | Visible high-resolution tiles cut from the master, each with a one-texel overlap |
| overview.webp | Small first-paint plate and minimap image with exactly the same framing |
| preview.webp | Atlas artwork for the actual location |
| layout.json | Bounds, image rectangle, relief, entrances, route polylines, two hunt areas, three named landmarks, encounter candidates, live decoration and any registered foreground masks |
| ../props and ../props.json | 48 reusable transparent environment cutouts and ground-contact anchors |
| ../materials | 25 original soil, foliage, masonry, water, industrial and ice texture samples |

The fixed-angle scene uses a composited background. Individual blades of grass, trees, integrated shadows and structures inside the plate are pixels. The three landmark records identify points of interest. The movable details in props are real separate sprites. The cutout library and material samples also support future variants without redrawing the map.

## Use a destination

Open its preview and layout. Create the simulation entry under its existing atlas ID only when its encounters are ready. Use world-unit bounds and the entry, routes and hunts. The art loader derives all asset paths from the ID. Use Ground Footpoint projection for units, selections, minimap interaction, damage origins and registered effects. Positions of roadside structures beyond the playable diamond are intentional. Hunt centers and deployment points must stay inside the simulation bounds. Encounter candidates are design notes for planners. The six existing maps continue using the existing combat and reward tables.

At camera zoom 1, the horizontal projection of a world unit is 22 pixels and the vertical projection is 11 pixels. Elevation is a vertical offset measured in those projected pixels. The renderer samples the supplied grid bilinearly and reverses the displacement for clicks. The plate rectangle uses the same projected coordinate space. Frame rate, mobile viewport size and device-pixel ratio do not change these definitions.

## Edit the files

- To place a small independent prop, record its ID, world x/y, and its target height in projected pixels. The image anchor is at 50% of width and 94% of height. Match neighboring character and prop scale at combat zoom.
- To adjust art registration, edit registration.json. Positions there are percentages of the final image measured from the top left. Named landmarks correspond in order to the layout's landmark records. Rises specify center, two radii and maximum lift in projected pixels. Pools specify center plus two radii. An optional foreground polygon identifies a near object that can occlude a passing actor. Run `python tools/world-art/register.py MAP_ID`. The integration-ready layout is already committed.
- To change the master image, use `python tools/world-art/finish.py MAP_ID path/to/new-render.png`. It writes the master, overview, atlas preview, detail tiles and their dimensions without changing world bounds. Update its registration and inspect the result in game at multiple zoom levels. This step needs Pillow on an art workstation. The game and downstream integration use only the completed assets.
- To explore a different layout, edit art-direction.txt. Each pair of digits locates a point on a nine-position-per-axis sketch grid. The four material names describe base, travel surface, feature and accent. Slash separates route branches. The remaining fields describe named landmarks, prop families, placement clusters and hunt pockets. `python tools/world-art/bake.py` regenerates optional composition studies under artifacts/world-blockouts using NumPy and Pillow. Finished art is a separate creative step.
- Run `node tools/world-art/check.mjs` and the field-art Playwright test. Validate the actual map switch, cold first paint, zoom, field panning, minimap travel and a walking character at a bank. Use the browser test suite to verify the procedural fallback as well.

For art research and the next agent's single build prompt see docs/world-art.

## Dungeon walkability

The three regional dungeons use polygons traced on their individual masters. Coordinates in `dungeon-walkways.json` are percentages measured from the upper-left of the full plate. Include walkable bridges, tunnel floors and ramps. Leave gaps at the water's edge or at a sheer drop. Run `node scripts/build-dungeon-fields.mjs` after editing polygons or relief. The bake projects each cell through the same relief as the camera and retains the connected component containing the entry and both hunting pockets. The grid toggle shows the resulting outlines on the battlefield. The expanded minimap uses the same outlines. Test round trips through every pocket and retreat on the actual art.

Read `tests/dungeons.test.js` for split-team, offline, movement and save coverage. The read-only drift check is `node scripts/build-dungeon-fields.mjs --check`.
