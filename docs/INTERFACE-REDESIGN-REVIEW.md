# Interface redesign review
This branch rearranges the existing game interface without changing combat rules, economy, save format, or access permissions. Legacy navigation stays the default until a release decision. The preview uses `hud-preview=1`; on the preview host, `hud-demo=1&hud-landing=world` opens a disposable local adventurer profile on the redesigned World screen.

- **World:** Overview, Atlas, Field Guide, and searchable Codex. Help stays reachable from Settings and the compact menu. Card references go straight to the owned collection and have an adjacent stacking-rules link.
- **Party:** Adventurers and Pets with existing pet equip, hatch and fusion rules. Quick Skills and Party & Tactics are untouched.
- **Bag:** Equipment, Supplies, Cards, and Materials. Item detail stays beside the list on wide screens and has a return action on phones. Album & Decks uses the existing cloud reader and transaction checks.
- **Camp:** Merchant separates Equipment and Supplies. Equipment has one purchase action inside a comparison inspector. Sell combines one or many eligible copies into the same protected sale review. Forge separates Refine, Enchant, Insignias, and Exchange.
- **Quests:** Compact, claim-first Bounties, expedition milestones, and the MVP record plus field token exchanges.
- **Guild:** Existing player-account guild and Friends; a preview guest cannot change a live guild.

The preview is a bundled review, not a production release. Existing animation helpers, theme palettes, and account gates are retained. The preview does not introduce new pet abilities. Test the signed-in actions with isolated test accounts only.

## Verification entry points
- `tests/browser/interface-redesign.spec.js` exercises the shell and purchases, sale confirmation, inspection, Forge workspaces, Bounty accept, and location/collection routing at 1440, 1024, 390, and 320 pixels. Set `RT_REDESIGN_PUBLIC` to exercise the public preview with its real assets.
- `tests/browser/field-hud-preview.spec.js` covers the portrait Restock → return → resume hunt flow and legacy navigation isolation.
- Run `gear-enchant-signed-in.spec.js` with `RT_ENCHANT_REDESIGN=1`, `card-collection-cloud.spec.js` with `RT_CARD_REDESIGN=1`, and the Guild management entry in `guild-focused-176.spec.js` with `RT_GUILD_REDESIGN=1` to run the same transaction scenarios through the new routes. No real account is used.
