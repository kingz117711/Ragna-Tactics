# Genetic cart line (review draft)

The [pinned rAthena Renewal skill tree](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_tree.yml#L3583-L3604) and [skill data](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/skill_db.yml#L28405-L28508) supply the classes, ranks and prerequisites. The reference's [Tornado damage implementation](https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/src/map/skills/merchant/carttornado.cpp#L13-L35) ties its power to Remodeling and cart load. Ragna does not simulate separate cart equipment, carry weight or cannon ammo.

- Remodeling (5 ranks) adds 0.08× ATK per rank to Tornado's coefficient and 0.10× ATK per rank to Cannon's; it does not raise generic skill power.
- Tornado (10 ranks) needs Remodeling 1 and sends three attack packets around the caster. No enemies in range means no SP cost.
- Cannon (5 ranks) requires Remodeling 2 for new training. Learned ranks from existing saves still work. Radius-4 splash is centered on its ranged target; the existing Cannon visual and its provenance are unchanged.
- Boost (5 ranks) requires Remodeling 3: +12–24% personal movement for 18 seconds and 10 more seconds before recast. It changes neither ATK nor attack speed and does not affect allies.

## Effect sourcing

[roBrowserLegacy's pinned effect routing](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L1065-L1067) and [effect definitions](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Effects/EffectTable.js#L24056-L24108) distinguish the upper and ground layers. Original reference paths include `new_cart_tornado/new_cart_tornado/new_cart_tornado.str`, `new_cart_tornado/new_cart_tornado_bottom/new_cart_tornado_bottom.str`, and analogous `new_cartboost` paths. Related Tornado textures are cataloged on the [GGH 2025-06-19 gallery](https://www.divine-pride.net/Gallery/GGH/2025-06-19). The gallery is a reference, not redistribution permission.

This patch delivers original procedural Canvas effects only: a three-pulse wind funnel/ground ring for Tornado, and an underfoot ring with outward slipstreams for Boost. They are labeled **Custom**. No newly sourced third-party binary, audio or texture is bundled.
