# Field card coverage
Ragna Tactics gives most regular monsters their own collectible card. The
coverage expansion uses the pinned rAthena Renewal drop table and the matching
Ragnarok client card illustration index. Runtime changes are bounded tabletop
style effects for Ragna Tactics, not copied client scripts. A card's signature
applies once per adventurer. Weapon/armor socket rules are unchanged.

Each defeat of a card-bearing enemy uses one chance based on its encounter type:
normal 2%, elite 1.5%, miniboss 1%, and MVP 1% (including Phreeoni).
Phreeoni's card is no longer guaranteed. Identical monster variants may drop the
same card; that does not add a separate item or let the same signature stack.
These are Ragna Tactics rates, not the rates in the rAthena reference.
Monsters without a card still cannot drop one.

There are 97 new cards: 18 individually reviewed starter/field cards and 79
additional verified ordinary or existing miniboss drops with genuine 300×400 art. [Verified
mappings](card-coverage-verified.json) records the larger batch's exact source
item, monster, art, and rate. [Remaining coverage](card-coverage-remaining.json)
separates true MVP reward candidates and uncertain/custom identities. Existing Field MVP availability, eligibility, and ordinary non-card rewards are unchanged. An eligible MVP clear can roll a defined card once for the owner's inventory, not once per character. Combat pacing is unchanged.

## Lossless asset size
The 97 new illustrations stay 300×400 PNGs. An exact indexed palette keeps
the same decoded RGBA bytes and reduced this batch from 7,373,488 to 5,540,710
bytes (24.9% smaller). Legacy assets are not recompressed by this pass.

The shared runtime asset index is serialized without indentation; this keeps
its parsed values identical while avoiding a payload size regression.
