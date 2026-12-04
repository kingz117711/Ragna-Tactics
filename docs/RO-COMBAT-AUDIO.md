# Original combat-audio coverage

The previous archive batch covered 114 playable active skills with source-derived cast audio, plus the gallery-only Thunderstorm sample and the common sword swing and impact. See the [full gap list](RO-FX-REMAINING.md) for the 82 playable skills that still lack a verified original cue.

- Runtime tables: [existing core playback and routing](../src/ro-combat-audio.js), [added skill-to-client-effect/sample mapping](../src/ro-combat-audio-catalog.json).
- [Asset manifest](../public/assets/ro-combat-audio/manifest.json) records the exact source WAV URLs, byte lengths and SHA-256 digests. Clips are stored locally. The original PCM recording is unchanged unless a bounded native excerpt is disclosed.
- Evidence chain: pinned [roBrowserLegacy SkillEffect](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js) uses these numeric effects for the original skill IDs in the catalog, then pinned [EffectTable](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js) supplies the WAV paths. [Soul Strike](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/SoulStrikeEffect.js) and [Endure](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EndureEffect.js) have dedicated linked effect modules. Some legacy filenames are stored as single-byte escapes in the client; the manifest records the original reference and the URL that actually returned the PCM WAV.
- Original sound assets may be shared by multiple original skills. Runtime plays a single resolved cast cue per action and does not reproduce the full rank-dependent client choreography. In the original randomized path slots, this batch uses the first valid variation. Fire Ball, Magnum Break, and Cold Bolt include their documented landing clips with bounded delayed playback. The additional clips load on first use; only the eight existing core WAVs warm up when the browser is activated.
- No timing, damage, targeting, save, or visual routing rules change. Normal attacks still use the existing sword swing and impact pair; weapon-specific audio is outside this pass. Original audio remains the property of its rights holders; provenance is not a redistribution license.

## Not yet mapped to a verified skill cue at this revision

The pinned source contains no attached WAV for the consulted route, uses only a shared ordinary hit or unrelated effect, or does not resolve the skill directly. This is not a claim that the official client is silent.

- Shield Charge, Demonstration, Tracking, Tarot Card, Full Strip, Arrow Storm, Holy Light, Pierce, Spear Stab, Devotion, Chain Lightning, Land Mine, Maximize Power, Melt Down.
- Bash, Napalm Beat, Bowling Bash, Super Novice Magnum, Arrow Shower, the current Owl route, Triangle Shot, Slinging Arrow, Clown Arrow.

Future work can compare original per-action weapon and sprite sound events for those skills rather than assigning an arbitrary WAV. No generic placeholder was added to the unresolved routes.


## Dragon Breath, Ignition Break, and Sonic Blow

A following pass added four unmodified PCM WAVs (204,538 bytes) and three
new skill routes. Dragon Breath uses EF587's `dragon_breath.wav`. Ignition
Break uses the sound explicitly attached to EF722, `effect/wl_jackfrost.wav`;
the shared filename is from the client data, not a Ragna Tactics substitute.
Sonic Blow uses EF121's documented cast sound and the authentic older
`effect/assasin_sonicblow.wav` impact, identified as the legacy EF122 WAV in
the pinned table. The legacy hit is added once, 150 ms after the cast cue,
not replayed on every damage number.

Comet and Cross Impact have no attached WAV in their pinned client effect
rows. No verified standalone sound was found in the consulted client archive
paths, so they remain without a dedicated audio cue. This does not establish
that the official client has no sound, and neither receives an invented
substitute.


## Archive cross-check

Additional routes use only WAVs attached to the original skill entries in the pinned tables. A shared filename does not mean an invented substitute: Jupitel Thunder really points to the Shockwave Trap clip in effect 93; Enchant Deadly Poison and Cloaking both use the same archived clip in different official effect rows; Diamond Dust and Ignition Break route to a shared Jack Frost recording. Listen for the cast cue, not a fresh sound on every damage number.

## Additional client cast cues

This batch adds 28 routes, including Wind Walker, Psychic Wave, Bash, Bowling Bash, Napalm Vulcan, and Full Buster. Shared native hit sounds are documented exactly as such. Gospel, Song of Bravery and Apple of Idun play their original 3.2-second openings with a short fade; their source and clip hashes are recorded. The guest gallery identifies skills with audio but no verified native artwork.

For current original and custom coverage, see the [runtime audit](RO-FX-REMAINING.md). Custom recordings are separately generated and catalogued.
