# MVP placement and reward direction

## Owner decisions

- Build the MVP encounters on existing farming maps, live/active play only, not during offline settlement. MVPs **roam but do not attack ordinary farmers unless engaged**; routine farming and incidental area skills must not pull them unintentionally.
- If a proposed MVP already appears as a weaker miniboss on its map, replace that miniboss with a suitable different miniboss rather than have two copies of the same boss; preserve the field's miniboss-token opportunity and progression. Migrate old field saves without deleting earned tokens, kills, loot or characters.
- Owner-approved design direction from earlier discussion: independent per-owner loot and tokens; split each owner’s EXP among eligible participating characters, apply the 20-level protection; 10-minute per-owner/per-boss rewarded-clear cooldown; unlimited unrewarded attempts; first-clear bonus. No offline MVP combat or rewards. Actual probabilities, token exchange and tuning are provisional. Multiplayer is not implemented; local save logic cannot guarantee future multi-owner security.

## Proposed first roster

These are proposed MVP placements, not implemented MVP encounters. The five duplicate minibosses have now been replaced; see `BUILD-ROADMAP.md`. Map band is normal farming level, **not** MVP challenge level or a promise that an unprepared solo character can defeat it. Distinguish real RO map matches from adaptations.

| MVP | Ragna Tactics map (RO map code) | Match and considerations |
|---|---|---|
| Golden Thief Bug | Culvert Deep Drain 4F (`prt_sewb4`) | RO exact map; early-field location, but an endgame encounter must be avoidable. |
| Eddga | Payon Tiger Foothills (`pay_fild10`) | iRO and Origin use Payon Forest; some classic sources list `pay_fild11`, so versions differ. Replaced `eddgaBoss` with Foothill Bigfoot. |
| Drake | Corsair Captain’s Quarters (`treasure02`) | RO Sunken Ship 2, also Origin's Sunken Ship. Replaced `drake` with Corsair Specter. |
| Osiris | Pyramid Royal Crypt 4F (`moc_pryd04`) | RO Pyramid 4. |
| Pharaoh | Sphinx Inner Sanctum 5F (`in_sphinx5`) | RO Sphinx 5. |
| Orc Lord | Orc Village Kraal (`gef_fild10`) | RO Geffen Field 10 / Orc Village. |
| Dark Lord | Glast Heim Churchyard (`gl_chyard`) | RO Churchyard. Replaced `darkLord` with Churchyard Wraith. |
| Ifrit | Thor Volcano Core 3F (`thor_v03`) | RO Thor Volcano 3. Replaced `ifrit` with Volcano Salamander. |
| Detardeurus | Abyss Dragon Hoard 3F (`abyss_03`) | RO Abyss Lake 3. |
| Gloom Under Night | Sanctuary Inner Chancel (`ra_san05`) | RO Rachel Sanctuary 5. Replaced `gloomUnderNight` with Chancel Sentinel. |

Hatii is a possible later addition: RO places it on Lutie Field, which is not currently an existing map; putting it on the Audhumbla Steppe or Ice Titan’s Pillar would be an explicit adaptation, not a faithful map match. The existing `hatii` miniboss would also need a replacement if Hatii is introduced as an MVP.

## Source notes

- [iRO Wiki: MVP](https://irowiki.org/wiki/MVP): original RO maps and varying time windows for many candidates. [Ragnarok Travels MVP](https://wiki.ragnaroktravels.com/wiki/MVP) and iRO differ on Eddga's field numbering; do not pretend those versions agree.
- [BraveRO: Monsters](https://brave-ro.com/wiki/index.php/Monsters): Culvert 4, Pyramid 4 and other normal RO locations. [RateMyServer: Dark Lord](https://ratemyserver.net/onmap.php?m_id=1272&m_name=Dark+Lord): Churchyard rather than `gl_church`.
- [Ragnarok Origin Bestiary](https://gamerjournalist.com/ragnarok-origin-bestiary-all-monsters/): Eddga in Payon Forest and Drake in Sunken Ship. This is a third-party Origin list, not evidence that all other RO maps are identical in Origin.
- [Ragnarok Origin Global MVP guide](https://roo-global.gitbook.io/guide/game-wiki/mvp-boss-system): team and personal rewards and contribution scoring. Origin also has daily reward limits; those are **not** adopted here. An [official Origin update](https://roglobal.com/news/345) describes a 60-minute respawn change, so source timings are version-dependent, not a default for this game.

## Outstanding build requirements

Distinct authentic boss sprites/animations and meaningful counterplay; nonaggression and no incidental targeting; normal field farming during offline settlement; reward gating and persisted first clears; boss cooldowns and MVP-specific manual revive behavior; wipe, retreat, save/reload, spawn, timing and migration tests. Existing boss-map rewards are legacy and have not yet been replaced by the proposed owner reward system. MVP stats, cooldowns, drops and token prices need player testing after implementation.
