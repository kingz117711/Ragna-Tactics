# Remaining skill visuals: original Ragna Tactics artwork

The game and preview share 50 new procedural Canvas routes. They are **Custom**, with no borrowed client sprites, textures, executable code, or audio in this batch. The sample shows the assigned cue; it does not claim to reproduce poses or source choreography exactly.

The visible actions are based on this game's actual skill mechanics. The [pinned client effect routing](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js) informs placement where it is useful: ground snare and Manhole, the split cast/ground cues for Magnetic Earth, a defensive shield effect, upright caster amplification, and a quake for Acid Demonstration rather than reusing the Acid Terror bottle. Different actions use distinct motifs, geometry, timing, and palettes designed for the mobile playfield. Some source skills have no standalone graphic; Echo Song's blue notes and ring are an explicitly new cue for Ragna's defense buff.

Existing source-derived or actor-based presentation is not overwritten. Blitz Beat, Falcon Assault, and Warg Strike show the companion already performing the action; the reviewer uses combat replay for them. Cross Ripper Slasher still reuses Soul Destroyer's source effect, and the existing Swing Dance adaptation is marked as such. None of those count as a newly recovered original effect.

## Coverage snapshot

At #69 base `13ee5b0` plus this batch: 201 playable active skills; 125 manifest source-derived routes, 69 custom-art routes, three companion replays, one reused source route, one actor-state route, and one existing adaptation. Counter Kick already plays its dedicated adaptation but its separate owner is updating coverage and timing. Audio coverage is unchanged.

The regression test casts every addition using the actual simulator, checks the emitted anchor and duration, and draws each normal and reduced-motion sample. Potion Pitcher’s custom toss goes from its caster to the actual first chosen recipient.
