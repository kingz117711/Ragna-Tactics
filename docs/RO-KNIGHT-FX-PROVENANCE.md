# Knight effect phase references

The [pinned client skill table](https://github.com/MrAntares/roBrowserLegacy/blob/2f9a9d6cf5b04a8ac7a44077080772046e15bcb7/src/DB/Skills/SkillEffect.js#L185-L197) separates caster and recipient effects:
- Pierce: caster `pierce.str` (EF148), target `earthhit.str` (EF147).
- Brandish Spear: caster `brandish2.str` (EF144), target `brandish.str` (EF70).
- Bowling Bash: caster `bowling.str` (EF149), target `lens1.tga` (EF1).

The two new books were baked from the pinned LeeClient STR/texture dependencies listed in `src/ro-skill-vfx.json`. The existing Pierce and target books are reused, not resynthesized. At 20 fps the new flipbooks retain the source phases with the original duration caps. Nothing dispatches extra hits or changes the damage budget.
