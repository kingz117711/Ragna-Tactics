// rAthena Renewal card meanings, adapted to Tactics without copying item scripts.
// Complete static and conditional regular-card mapping is shared with the Codex.
export const MVP_PHYSICAL_DAMAGE_CAP_PCT=30;
const mvp=(role,effect)=>({mvp:true,role,effect});
export const CARD_PLAYSTYLES=Object.freeze({
  drake:mvp('Size mastery','Physical attacks and physical skills deal 12% more damage. Tactics has no size penalties.'),
  phreeoni:mvp('True aim','Physical hits and physical skills ignore 75% of monster evasion.'),
  goldenThiefBugBoss:mvp('Spell guard','Take 40% less damage from magical MVP patterns, but skills cost 50% more SP.'),
  pharaohBoss:mvp('Mana conservation','Catalog skills cost 30% less SP. Does not discount resurrection.'),
  baphomet:mvp('Cleave','Landed normal attacks splash up to three nearby enemies for 30% damage. Hit chance is reduced by 5 percentage points.'),
  eddga:mvp('Endure','Move 12% faster while deployed, at the cost of 25% Max HP.'),
  osirisBoss:mvp('Full restoration','Revive with full HP and SP. This does not revive you or bypass revival cooldowns.'),
  orcLordBoss:mvp('Melee reflection','Return 20% of ordinary melee strike damage to the attacker.'),
  darkLord:mvp('Meteor retaliation','Ordinary monster strikes have a 10% chance to trigger a Meteor Storm counter. 8-second cooldown.'),
  eremesMvp:mvp('Cloaking','While manually moving without an attack target, ordinary strikes from monsters deal 25% less damage.'),
  detaleBoss:mvp('Land protection','Take 25% less damage from magical ground patterns, but lose 20 MDEF. No full immunity.'),
  thanatos:mvp('Armor inversion','Physical damage gains 60% of the target’s DEF before mitigation. Lose 30 DEF and 6 percentage points of dodge. Landed physical attacks cost 1 SP.'),
  gloomUnderNight:mvp('Holy and Shadow hunter','Physical attack damage against Holy/Shadow targets or Angel/Demon monsters increases by 25%.'),
  ifrit:mvp('Earthquake retaliation','Gain ATK, HIT and CRIT based on job level. Ordinary strikes have a 1% chance to trigger an Earthquake counter.'),
});
const empty=Object.freeze({});
export const cardBattleEffects=ids=>ids.length?Object.fromEntries([...new Set(ids)].filter(id=>Object.hasOwn(CARD_PLAYSTYLES,id)).map(id=>[id,true])):empty;
export const cardPhysicalEvasionFactor=(cards,magic)=>cards.phreeoni&&!magic ? .25:1;
export function cardSpCost(cards,cost){if(cost<=0)return cost;return Math.ceil(cost*(cards.pharaohBoss ? .7 :1)*(cards.goldenThiefBugBoss?1.5:1));}
export const mvpGroundFactor=(cards,magic)=>magic?Math.min(cards.goldenThiefBugBoss ? .6 :1,cards.detaleBoss ? .75 :1):1;
export function cardAttackFactor(cards,{magic,targetElement,race}){
  if(magic)return 1;
  return 1+Math.min(MVP_PHYSICAL_DAMAGE_CAP_PCT/100,(cards.drake ? .12 :0)+(cards.gloomUnderNight&&(['holy','shadow'].includes(targetElement)||['angel','demon'].includes(race)) ? .25 :0));
}
