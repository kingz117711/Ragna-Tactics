# Continue the textured map build

Continue the private playtest from the textured terrain PR. Read AGENTS.md and tools/world-art/README.md. All 27 atlas destinations have individual surface packages, and nine support deployment. The owner wants the visual quality of Ragnarok 3 and Ragnarok Origin Mobile, classic Ragnarok locations, independently managed adventurers, and a single-screen tactical camera. Treat the owner’s full-size gameplay references as the visual benchmark.

Start by opening South Prontera and Byalan in the running game. Inspect the sunlit clearing and the submerged shelf at combat zoom. Pan, zoom, navigate by minimap, and watch an actual fight. Inspect both a field-sized view and a close view of the bank. Compare the submitted capture against the owner's references for material transitions, vegetation density, silhouette, lighting and actor scale.

Use the shared mesh, world-UV ground materials, water, source models, authored prop positions, and height-based picking. Reuse the committed assets in the sandbox. An atlas preview is a menu image only. Keep the gameplay independent of full-scene pictures. The field-art test explicitly blocks those requests.

Next activate Sunken Ship (Lv. 17–27) and Turtle Island (Lv. 34–45). Inspect their real geometry and existing atlas cards first. Extend each layout's walkable areas along the decks or island trails, select appropriate native monsters, add sustainable loot and bounties, and cover both pockets in live and capped offline simulation. Capture actual normal-zoom combat, run the map validator, build, unit, smoke and browser checks, and open a scoped PR. Preserve save compatibility and keep the other planned destinations selectable for preview.
