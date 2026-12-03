# Ragnarok skill FX preview

Ragna Tactics previously mapped skill names to generic Canvas strokes.
This pass plays original Ragnarok Online artwork on 20 specific skills
using 19 asset-backed sheets, keyed by skill ID rather than by the shared
generic visual name. Matched skills play their art once when the cast
lands or applies, at the target or caster as appropriate. Casting notices
and combat text are separate from the native art.

- Copied from [Prontera Grind](https://github.com/KzeR7/Prontera-Grind/tree/f47bf27e3092c385ba050da1cdb2fde4176f5183/assets/ro-fx):
  Asura Strike calligraphy, Investigate, Grand Cross, Shield Charge,
  Demonstration, Desperado, Rapid Shower, Tracking, tarot cards, and the
  Strip Weapon component used for Strip Armor and Full Strip.
- Converted from original STR files plus their matching texture layers:
  Provoke, Angelus, Kyrie Eleison, Sanctuary, Fire Wall, Sonic Blow, Cart
  Revolution, Storm Gust, and Arrow Storm.
- Asura, Tarot and Strip are original components, not full client
  sequences. Converted sheets use the source colours and baked cadence;
  the browser framing and scale are adapted to Ragna Tactics. Skills
  without a verified match still use their previous presentation.

Basic crits use the red/gold jagged burst and separate cyan
`skill-critical` records use the matching navy/cyan burst, based on the
[shipped Prontera Grind renderer](https://github.com/KzeR7/Prontera-Grind/blob/f47bf27e3092c385ba050da1cdb2fde4176f5183/index.html#L17006-L17042).
There is no “CRIT” chip. Cyan is a presentation route only: Ragna Tactics
currently rolls crits on ordinary attacks, not active skills. This draft
does not add a new crit roll or change combat values.

Open the test build with `?skip-login=1&fx-preview=1` in a fresh guest
session to choose a skill or compare both crits. Visual samples don't do
damage, add rewards, or turn on GM permissions. The sampler does not
appear during ordinary play. Existing reduced-motion preferences apply
to both effect sheets and damage bursts.

Unit tests hash every WebP, exercise the frame timing and cast origins,
and verify an actual Shield Charge emits a native record without
changing damage rules. Chromium tests render multiple Grand Cross
frames and distinguish warm and cyan crit pixels.
