# Build and edit a field

All 81 destinations have an editable surface package. The live battlefield uses a WebGL 2 height mesh under the native sprite canvas. The compact and enlarged minimaps use the same projected mesh and object positions. Supported browsers without WebGL 2 use the existing lightweight Canvas field renderer.

| File in public/assets/world-art/<map-id> | What it controls |
| --- | --- |
| layout.json | World bounds, routes, entry, named landmarks and hunting pockets |
| surface.json | Material palette, relief samples, water or interior treatment, object placements, yaw and modular structures |
| surface-mask.png | World-space blend weights. Red marks travel surfaces, green the secondary feature, blue material variation and alpha contact shading |
| preview.webp | Atlas card rendered from the actual field geometry and scenery |

Ground textures are sampled repeatedly in world UV space and blend across shared chunk edges. Height affects terrain, character feet, picking and minimap navigation. Wet fields have sloping banks, a separate animated water pass and shallow-to-deep coloring. Byalan uses moving underwater caustics across a continuous seabed. Visible grass clumps receive a geometric blade pass at gameplay zoom. Reduced motion freezes wind and water. Buildings, trees, railings and rock formations have independent world positions. Some scenery uses angle-indexed model views for the fixed camera. Fences, quay walls, arches, mine supports, columns and track sections are constructed from dimensions and orientation.

## Authoring

The current 81-map source is `build-overhaul-worlds.py`, with routes in `regional-topology.py`. Run it with Python, NumPy and Pillow, then `node scripts/build-dungeon-fields.mjs --check`. The generator writes all 81 runtime floors and surface packages. `pr25-map-baseline.json` records the dimensions before this expansion. Earlier authoring instructions below describe the historical 27-map source.

1. Edit location materials, paths and landmark families in art-direction.txt, relief references in registration.json, and individual field treatments or placement rules in build-surfaces.py. The relationships around South Prontera’s starting camp and the three regional dungeons are authored there. Each committed surface.json can also be directly edited for a local study. Put lasting changes into the authoring input before regeneration.
2. From the repository root run `python tools/world-art/build-surfaces.py` with Python, NumPy and Pillow. This builds all 27 masks and recipes. Runtime integration uses the committed exports. No Blender or Python installation is needed to play.
3. Run `npm start` and, in a second terminal, `node tools/world-art/render-atlas.mjs` to regenerate atlas cards from the game renderer. Run `node tools/world-art/check.mjs` and the field-art browser regression. The regression blocks the old scene pictures and compares actual GPU camera uniforms with unit placement and mouse coordinates.
4. Navigation on Prontera Culvert, Byalan Dungeon and Mjolnir Dead Pit uses the connected masks from dungeon-walkways.json. Run `node scripts/build-dungeon-fields.mjs` after changing those polygons. For the other 18 regional encounters, the surface generator writes regional-floors.json from the same road clearings, bridges and water/lava masks that it paints. Bake this file with the same Node command. All 27 destinations are live. Test both hunt pockets on farming maps and the telegraphed party encounter on boss maps.
5. For additional scanned props, download the licensed source geometry, base color and opacity maps listed in the asset credits. The model authoring tools pack standard glTF primitives and render local object views at eight rotations. Existing views under public/assets/world-objects are ready for sandbox agents to place. This process is per prop and independent of the number of maps.

Earlier painted ground, detail tiles and overview images remain historical art sources in the checkout. The production build excludes them. To inspect a field, use the running game or the atlas contact sheet under docs/world-art.
