# Atlas route notes

UI-only review on #174 (75a9d812fc0f173871f1606175acfefdd4e80211).
Start Here introduces the same search with Raccoon Leaf as a practical example.
Five route suggestions can be searched by goal and displayed in the Atlas
without changing its ordinary map, monster, level, or playable filters.

| Field | Why it has a note |
| --- | --- |
| Payon Forest | A starting melee leveling option, with Resin from Willows. |
| Sphinx Hypostyle 2F | A mid-leveling alternative with Fabric from Whisper and Rotten Bandage from Mummy. |
| Pyramid Outer Maze 1F | Existing Skeleton and Familiar card routes, plus Skel-Bone. |
| Rachel Sanctuary Cloister | A steadier late alternative to Nave for the tested ranged setup, with Fabric from Wraith. |
| Payon Bamboo Grove | A dedicated Smokie route to Raccoon Leaf. Woodie remains the Wooden Gnarl source. |

Smokie's bestiary entry keeps its usual first habitat and adds a second,
explicitly labeled link to Bamboo Grove. It changes the viewed map only.
The player must move to Elder Hollow and select Smokie in Auto-battle.
The old map, party assignment, selected hunt mode, and base stats are not
overwritten. Existing marker placements are used.

The suggestions come from matched local runs and source verification; they
are not global rankings, advertised hourly returns, or universal build claims.
Only labels and search text change. No spawn, EXP, card, ore, loot, saved-state,
cloud, or pilot values are modified. No new art or network endpoints.

Checks:

- `node --test tests/atlas-route-guides.test.js`
- `playwright test tests/browser/atlas-route-guides.spec.js --workers=1`
- Two seeded real movement-and-Auto-battle checks from the Bamboo entry to
  Elder Hollow; reachable ordinary Skeleton / Familiar pockets checked in
  Pyramid 1F. Browser checks use local synthetic data, actual map previews and stubbed combat textures.
