# Expedition journal preview

On the branch preview, use `?skip-login=1&ui-preview=atlas` or `?skip-login=1&ui-preview=camp`. Atlas and Camp use the game's existing field art and item icons. The World menu retains Escape, backdrop dismissal and keyboard focus restoration. Search and mobile width were checked in Chromium at 390px. Camp controls and transactions are unchanged.

## Review revision: Charcoal Glass

- The management frame stays the same size as you switch tabs or inspect an item. Escape, Close and a backdrop click dismiss the hubs; panel and tab motion follows the player's reduced-motion preference.
- Atlas routes, search, and destination results share one scrolling surface. Field Guide pairs monster search with its Element filter. Pets use a fixed shell and paged Kennel.
- Camp racks have a reserved comparison panel. Trade-ins are searchable and paginated. Personal Bag has Equipment, Refining and Owned Cards views; unknown or unowned cards are not shown as stock.
- Camp Supply buys to shared stock. Each adventurer carries up to 100 HP and 100 SP potions across tiers at a time. Unallocated stock stays in Personal Bag. [Potion stock](POTION-STOCK.md) covers old saves and auto-use.
- The Guild tab opens Player Guild, with Personal Roster separate. Guest previews show a sign-in notice. Before signed-in staging, deploy the Worker and additive schema to a staging DB (see [Account guilds](ACCOUNT-GUILDS.md)); this is not a live guild activation.
- Posted Hunts are repeatable rather than daily. New postings require 200–300 matching kills; accepted older postings retain their target, progress, and payout. Insignias retain existing item IDs while costs and rewards now scale by region.
