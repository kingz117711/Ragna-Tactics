# Ragna Tactics playability UI

## Design references and decisions

- [Xbox Accessibility Guideline 112: UI navigation](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112) emphasizes consistent positions and predictable focus. The five World hubs share a fixed-height shell, a visible title and Close button, and one content scroll area. Changing sections does not slide the shell or move Close. Region browsing is vertical; Atlas search stays available for known destinations. The larger Close and region controls also work on phones.
- The [W3C modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) gives dialogs a visible close control, Escape, containment of keyboard focus, and a return to the invoking control. Buttons follow that model. A deliberate backdrop click also closes World hubs, but an inside-to-outside drag does not.
- The [FINAL FANTASY XIV equipment comparison guide](https://na.finalfantasyxiv.com/uiguide/equipment/equipment-compare/equipment_compare.html) and [gear preview guide](https://na.finalfantasyxiv.com/uiguide/fashion/equipment-try/equipment_test.html) separate inspection from purchase/equip. Merchant, Bag, Forge and Vault expose authentic item icons and tap/keyboard disclosures. Worn/refined state, price, and missing ingredients show before the action; inspecting an item does not execute it. Ragna Tactics does not simulate a gear appearance preview where no equipped sprite exists.
- [FINAL FANTASY XIV companions](https://na.finalfantasyxiv.com/a_realm_reborn/system/companions/) provides an example of visible companions and differentiated roles. The current change only clarifies existing Ragna Tactics pets, hatch odds, swaps and fusion ingredients. Our recommended gameplay next step is a visible follower with a species journal before any new combat power. The [pet proposal](PET-SANCTUARY-PROPOSAL.md) separates that from optional fusion and balance changes.

## Game-specific decisions

- A fallen adventurer has a labeled Recovery button in the roster and an entry on the current field. It presents in-place revival, the eligible teammate's learned Resurrection, or recall to camp. Recall takes the existing three seconds and leaves the adventurer down until camp recovery. Existing revive costs, cooldowns and healing remain in place.
- Explicit Move orders are 18% faster. Chasing, retreat duration, farming, and other movement modes are deliberately unchanged. This was chosen to improve responsiveness without altering farming pace or combat.
- Panning, zooming, following and minimap navigation stay near the playable diamond, with small framing padding. The outskirts use a muted map-board surface beyond the native terrain rather than more apparently playable terrain. The terrain and routes themselves are unchanged.

## Quick playtest

Open the draft preview in guest mode. Do not use real credentials on a preview.

1. Try a normal long Move order and then a farming assignment. The explicit command should feel faster; farming speed should not.
2. On a fallen roster card, open Recovery. Check the usual revive, an eligible teammate's Resurrection with resource information, or recall followed by Recover at camp.
3. On a phone, choose one of the last Atlas regions, switch to another World hub, then use Close, Escape, or the backdrop. The window should keep its position and the map should not pan as a side effect.
4. Inspect an item and a forge component before acting. The icon, price or requirements should be visible without buying or consuming anything.
5. Open Pets, then Incubator and Fusion. Check the displayed odds and the companions fusion would consume.
