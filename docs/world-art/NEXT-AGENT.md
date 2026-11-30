# Continue the regional playtest

Start from PR #17 or the commit that merged it. Read AGENTS.md and tools/world-art/README.md. All 27 destinations support deployment through level 150. Farming continues off camera, and the four boss fields require a party with two promoted characters. The terrain uses a WebGL height mesh, shared materials, blend masks and individually placed scenery. Sandbox agents can use the prepared files directly.

**Next agent prompt**

Play a fresh guild through South Prontera and test a progressed guild in Sunken Ship, Glast Heim, Thanatos Tower and Biolabs 3F. Test two groups on different maps, including a retreat during a fight. Record time to first kill, route problems, reward pacing and expensive frames. Use these findings to tune individual encounters, equipment drops and regional bounties. Preserve each map's ID, saved guilds, entrance, named hunt pockets and minimap registration.

For visual edits, inspect South Prontera at 11%, Payon Forest at 14%, Sograt at 13% and Byalan at 24%, then inspect the same locations at combat zoom. Use the owner's Ragnarok 3 and Origin Mobile references to judge tree scale, silhouettes, contact shadows, terrain transitions and encounter readability. Adjust individual districts and landmarks where they still look repetitive. Keep open combat clearings and continuous slopes down to water. Keep material weights, object roots and the minimap in the same world coordinates. Capture the running game on desktop and phone and attach the evidence to the PR.

Rebuild recipes with `python tools/world-art/build-surfaces.py`, navigation with `node scripts/build-dungeon-fields.mjs`, and menu thumbnails with `node tools/world-art/render-atlas.mjs` against a local server. Run `node tools/world-art/check.mjs`, `npm test`, the browser tests, and the production build check. Report measured issues, the maps changed, and anything that still needs a human playtest.
