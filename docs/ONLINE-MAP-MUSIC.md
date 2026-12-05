# Online map music

Music is on by default. The game reads the same-origin /map-music.json
catalog, then streams only the requested track. If the browser blocks audible
autoplay, the first tap or gameplay keypress starts it. The top HUD has a
dedicated Mute/Unmute button and a Music panel for volume and Next track.
Mute and volume are saved on this device separately from game saves and combat
sound. Title (ID 1) plays during sign-in and loading. The assigned map track
starts when the map is revealed; Next track skips for this visit only and the
next map follows its own assignment again. Maps without an assigned track are
silent until a track is chosen explicitly. The separate standalone developer
preview retains local test-file support; the game does not use a folder.

## Populate a licensed release

Do not upload installed RagnaGo audio or hotlink its service without the
rights holder's public-streaming permission. Add new tracks only when they are
cleared for redistribution and streaming.

Host cleared tracks on the game's existing origin under /assets/bgm/tracks/.
Static Pages assets can use public/assets/bgm/tracks/; an operator-controlled
same-origin media route can serve a separate, authorized store instead. Use
audio/mpeg, support byte-range responses, and serve the manifest as
application/json. Do not redirect media to another host. Give the manifest a
short cache lifetime; use versioned track basenames for immutable media.
Upload tracks first, verify their responses, then deploy the manifest.
Rollback by restoring an empty track list or rolling back the manifest.

The following is a schema example only. It is not a released track mapping:

```json
{
  "version": 1,
  "tracks": [
    {"id": 1, "title": "Title", "url": "/assets/bgm/tracks/title-v1.mp3"},
    {"id": 12, "title": "Field theme", "url": "/assets/bgm/tracks/field-v1.mp3"}
  ],
  "maps": {"prt_fild08": 12}
}
```

Use registered track IDs only. For an exact RagnaGo release, validated
RagnaGo Data/data/audio.txt map rows provide the codes and numeric track
assignments. Match combat maps using imported source code, then roCode,
then map ID. In the audited installation all 81 combat destinations resolve:
75 directly and six authored sections via their imported parent. This is a
mapping verification, not a grant to publish any recording.

Smoke-test sign-in on a phone with a clean profile: choose Music and Play,
check Title, enter the game, travel to a differently scored map, then test
pause and volume. Confirm the browser makes successful same-origin media
requests and does not request a track before opting in.
