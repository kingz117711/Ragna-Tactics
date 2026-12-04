# Playable Renewal support branches

These are gameplay additions and internal balance numbers, not an original-art
claim. This change uses existing game presentation fallbacks and adds no FX,
recordings, sprites or copied asset bytes. A new-only FX comparison can use
the ten IDs below once the other gameplay lanes are integrated.

Primary behavior references:
[official Arch Bishop skills](https://renewal.playragnarok.com/gameguide/classes_skill.aspx?c=44),
[pinned rAthena Renewal skill tree](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_tree.yml),
[pinned rAthena Renewal skill definitions](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_db.yml).
Where a prerequisite is not yet in the game, the local tree retains a playable
existing prerequisite instead. We do not add unimplemented skill rows or delete
or retrain existing ranks.

| Game ID | Actual effect | Deliberate differences from reference |
| --- | --- | --- |
| `adoramus` / AB_ADORAMUS | Target-centered Holy MATK splash. Successful damage can Blind and Slow. | Combined impact, capped at three enemies, no gemstone/nearby Acolyte requirement. Local gate: Magnus 1 and Judex 5; no Ancilla yet. |
| `duple_light` / AB_DUPLELIGHT | Timed self-only proc. Successfully landed melee basics trigger alternating ATK and MATK Holy follow-ups. | Local timed probability/damage; no ranged procs, and proc itself cannot chain another. Requires Aspersio 1. |
| `epiclesis` / AB_EPICLESIS | Fixed cast point. Revives fallen party members there on cast, then nearby conscious party members get HP and SP every 2s. | Uses the game’s standard revive HP, local radius/duration and no reagent or temporary max-HP boost. Highness Heal 1 and High Sanctuary 1; no Ancilla yet. |
| `highness_heal` / AB_HIGHNESSHEAL | Single-ally large heal; auto chooses the most wounded eligible member and does not spend it on a scratch. | Coluceo Heal 3 stands in for the unimplemented Renovatio link. |
| `praefatio` / AB_PRAEFATIO | Party shield; a finite hit count and HP budget actually absorb ordinary monster blows. | Does not negate boss telegraphs, arena damage or PvP. Requires Kyrie 1. |
| `metallic_sound` / WM_METALICSOUND | Two neutral MATK strikes directed at a chosen enemy. | Monsters have no SP pool to drain. Requires Reverberation 5. |
| `reverberation` / WM_REVERBERATION | Enemy-centered compact MATK splash. | Neutral element and grouped impact; no arrow selection or ammo system. Requires Dissonance or Ugly Dance 5 in the correct ancestry. |
| `great_echo` / WM_GREAT_ECHO | Aimed ground physical splash; nearby performing party members strengthen it. | Still casts solo at base strength. Upper bonus is bounded; no throat-candy or ally resource mechanic. Requires Metallic Sound 1. |
| `gloomy_day` / WM_GLOOMYDAY | A targeted enemy debuff, no damage. Slows basic-attack cadence and active field-boss spell windups but not guard expiry. | PvE approximation of cast/SP interference; monsters cannot pay skill SP and the game has no PvP support target. Musical/Dance Lesson 3 in lieu of the unimplemented performer prerequisite chain. |
| `swing_dance` / WA_SWING_DANCE | Wanderer party move speed and ASPD bonus, no change to ATK or MATK. | Local rank scaling and duration, no weapon lock. Dance Lesson 3 stands in for Lullaby. |

Arch Bishop has three separate options: Adoramus Exorcist (MATK Holy magic),
Covenant (barrier, emergency healing and positioned recovery), and Duple Battle
Priest (short melee range, landed basics with a proc, and emergency
Highness Heal). The Mace Battle Priest build is selectable one class earlier
using already real Mace Mastery, Aspersio and Heal. Added explicit rotations
do not fall back to the generic +ATK buff. Existing build names and rank IDs
remain. Support effects are temporary and clear on map change, death or reload.

Local deterministic Lv50 fixture results (not the leveling or live-server
benchmark): Highness Heal rank 3 restored 432 HP for 37 SP to the selected ally.
Epiclesis rank 3 restored a downed party member, then the first 2.15 s gave
21.5 HP and 9.5 SP including baseline regeneration. A two-skill rank-5
Minstrel rotation asserted four real cast cues, 8,068 target damage and 107.4
net SP spent over 12 s against an isolated, high-HP synthetic test target.
