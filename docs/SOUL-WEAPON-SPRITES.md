# Soul Linker / Soul Reaper held-weapon correction

The airborne club was the game defaulting both jobs to mace and then using a
borrowed Taekwon Club whose zero weapon socket was incorrectly treated as a
request to offset its frame by the Soul outfit's hair socket. The character
head therefore moved the weapon roughly 50–70 px above its intended position.

Both outfits now use the verified native Soul client Arc Wand (view ID 1610)
for the default training rod and Main Gauche (1207) for equipped daggers. Both
native class asset folders contain the same corresponding bytes for each sex;
there are four lossless PNGs shared across the two jobs. The active body pose
and held layer play the same ACT frame at its native cadence. Meaningful
weapon registration is respected; a zero/absent weapon socket means the
weapon's ACT coordinates are already body-relative. Unsupported weapons
aren't replaced by an unsuitable club. Unequipped and two-handed rods reuse
the class's compatible native rod family, not a new item or weapon stat.

| Body variant | Rod attack | Dagger attack |
| --- | --- | --- |
| Male | Attack2 / ACT 80 + facing | Attack3 / ACT 88 + facing |
| Female | Attack3 / ACT 88 + facing | Attack2 / ACT 80 + facing |

The exact [client weapon resolver](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Jobs/WeaponAction.js#L302-L317)
agrees with the action slots in the verified ACTs; raw data source is pinned
in `scripts/class-weapon-pins.json` with commit and byte hashes. The native
wardrobes remain unchanged. The shared `Sprites` renderer is used by the
field and the skill review; no FX, gameplay, inventory, or saved-loadout
code changed.

Targeted rebuild: `python3 scripts/import_class_sprites.py --soul-weapons-only`.
Verification includes the content-addressed index and attachments across all
eight directions, both jobs and both sexes in the real browser sprite
renderer, plus the stock skill-preview wardrobe path.
