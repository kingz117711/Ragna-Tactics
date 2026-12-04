# Camp workflow pass

- On desktop the Charcoal exterior uses the Journal/Camp material family. The map canvas, mobile frame and Light theme are unchanged.
- Merchant Buy shows shared counts inline and links readers to Personal Bag → Travel Supply to distribute purchases. The four higher SP potion variants have distinct original vector bottles; no buy price, effect, level limit, or carry cap changed.
- The Merchant Sell tab searches exact unworn copies. Refined, socketed or affixed gear requires confirmation before a sale; equipped items cannot be sold. Sale destroys socketed cards, while refinement breakage follows the existing rule that returns them to storage.
- Personal Bag lets the player select an item first and then choose who equips it without changing the roster selection. Travel Supply has a full-width view of shared stock and each character's carry.
- Refining uses a separate equipment selector, compact materials, and an original anvil animation and sound. The reference was [Prontera Grind's refinement theater](https://github.com/KzeR7/Prontera-Grind/blob/f47bf27e3092c385ba050da1cdb2fde4176f5183/index.html#L8519-L8605) and its [item and cost summary](https://github.com/KzeR7/Prontera-Grind/blob/f47bf27e3092c385ba050da1cdb2fde4176f5183/index.html#L10742). No reference assets or source logic were copied. Odds, costs, and outcomes remain owned by the same game command. Sound can be switched off at the forge; reduced motion disables movement in the theater.
- Forge & Vault distinguishes crafting and stored gear, and jumps directly to Forge, Vault or Rewards. Pet eggs have different silhouettes/patterns alongside their written grades.

## Follow-up: roll comparison and reference forge assets

Each equipment copy now shows its refine rank, all rolled affix values, and
filled sockets/card names in both Bag and Refining. The Forge picker searches
those fields and selects exact item instances. Advanced ore exchange and field
materials are visible without expanding sections. The requested original
Prontera Grind hammer, anvil and sounds replace the first-pass approximations;
the chosen item's own icon remains on the anvil. Icon and audio byte sources
are in the asset manifest. All 23 insignias have individual art and the
Forge/Vault/Rewards jump row scrolls away with the content.
