# Class field effects

The field renderer now covers 346 non-passive catalog entries. The 22 Assassin routes remain separate. The other 324 entries use 77 shared animation patterns with explicit colour, scale and accent choices in `src/field-schools.js`. A skill keeps its original school when a later job learns it. The 75 passive entries have no extra cast event.

## Applied FX review (PR #257)

The delivered review has 348 rows: 57 retain current visuals, 17 combine current and new art, and 274 use the PR visuals (including two Assassin basic hit trails). Sonic Blow uses the new flurry at 124% of the PR’s visual scale, without changing beat timings, numbers, sound, or damage. Tiger Cannon keeps the tiger logo and original cast art. Per-skill exceptions are in `src/field-fx-review.js`. The descriptions below concern the original PR proposals; the exception list takes precedence.

## Visual direction

| Family | Examples to check on the field |
| --- | --- |
| Sword and guard | Dragon Breath opens with a dragon head. Hundred Spear rains down in a narrow barrage. Shield Press locks a crest against the target. |
| Elemental magic | Four coloured orbs spiral inward for Tetra Vortex. Comet descends and breaks into fire. Chain Lightning branches between bright contact points. |
| Archer and performer | Arrow Storm spreads falling streaks across the target. Music travels along a moving staff. Tarot Card fans out at the target. |
| Faith and martial arts | Angelus swings a bell, Grand Cross opens an ornate cross, Tiger Cannon flashes a striped face and Asura follows the existing contact beat. |
| Trade and alchemy | Mammonite scatters spinning coins. Thorn Trap winds vines around the contact. Spore Explosion gathers a seed cluster and waits for the actual detonation. |
| Stealth and expanded jobs | Shadow magic uses seals, doors and collapsing rings. Petals spiral through ninja casts. Solar, stellar and lunar techniques use separate sun, constellation and moon shapes. |

The [Ragnarok Rune Knight](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=39) and [Warlock](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=40) descriptions informed the fire stream and four-element vortex. The original Ragna Tactics catalog and the committed event determine placement and timing. Artwork is drawn procedurally with existing game art retained for selected casts.

## Integration and review

- `src/field-class-fx.js` handles the existing local cast event and the separate Spore Explosion detonation. The renderer replaces the previous generic cast art for 307 entries. It layers accents on 17 existing effects that have specific timing, ground, companion or status artwork.
- The simulation only records a missing contact point on temporary events. The work changes no targets, damage, cooldowns, audio samples, game saves or equipment. Ring and trail widths are decorative. The older review gallery does not show the new field pass.
- Three simultaneous casts in this group reduce the size and intensity. Reduced motion uses one held pose and a fade. The new checks cover all entries with synthetic canvas events. The 36-cast reel uses staged local combat, with some prerequisites prepared and casting waits shortened for review.
- Run `node --test tests/fx.test.js` and `npm run test:browser -- tests/browser/field-schools.spec.js tests/browser/assassin-field-fx.spec.js`. Also check the existing mobile cast, audio, companion, multi-hit and release suites before publishing.
