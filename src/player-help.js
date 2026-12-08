// Read-only player reference. Build presets stay in the character's Skills tab.
const chapters = [
  ['First expedition', `
    <ol>
      <li>Select your two Novices in the roster and use <strong>Deploy</strong> in South Prontera. Follow <strong>Expedition Goals</strong>. A sturdy fighter and a healer make a forgiving first party.</li>
      <li>Base Level unlocks equipment; Job Level earns skill points and unlocks promotions. At Novice Job Lv. 10, open <strong>Sheet → Job</strong> to pick your first class.</li>
      <li>Bring HP and SP potions, and use <strong>Auto-battle</strong> to choose targets and range. Use <strong>Move</strong> to reposition. To recover a fallen adventurer, use <strong>Revive now</strong> in the roster when available.</li>
    </ol>`],
  ['Choose and train a build', `
    <p>Open <strong>Sheet → Skills → Class Dependency Tree &amp; Build Presets</strong> and expand a preset’s <strong>Player build guide</strong>. <strong>Review Auto Skill Allocation</strong> trains skills; it does not set your combat priorities. Put upkeep skills in <strong>Auto-Buff Upkeep</strong>. In <strong>Stats</strong>, <strong>Auto-allocate</strong> previews point spending before you confirm.</p>
    <ul>
      <li><strong>Guillotine Cross:</strong> Dual daggers use the shield slot and add attack power, not another hit. Use a katar for Rolling Cutter into Cross Ripper Slasher.</li>
      <li><strong>Sura:</strong> Enter MVP fights with high SP for Asura Strike. When Asura is slotted in its build, auto-cast protects its MVP SP reserve. Manual casts can still spend it.</li>
      <li><strong>Warlock:</strong> Put Fire, Water, Lightning and Stone summons on Auto-Buff for Tetra Vortex. A simpler area rotation is easier to maintain against ordinary packs.</li>
    </ul>`],
  ['Gear and Refining', `
    <p>Compare upgrades in <strong>Sheet → Gear</strong> or review <strong>Auto Gear</strong>. Check weapon type, card slots and set bonuses. Gear above Base Lv. 80 is earned from combat rather than bought from the Camp Merchant.</p>
    <p>At camp, open <strong>Personal Bag → Refining</strong>. Check cost and chance before committing. A failed attempt spends the displayed cost and can drop the rank by one, but the item and cards stay intact. Reaching <strong>+10, +14 or +17</strong> protects that rank as a floor. The max is <strong>+20</strong>.</p>
    <p>To sell unworn gear, open <strong>Merchant → Sell</strong> and review the selection and Zeny payout in the <strong>Trade-in desk</strong>.</p>`],
  ['Pick a field and fight MVPs', `
    <p>Use <strong>World Atlas</strong> to search by map, monster or farming goal. Try <strong>Raccoon Leaf</strong> for the Smokie route in Payon Bamboo Grove, or use <strong>Field Guide</strong> to look up a monster. An easier map can be better if your party clears quickly without draining potions. In <strong>Juno &amp; Hugel → Nogg Caldera 2F</strong> (Lv. 104–111), an ordinary kill has a <strong>3.5%</strong> chance to reward one Oridecon. Nogg Road 1F does not have this added drop.</p>
    <p><strong>Crucible Ring party tip:</strong> After one adventurer returns from camp, select the party and use <strong>Move</strong> to meet in the central passage near the middle of the map. Once everyone is close together, use <strong>Resume</strong>. Fighting on opposite sides of the dungeon can leave a party member out of EXP-sharing range.</p>
    <p>Watch the boss warning and ground marker. For Thanatos, <strong>Soul Rupture</strong> means leave the red circle; <strong>Memory Seal</strong> means move into the safe center or beyond the outer ring. Wait for the attack to finish before returning.</p>`],
  ['Cards, Deposits and Decks', `
    <p><strong>Codex → Index</strong> lists card effects. <strong>Stacking &amp; Caps</strong> shows stacking limits. In <strong>Personal Bag → Owned Cards</strong>, use duplicates to upgrade a loose card from 0★ to 3★. Socket cards from <strong>Gear</strong> at camp.</p>
    <p>Manage roster-wide bonuses in <strong>Card Album → Deposits</strong> when everyone is at camp. In <strong>Decks</strong>, insert the listed cards and activate the completed deck for a party at camp. The lowest card rank sets the bonus. Each copy can be used in only one place.</p>`],
  ['Save and switch devices', `
    <p>Use <strong>Settings → Leave game → Save &amp; leave</strong>. Wait for cloud save confirmation before closing or continuing on another device. If the save fails, retry or <strong>Download backup</strong> before leaving. A downloaded backup is not a cloud save. If asked to compare copies, check which has your latest progress before choosing.</p>`],
];

export function playerHelpMarkup() {
  return `<section class="player-help" aria-label="Player handbook">
    <div class="first-run-launch"><p class="player-help-intro">New to Ragna Tactics? Start with your first expedition, then open the topics you need.</p><button type="button" data-tour-action="open">Play the quick walkthrough</button></div>
    ${chapters.map(([title,body],i)=>`<details${i===0?' open':''}><summary>${title}</summary><div class="player-help-copy">${body}</div></details>`).join('')}
  </section>`;
}
