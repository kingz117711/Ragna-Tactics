// rAthena Renewal card meanings, adapted to Tactics without copying item scripts.
// Complete static and conditional regular-card mapping is shared with the Codex.
const mvp=(role,effect)=>({mvp:true,role,effect});
export const CARD_PLAYSTYLES=Object.freeze({
  phreeoni:mvp('True aim','Physical hits and physical skills ignore 75% of monster evasion.'),
  goldenThiefBugBoss:mvp('Spell guard','Take 40% less damage from magical MVP patterns, but skills cost 50% more SP.'),
  pharaohBoss:mvp('Mana conservation','Catalog skills cost 30% less SP. Does not discount resurrection.'),
  eddga:mvp('Endure','Move 12% faster while deployed, at the cost of 25% Max HP.'),
  osirisBoss:mvp('Full restoration','Revive with full HP and SP. This does not revive you or bypass revival cooldowns.'),
  orcLordBoss:mvp('Melee reflection','Return 20% of ordinary melee strike damage to the attacker.'),
  darkLord:mvp('Meteor retaliation','Ordinary monster strikes have a 10% chance to trigger a Meteor Storm counter. 8-second cooldown.'),
  detaleBoss:mvp('Land protection','Take 25% less damage from magical ground patterns, but lose 20 MDEF. No full immunity.'),
});
const empty=Object.freeze({});
export const cardBattleEffects=ids=>ids.length?Object.fromEntries([...new Set(ids)].filter(id=>Object.hasOwn(CARD_PLAYSTYLES,id)).map(id=>[id,true])):empty;
export const cardPhysicalEvasionFactor=(cards,magic)=>cards.phreeoni&&!magic ? .25:1;
export function cardSpCost(cards,cost){if(cost<=0)return cost;return Math.ceil(cost*(cards.pharaohBoss ? .7 :1)*(cards.goldenThiefBugBoss?1.5:1));}
export const mvpGroundFactor=(cards,magic)=>magic?Math.min(cards.goldenThiefBugBoss ? .6 :1,cards.detaleBoss ? .75 :1):1;
