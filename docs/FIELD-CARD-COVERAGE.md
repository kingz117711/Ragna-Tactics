# Field card coverage
Ragna Tactics gives most regular monsters their own collectible card. The
coverage expansion uses the pinned rAthena Renewal drop table and the matching
Ragnarok client card illustration index. Runtime changes are bounded tabletop
style effects for Ragna Tactics, not copied client scripts. A card's signature
applies once per adventurer. Weapon/armor socket rules are unchanged.

New ordinary cards use a 0.5% base chance per defeat (roughly one per 200 defeats
on average), not the 0.01% reference rate in those rAthena rows. Old rates stay
unchanged. A few equivalent monster variants drop the same inventory item; they
don't inflate the count or stack the same signature twice.

There are 97 new cards: 18 individually reviewed starter/field cards and 79
additional verified ordinary or existing miniboss drops with genuine 300×400 art. [Verified
mappings](card-coverage-verified.json) records the larger batch's exact source
item, monster, art, and rate. [Remaining coverage](card-coverage-remaining.json)
separates true MVP reward candidates and uncertain/custom identities. No field
MVP reward, spawn, or combat pacing is changed by this patch.

## Lossless asset size
The 97 new illustrations stay 300×400 PNGs. An exact indexed palette keeps
the same decoded RGBA bytes and reduced this batch from 7,373,488 to 5,540,710
bytes (24.9% smaller). Legacy assets are not recompressed by this pass.
