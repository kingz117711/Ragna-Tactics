# Combat HUD proposal

Decision requested: try a separate, playable combat-controls preview. Nothing in this
proposal changes the current Orders, party movement, skills, or save data.

## Put the immediate choices on the battlefield

- **Party strip:** Portraits with HP/SP, role, and activity. Click one to make them
  the active adventurer. Show a distinct outline for this adventurer, even if a group
  is selected. Switching adventurers switches the hotbar, not the party's deployment.
- **Skill bar:** Four assignable slots per adventurer, visible cooldown and SP states,
  with a clear name/icon on every slot. Assign learned active skills in the character
  Skills view. Keep these separate from Auto-Combo's priorities. Do not bind slots to
  roster numbers or silently inherit a stale cast when switching characters.
- **Target:** Small name/HP panel and clear outline on the selected foe. Click a mob
  to target it, then press 1–4; or press 1–4 first and click to confirm the aim.
  Self skills cast directly; area skills show a footprint and require a floor click;
  ally skills accept a valid ally or their portrait. Escape cancels aim, not the
  whole party's orders. Use the same bar and tap-to-aim on touch.
- **Compact orders:** Follow / Hold / Farm and Retreat. Leave Deploy/Recall and
  party assembly in management. Make it explicit whether an order affects only the
  selected adventurer or their party. Group selection is never a shortcut to cast
  the same skill on everyone.
- **Tactics drawer:** Show automation status near the portraits, but move formation,
  targeting, hunt area, healing and retreat thresholds, and auto-combo settings into
  one drawer. A deliberate manual cast temporarily wins over that adventurer's
  automation; companions continue their own orders. Don't rewrite farming presets.

## Preview gate

Start with test characters for an enemy skill, a self skill, a ground AOE and an
ally heal. Show out-of-range, cooldown, SP, and blocked-ground feedback without
consuming the skill on invalid input. Keep aiming active for correctable errors.
Cancel on character/map switch, defeat, retreat, or opening a menu. Ignore hotkeys
while typing, in dialogs, with modifier keys, or on key repeat. Verify manual action
doesn't pause another character, resume stale farming waypoints automatically, or
retarget unrelated parties. Show a phone-width tap version with the same behaviors.

The current app has a canvas hit test and a field auto-skill button; the simulation's
generic manual skill command uses the current target and does not specify a chosen
slot or aim point. A real preview therefore needs an explicit validated cast command
in the simulation, not just keyboard shortcuts wired to the existing button.
