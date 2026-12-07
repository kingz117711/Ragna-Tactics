# Ordinary resale follow-up after #186
The current shop pays the first 5,000 Zeny of each ordinary item's pre-cut resale value plus 35% of the remainder. This candidate preserves the first 5,000 and pays 15% of the remainder. It only changes sale proceeds. A Bone Helm moves from 11,650 to 7,850 Zeny. Ordinary items at or under 5,000 and curated sets keep their exact quotes. Shop prices, kill Zeny, EXP, drops and save layout stay unchanged.

We valued every new equipment instance from the same four-hour native post-combat duo fixtures at both prices. The rate calculation does not simulate any change to who hunts each map, what drops, or which items players choose to sell. Net includes the hypothetical sale of all newly dropped equipment minus restocking consumed potions, excluding sale of cards/materials.

| Route | New gear found | Gear resale current → candidate | Net Zeny current → candidate |
| --- | ---: | ---: | ---: |
| Clock Basement, Lv. 80 duo | 141 | 1,344,147 → 972,304 | 2,294,489 → 1,922,646 |
| Crucible Ring, Lv. 140 duo | 123 | 1,345,944 → 1,006,820 | 2,789,258 → 2,450,134 |

This is approximately 25–28% less equipment resale and 12–16% less total net on these two test runs. Most remaining income is direct kill Zeny; vendor resale alone will not reset the whole economy.

Regression coverage verifies starter and curated set gear retain their old quotes, stale bulk sales cannot discard inventory or credit a stale quote, and a changed auto-sell item waits for the new price to be approved. No player account was used in testing.
