# Ragnarok-inspired MVP skills for a multi-adventurer party

Source: [rAthena Renewal mob skill database at 1c33058](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/mob_skill_db.txt).
The relevant skills also appear in the [pre-Renewal database](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/pre-re/mob_skill_db.txt).
These emulator records are references for Ragnarok's skill choices, not an
official retail mechanics specification. Ragna Tactics deliberately changes
timing, shapes, damage and controls for a real-time auto-combat party.
The existing native boss sprites and existing combat effects are reused; no
new texture or audio payload is added. The effects are previews of the new
mechanics, not claims that every cast uses its original retail animation.

| Field MVP | Skill reference | Ragna Tactics attack and response |
| --- | --- | --- |
| Golden Thief Bug | Fire Ball, Reflect Shield | Alternate a readable ground blast with a brief shield. Hold close attacks until it drops; ranged attacks can continue. A close attacker rebounds once per window. |
| Eddga | Demonstration | A burning patch remains for three ticks. Move the team and stay off the ground, rather than juke back immediately. |
| Drake | Water Ball | A narrow forward volley repeats in the same lane. Sidestep and wait for both hits. |
| Osiris | Venom Dust | Alternate a safe-center seal with a marked poison patch that pulses twice. Moving into the center is useful for one cast, not the other. |
| Pharaoh | Thunder Storm, Dark Blessing | Separate marks track each engaged adventurer until the last 1.2 seconds. Spread before they lock, then exit. Overlap can hit twice. |
| Orc Lord | Shield Charge | A separate, wider charge lane. Move sideways; the boss advances only along the part of the lane it can physically reach. |
| Dark Lord | Meteor Storm | Multiple individual impact zones, with walkable gaps where possible. Find a gap or stun during the wind-up. |
| Ifrit | Earthquake | Three shock pulses. Nearby joined adventurers share the hit; outside the area is safe. |
| Detardeurus | Fire Breath | The marked breath cone changes direction for the second sweep. Read the second mark rather than stand still after the first dodge. |
| Gloom Under Night | Sight Rasher, Fire Pillar | Alternate a safe-center ring with separate fire-pillar impacts. Staying near the boss is not a universal answer. |

## Party controls

Auto-attack and support run as usual between casts. During a warning,
**Move team**, **Spread team**, or **Stack or exit** prompts for a destination
chosen by the player; **Hold fire** is immediate. Only joined, living
adventurers in the fight receive the order. They resume focus after the
telegraph, unless the player gives a different order, retreats, leaves, or the
fight ends. No destination is selected automatically and hazards still land if
the player gives a bad order or reacts too late. Ordinary farming, offline
safety and the dedicated expedition encounters are unchanged.

## Difficulty and verification

The chosen late-boss skills carry more failed-mechanic damage, separate from
base HP and ATK. The latest single-seed trained duo tests showed a clear
consequence to positioning: Dark Lord's minimum character HP was 29% without
a reaction vs 62% when reacting, and Orc Lord's was 40% vs 60%. The stronger
incoming pattern test still cleared all four selected fights with this duo;
that is evidence the fights are viable, **not** evidence they are hard enough
for every build. Check stronger and weaker parties, and solo clearability,
when tuning stats. The late attack-level multipliers do not change stored
monster base HP/ATK, drops, or Base EXP.

Focused tests verify the shield actually blocks melee, the manually controlled
team pauses and resumes, Earthquake actually shares damage only with nearby
joined allies, lanes and other shapes use real world geometry, and saves
keep the committed warning. Browser tests check the new warning and visible
Move team control in play. Production field MVP spawning remains off.
