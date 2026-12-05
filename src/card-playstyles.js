import {cardStarMultiplier} from './card-stars.js';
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
export const cardBattleEffects=(ids,bestStars=null)=>ids.length?Object.fromEntries([...new Set(ids)].filter(id=>Object.hasOwn(CARD_PLAYSTYLES,id)).map(id=>[id,bestStars?cardStarMultiplier(bestStars.get(id)||0):1])):empty;
export const cardPhysicalEvasionFactor=(cards,magic)=>!magic ? 1-Math.min(1,.75*(cards.phreeoni||0)):1;
export function cardSpCost(cards,cost){
  if(cost<=0)return cost;
  return Math.ceil(cost*(1-.3*(cards.pharaohBoss||0))*(1+.5*(cards.goldenThiefBugBoss||0)));
}
export const mvpGroundFactor=(cards,magic)=>magic?1-Math.max(.4*(cards.goldenThiefBugBoss||0),.25*(cards.detaleBoss||0)):1;
export function rankedMvpDescription(id,stars){
 const multiplier=cardStarMultiplier(stars);
 const v=n=>Number((n*multiplier).toFixed(3));
 switch(id){
  case 'phreeoni':return `Ignore ${Math.min(100,v(75))}% of monster evasion on physical attacks and skills.`;
  case 'goldenThiefBugBoss':return `Take ${v(40)}% less magical MVP pattern damage; skills cost ${v(50)}% more SP.`;
  case 'pharaohBoss':return `Catalog skills cost ${v(30)}% less SP. Does not discount resurrection.`;
  case 'eddga':return `Move ${v(12)}% faster while deployed; lose 25% Max HP.`;
  case 'osirisBoss':return CARD_PLAYSTYLES[id].effect;
  case 'orcLordBoss':return `Return ${v(20)}% of ordinary melee strike damage.`;
  case 'darkLord':return `${v(10)}% chance on an ordinary hit to answer with Meteor Storm (8-second cooldown).`;
  case 'detaleBoss':return `Take ${v(25)}% less damage from magical ground patterns; lose 20 MDEF.`;
  default:return '';
 }
}
