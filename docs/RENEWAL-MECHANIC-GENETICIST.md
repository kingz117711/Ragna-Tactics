# Mechanic and Geneticist Renewal expansion

Sources: Gravity's official [Mechanic](https://www.playragnarok.com/gameguide/classes_skill.aspx?c=42) and [Geneticist](https://www.playragnarok.com/gameguide/classes_skill.aspx?c=49) guides, and the pinned rAthena Renewal [Mechanic tree](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_tree.yml#L4174-L4307) and [Geneticist tree](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_tree.yml#L3580-L3676). The publisher guide is older than the pinned emulator tree; use the pinned tree for ranks and prerequisites (for example, Arm Cannon is 5 ranks here). Range, SP, timing, and damage coefficients are balanced adaptations, not copied iRO numbers.

## Mechanic

- Axe Boomerang and Axe Tornado need Axe Mastery 1 and an equipped axe. Boomerang pushes a normal foe only along valid walkable space. Tornado hits the area around the caster and does not need an enemy lock. Power Swing needs Boomerang 3 and briefly stuns on hit.
- Madogear License opens the Knuckle → Vulcan → Flame/Cold → Arm Cannon path. Each prerequisite uses the pinned ranks; there is no free Mado attack pretending to be a newly learned skill.
- The existing Mado Gear attack is preserved. With License it also enables the suit's added moves for 11 seconds and a small personal movement gain. Boost Knuckle is a ranged single-target shot; Vulcan is a compact burst; Flame damages a forward wedge and burns on hit; Cold Slower freezes targets hit by the coolant splash; Arm Cannon centers its blast on the chosen enemy.
- Repair requires License 2 and active Madogear. It restores 10–24% of the Mechanic's own maximum HP without replacing a party healer. The official guide also allows other equipped Madogear to receive Repair, which this adaptation does not model.

## Geneticist

- Cart Remodeling 1/2/3 opens Cart Tornado, Cart Cannon, and Cart Boost. Remodeling increases hit and output on the two cart attacks only. Tornado deals three hits around the caster; Cannon centers its attack on the distant target. Existing learned Cannon ranks remain usable without retroactively charging prerequisite points.
- Boost gives 12–24% personal movement for 18 seconds, with no party-wide or generic attack bonus. The editable hotbar treats it as self-cast.
- Special Pharmacy is a labeled Tactics adaptation: higher ranks improve personally consumed field HP potions. It unlocks Thorn Trap at rank 2 and Spore Explosion at rank 4. There is no new brewing economy.
- Thorn Trap is placed on the aimed floor, waits up to 10 seconds, then roots and wounds the first normal monster entering it. Spore Explosion follows the living carrier and detonates at its actual position after 1.2 seconds in two damage packets, as in the pinned Renewal skill data. A dead or invalid carrier drops the pending explosion. The renderer shows pending trap/spore markers and saves round-trip an eligible pending field. These attacks neither control protected bosses via Thorn Trap nor bypass field eligibility during offline settlement.

## Limits

The visible new attack cues use current game effects and original simple pending markers. This does not claim imported Ragnarok art or sound. Madogear fuel, ammo, heat, equipment items, and separate on-foot suit graphics are not modeled. Deferred work includes Pile Bunker, Hovering and its movement tree, Mainframe, mechanic turrets, Geneticist advanced botanical attacks, and true brewing/cargo/ammo systems. Original skill points and saved IDs are kept intact.

## Short controlled playtest

At Base 88 / Job 48, three seeds, three durable stationary normal targets,
60 seconds, manual hotbar skills only, no basic attacks or potions:

| Build | Clustered damage | Near + spread damage |
| --- | ---: | ---: |
| Axe | 114k | 63k |
| Madogear | 143k | 88k |
| Cart | 164k | 78k |
| Plant | 85k | 67k |

Both comparisons use the same equipment within each class. Madogear used 33
casts and ended near empty (6 SP) on the representative seed; Axe ended at
231–270 SP. Cart still dominates tight clusters. Plant's damage gap closes on
spread targets and Thorn Trap trades damage for crowd control. This fixture
isolates skill mechanics; it is not a late-game progression or solo-survival
claim.
