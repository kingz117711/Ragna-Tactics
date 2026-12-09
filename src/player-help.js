// Read-only player reference. Build presets stay in the character's Skills tab.
import {MAPS, mapLevels} from './data.js';
import {MERCHANT_EQUIP_MAX} from './progression-loot.js';

const mapLink = id => `<button type="button" data-guide-map="${id}">View ${MAPS[id].name} ↗</button>`;
const tierRow = (tier,id) => `<li><strong>Equip at Lv. ${tier}:</strong> ${MAPS[id].name} (Lv. ${mapLevels(id).join('–')}).<br>${mapLink(id)}</li>`;
const progressionChapter = ['Gear progression &amp; farming routes', `
    <p><strong>Buy your first weapon at camp.</strong> Start with a weapon your class can equip and fill empty armor slots with affordable gear. Use <strong>Only gear my party can equip</strong> at the Merchant. Compare sockets and set bonuses before spending; you don’t need a bag full of copies to get started.</p>
    <p><button type="button" data-hub-tab="merchant">Open Camp Merchant</button></p>
    <p><strong>Hunt for later upgrades.</strong> The Merchant sells basic gear up to Base Lv. ${MERCHANT_EQUIP_MAX}. Field Standard, Elite and set gear drops from these fields. Elites and minibosses give you more chances per defeat, and missing set pieces receive extra drop weight.</p>
    <ul>
      ${tierRow(10,'prontera-culvert')}
      ${tierRow(30,'byalan-dungeon')}
      ${tierRow(50,'pyramid-1f')}
      ${tierRow(80,'clock-belfry')}
      ${tierRow(100,'juno-field')}
      ${tierRow(120,'thor-volcano')}
      ${tierRow(140,'biolabs-arcane')}
      ${tierRow(150,'biolabs-crucible')}
    </ul>
    <p><strong>Complete sets for the real upgrade.</strong> A set piece can be a sidegrade on its own. The full set adds a large role-specific bonus, and the set tracker shows the missing pieces and their fields. Set pieces are farm-only.</p>
    <p><strong>Choose a route for your goal.</strong> Try Clock Tower 1F Foyer in the mid-70s. In the 90s, try Kiel Highland Plateau for faster leveling or Glast Heim Chivalry 2F if your party is burning through SP potions.</p>
    <p>${mapLink('clock-belfry')} ${mapLink('glast-heim')}</p>
    <p>Compare Base EXP and potion use over the same amount of time. If your party spreads out or needs frequent restocks, try the easier route. <strong>Orders → Supplies</strong> lets you set recovery priorities and restock.</p>
  `];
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
  progressionChapter,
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

export function playerHelpMarkup({progression=false} = {}) {
  return `<section class="player-help" aria-label="Player handbook">
    <div class="first-run-launch"><p class="player-help-intro">New to Ragna Tactics? Start with your first expedition, then open the topics you need.</p><button type="button" data-tour-action="open">Play the quick walkthrough</button></div>
    ${chapters.map((chapter,i)=>{
      const [title,body]=chapter, isProgression=chapter===progressionChapter;
      const expanded=progression ? isProgression : i===0;
      return `<details${isProgression?' data-help-progression':''}${expanded?' open':''}><summary>${title}</summary><div class="player-help-copy">${body}</div></details>`;
    }).join('')}
  </section>`;
}
