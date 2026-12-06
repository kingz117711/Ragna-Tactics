import {cardStarMultiplier} from './card-stars.js';
// rAthena Renewal card meanings, adapted to Tactics without copying item scripts.
// Complete static and conditional regular-card mapping is shared with the Codex.
const mvp=(role,effect)=>({mvp:true,role,effect});
export const CARD_PLAYSTYLES=Object.freeze({
  drake:mvp('Physical mastery','Physical attacks and skills deal 12% more damage before card rank.'),
  baphomet:mvp('Cleave','Landed normal attacks splash up to three nearby enemies for 30% power; lose five points of hit chance.'),
  eremesMvp:mvp('Cloaking','Take 25% less ordinary strike damage while manually moving without a target.'),
  gloomUnderNight:mvp('Holy and Shadow hunter','Physical damage increases by 25% against Holy or Shadow targets, Angels, or Demons.'),
  ifrit:mvp('Earthquake retaliation','Gain ATK, HIT and crit chance by job level; ordinary strikes can trigger Earthquake.'),
  thanatos:mvp('Armor inversion','Add 60% of the target’s DEF as physical attack power for 1 SP per landed hit; lose 30 DEF and 6 points of dodge chance.'),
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
export const MVP_CATALOG_DAMAGE_CAP_PCT=30;
export function mvpCatalogDamageFactor(cards,{magic,targetElement,race}){
 if(magic)return 1;
 const gloom=['holy','shadow'].includes(targetElement)||['angel','demon'].includes(race);
 return 1+Math.min(MVP_CATALOG_DAMAGE_CAP_PCT/100,.12*(cards.drake||0)+(gloom?.25*(cards.gloomUnderNight||0):0));
}
export function rankedMvpDescription(id,stars){
 const multiplier=cardStarMultiplier(stars);
 const v=n=>Number((n*multiplier).toFixed(3));
 switch(id){
  case 'drake':return `+${v(12)}% physical damage. Shares a +30% cap with Gloom Under Night.`;
  case 'baphomet':return `Landed normal attacks splash up to three nearby foes at ${v(30)}% power. Lose five points of hit chance.`;
  case 'eremesMvp':return `Take ${v(25)}% less ordinary strike damage while manually moving without an attack target. Movement protection caps at 30%.`;
  case 'gloomUnderNight':return `+${v(25)}% physical damage against Holy or Shadow targets, Angels, or Demons. Shares a +30% cap with Drake.`;
  case 'ifrit':return `Every 10 Job Levels adds +${v(1)} ATK, HIT score, and points of crit chance. ${v(1)}% chance to retaliate against an ordinary hit with Earthquake (shared 8-second cooldown).`;
  case 'thanatos':return `Landed physical hits cost 1 SP to add ${v(60)}% of target DEF as attack power. Lose 30 DEF and 6 points of dodge chance.`;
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
