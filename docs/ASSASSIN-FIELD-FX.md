# Assassin field effects review

The class rollout includes the approved Assassin set with a revised Soul Destroyer. It applies to the field renderer and leaves the older skill selection galleries intact. Use the staged field preview to judge this pass.

## Applied FX review (PR #257)

The delivered review has 348 rows: 57 retain current visuals, 17 combine current and new art, and 274 use the PR visuals (including two Assassin basic hit trails). Sonic Blow uses the new flurry at 124% of the PR’s visual scale, without changing beat timings, numbers, sound, or damage. Tiger Cannon keeps the tiger logo and original cast art. Per-skill exceptions are in `src/field-fx-review.js`. The descriptions below concern the original PR proposals; the exception list takes precedence.

## What to watch

| Skill | Field animation |
| --- | --- |
| Dark Claw | Four hooked red gouges tear down in succession, then break away from the top. |
| Weapon Blocking | A split shield snaps together before the gold wings open. |
| Enchant Deadly Poison / Poisoning Weapon | A crimson fanged skull rises for the first buff. A green cobra spreads its hood and drips venom for the second. |
| Grimtooth / Envenom | Shadow fangs rise in a wave for Grimtooth. A single pair bites down for Envenom. |
| Hiding / Cloaking / Dark Illusion | A shadow pool closes, a flock of bats scatters, or a bat ambush ends in one bright cut. |
| Hallucination Walk | A spectral eye opens and looks around as echoes of the equipped actor split away. |
| Soul Destroyer / Cross Ripper Slasher | Soul Destroyer sends a long, single violet crescent straight to the mob, with two glints tracing its rim and no trailing copy. Cross Ripper Slasher sends a spinning triple crescent. |
| Enchant Poison / Venom Splasher / Poisonous Smoke | Venom condenses inward, bursts into droplets or hangs in a low bubbling cloud. |
| Counter Slash / Rolling Cutter | Eleven cuts and a crossing finish sweep across the contact. Rolling Cutter revolves around the caster. |
| Sonic Blow / Cross Impact / Venom Edge | Eight timed blows, a converging X or green streaks punctuate the contact. |
| Meteor Assault (both jobs) | Diagonal cuts rain over a wider area before the finish returns to the contact. |

The outer trails can reach beyond the real area of effect. They do not represent a targeting guide. The simulation continues to select victims and apply damage using the original rules.

## Scope

The 22 field routes are defined in `src/assassin-field-fx.js`. The 15 individual animations live in `src/assassin-signatures.js`. Shared light and trail drawing lives in `src/assassin-light.js`. They cover Envenom and Hiding, all active Assassin and Assassin Cross skills and the active Guillotine Cross skills. The [class field renderer](CLASS-FIELD-FX.md) handles stone throwing, Sand Attack and Detoxify. Basic and critical hits use this style on Thief, Assassin, Assassin Cross and Guillotine Cross.

The field renderer draws shadow and distant arcs before the units, then applies the front edge and contact trails before text. The selected skills bypass older field art so two effects cannot play over one another. Audio and the signed-off gallery source files are unchanged. Six skills carry an extra presentation coordinate on their temporary cast event. No save migration is needed.

Reduced motion keeps the geometry still, fades it and omits actor echoes. Three overlapping Assassin casts reduce the number of secondary strokes and tighten the artwork. The recording uses staged characters and a high-HP target on South Prontera with game audio. The bottom captions are video annotations.

## Checks

Run `node --test tests/fx.test.js tests/assassin-field-presentation.test.js tests/skill-name-popup.test.js` and `npm run test:browser -- tests/browser/assassin-field-fx.spec.js`. The browser check casts Meteor Assault on one target, checks the second monster's HP and samples the visible trail outside the primary contact with damage text hidden. A second check compares silhouettes at three times and measures how much the four buff emblems cover the face at the reference zoom.
