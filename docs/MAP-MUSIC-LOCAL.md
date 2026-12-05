# Local map music preview

Open the ♪ panel on the login screen or near the minimap, choose RagnaGo's installed **Data** folder
(`D:\Games\RagnaGo\Data` on the test PC), then press Play. Follow Map looks
up the viewed destination in `data/audio.txt`; Playlist plays from the selected
folder without switching on map changes. Files stay local, no soundtrack
is bundled or uploaded. The browser remembers mode and volume but not the
folder permission or playback state after reload. Combat audio is separate.

The native music table and installed file names were checked directly
against all 81 current destinations. 75 match the map code; the other six
custom sections use the map's recorded native source ID. Examples: South
Prontera (12), Culvert (19), Labyrinth (16). The private standalone preview
also lists Prontera city (08); this does not add a town to the game's map list.

The login screen uses the verified `bgm/01.mp3` (Title). After Play, it keeps
looping through sign-in and the loading screen, then fades to the destination
track (or to the saved Playlist mode). A missing title file leaves it silent.

Follow Map changes track only once the new map is visible. Matching destinations
keep the current track playing; different ones crossfade. The Windows RagnaGo Data
folder is read by the browser on request. There is no save, account or API change.
Standalone: `node tools/map-music/standalone.mjs /tmp/Ragna-Tactics-Map-Music-Preview.html`.

The browser regression suite uses a generated test tone, not extracted assets.
No live deployment or soundtrack redistribution was authorized or performed.
