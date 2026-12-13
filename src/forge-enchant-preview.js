import { normalEnchantOptions, advancedEnchantOptions, enchantOptions, specialEnchantOptions, ENCHANT_STATS, specialEnchantLabel, specialEnchantEffects,
  SPECIAL_ENCHANT_CHANCE, SPECIAL_ENCHANT_PITY } from './gear-enchant-rules.js';
import { gearSetsFor, gearSetPieceId } from './data.js';
import { activeGearSets } from './sim.js';

export function forgeEnchantPreview(character, item, instance, options) {
  const legacyPool=options?.legacyPool===true;
  const normal=legacyPool?enchantOptions(item):normalEnchantOptions(item,options);
  if(!normal.length||!instance)return null;
  const applied=instance.enchant?.applied;
  const proposed=instance.enchant?.pending?.result;
  const active=new Set(character?activeGearSets(character).map(set=>set.id):[]);
  const sets=gearSetsFor(gearSetPieceId(item)).map(set=>({set,active:active.has(set.id)}));
  const describe=roll=>!roll?null:{
    label:specialEnchantLabel(item,roll.special),
    effects:specialEnchantEffects(item,roll.special),
    lines:roll.normal.map(line=>({...line,stat:ENCHANT_STATS[line.id]})),
  };
  const misses=instance.enchant?.misses??0;
  return {normal,legacyPool,specials:legacyPool?specialEnchantOptions(item):advancedEnchantOptions(item),sets,applied:describe(applied),proposed:describe(proposed),
    chancePercent:Math.round(SPECIAL_ENCHANT_CHANCE*100),untilGuarantee:SPECIAL_ENCHANT_PITY-misses,
    losesSpecial:!!applied?.special&&!!proposed&&!proposed.special,
    legacy:!!instance.affixes?.length};
}
