# Renewal job mechanics in Ragna Tactics

> Historical balance snapshot: GX Rolling Cutter/Ripper behavior has since changed. See `docs/SKILL-FIDELITY-PLAYBOOK.md` for current behavior.

These skills use the [iRO Warlock guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=40),
[Sorcerer guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=46),
[Rune Knight guide](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=39),
[official level-expansion changes](https://renewal.playragnarok.com/news/updatedetail.aspx?id=333), and the
[pinned Renewal tree](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_tree.yml).
The game adapts targeting, durations, rank unlocks, unsupported prerequisite skills and
resource costs. It does not import Prontera Grind gameplay or claim retail damage numbers.

- **Warlock:** Soul Expansion, Crimson Rock, Frost Misty, Jack Frost, Hell Inferno,
  Earth Strain, four elemental summons, and Tetra Vortex. Using an orb spell grants one
  timed sphere of that element; Tetra requires and spends all four. Orb prep is
  fight state, not saved inventory. Tetra's four hits use different elements and its
  splash unlocks at rank 6. Frost Misty sets up Jack Frost. Earth Strain needs a clear
  lane. Crimson Rock knocks ordinary mobs back only along valid floor.
- **Sorcerer:** Earth Grave, Varetyr Spear, Cloud Kill, Poison Buster, and Spell Fist.
  Cloud Kill poisons targets initially inside the area instead of leaving a persistent
  floor hazard. Poison Buster only hits an already-poisoned target and consumes that
  status on a landed blast. Spell Fist adapts the pre-cast bolt conversion to Tactics:
  the strongest learned bolt element powers a limited number of the user's basic hits;
  it is not a party attack buff.
- **Rune Knight:** Enchant Blade, Sonic Wave, and Wind Cutter. Enchant Blade affects
  only the user’s basic attacks, scaling the bonus with MATK. Sonic Wave has real
  reach from outside normal weapon range. Wind Cutter sweeps the caster's immediate
  area and pushes ordinary mobs away without moving elites or bosses.
- Existing skill IDs, ranks and direct cast timers are unchanged. Adapted prerequisite
  roots use present equivalents (e.g. Stone Spike for Earth spells); no completed
  save migration is required for these additive rows.

FX are existing Tactics cues in this mechanics pass. The separately requested comparison
should include only newly added rows, label missing matches, and leave the earlier picks
intact. Do not treat the current cue or a matching icon as native visual coverage.

## Physical builds and shared training

- **Royal Guard:** the Lance kit uses Banishing Point, Cannon Spear and Overbrand;
  Prestige Shield uses Shield Press and actual personal mitigation for ordinary
  attacks. Weapon and shield requirements are checked by both actual cast routes.
- **Guillotine Cross:** retain the approved Dark Illusion and Cross Ripper Slasher
  IDs. The katar build spends Rolling Cutter charges. Dark Claw and Hallucination
  Walk support the closer pressure/defense playstyle without ignoring MVP warnings.
- **Shadow Chaser:** Fatal Menace hits twice with a dagger; the existing bow branch
  uses Triangle Shot, preserving prior trained ranks. Official title/ownership
  cleanup of Triangle Shot needs to account for Stalkers who already learned it.
- **Sura:** Rising Dragon creates a bounded spirit-sphere pool; Tiger Cannon
  actually spends spheres and a portion of personal HP. Rampage Blaster spends
  spheres on a caster-centered burst; Knuckle Arrow closes only across clear floor
  and supports a non-sphere basic-attack build.
- The new combat presets are opt-in. Earlier learned ranks remain intact and older
  builds stay selectable. Promoted jobs retain their paid ranks without spending
  the new job's points. Legacy inherited ranks are credited once on save load.
- Early player reports point to genuinely different builds, rather than one dummy
  rotation: Ranger bow vs auto-Warg, Sorcerer ranged caster vs physical-range
  Spell Fist, and Royal Guard spear attacks vs other branches. We used these as
  playstyle references, not copied retail gear requirements or damage percentages.

## Initial build tuning

Run `node tools/balance-research/renewal-build-probe.mjs` for three seeded
60-second fixtures on the same clustered training targets. The archived
targets do not fight back; party injury is injected equally across runs.
These compare the project's rotations and mana pools, not live-world DPS
rankings or proof that all classes are balanced.

- Archbishop Holy burst averaged 87k damage, the mace/Duple build 41k with
  199 SP at its lowest, and Covenant 38k while recovering an injured ally
  to 60% health after repeated damage (Holy finished at 1%). The mace path
  also supplied emergency healing. The barrier's actual absorption is
  independently covered in the browser/gameplay test suite.
- Sorcerer Poison Burst and Spell Fist averaged roughly 73k and 88k in this
  setup. Poison works safely at range; Spell Fist spends less SP but now
  requires closing into actual melee reach to attack.
- Different results on clustered vs split mobs, bosses with moving tells,
  realistic incoming pressure, and earlier gear/loadouts remain tuning work.
  Tetra still runs mana-low in extended casting; leave its higher-cost
  burst distinct from the Frost build and test its single-target matchup next.
- The individual branch probes also measure Rifle/Revolver and Ninja
  rotations, three actual Ranger routes, and Cart/Plant/Axe/Mado choices.
  Don't count a legacy recommended card as a verified viable build.
