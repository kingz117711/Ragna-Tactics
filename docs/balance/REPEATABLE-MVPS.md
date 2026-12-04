# Repeatable solo MVP encounters

The ten consent-only field MVPs appear on the first active solo tick; loading
and background settlement cannot opt characters into a fight. The four
dedicated expeditions (Baphomet, Phreeoni, Thanatos and Eremes) retain their
authored combat, party requirements, bodyguards and telegraphs.

A real defeat draws a per-boss delay of 900–2,700 seconds inclusive. The draw
uses the existing seed plus a boss identity and persisted per-map defeat
counter, without taking a separate draw from the gameplay/loot RNG. Saving
stores the exact remaining duration and defeat counter. Active simulation
spends the duration even when the camera is elsewhere. Hidden-tab catch-up
and closed-tab settlement do not spend it. Returning to a cleared dedicated
expedition early does not regenerate it. Older cleared saves have no new
timer; they retain their loot and first-clear credit and reopen on the next
active expedition entry.

The repeat field MVP retains the established owner payout, existing card
roll, anti-carry guard, and one-time first-clear boost. Dedicated repeats pay
normal combat EXP, Zeny, materials and existing random drop rolls. Existing
MVP card rolls stay 1%. Baphomet's Sanctuary relic and first-clear credit,
and the regional expeditions' guaranteed equipment and Elunium, are paid
only once. Returning bosses start a fresh fight and do not inherit the
previous kill's threat, statuses or telegraph.

These clocks and rewards belong to the player's solo save. There is no
server-wide timer or co-op change.
