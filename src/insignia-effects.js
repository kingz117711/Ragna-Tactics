// These are effects of the single equipped insignia, not stacking rewards
// from crafting or owning multiple copies. Percentages below describe the
// corresponding combat multiplier before the other combat caps.
export const pct = (value=0) => value / 100;
const bonusTags = [
  ['physicalDamagePct','physical damage'],
  ['magicDamagePct','magic damage'],
  ['basicDamagePct','basic attack damage (including crits)'],
  ['rangedBasicPct','ranged weapon basic damage'],
  ['skillDamagePct','damaging skill power'],
  ['physicalSkillPct','physical skill damage'],
  ['groupSkillPct','damage when a skill targets multiple enemies'],
  ['mvpSkillPct','skill damage against MVPs'],
  ['criticalDamagePct','critical damage'],
  ['maxHpPct','maximum HP'],
  ['maxSpPct','maximum SP'],
  ['healPowerPct','healing skill output'],
  ['hpPotionPct','HP potion recovery'],
  ['spPotionPct','SP potion recovery'],
  ['fieldHpRegenPct','natural HP recovery in the field'],
  ['fieldSpRegenPct','natural SP recovery in the field'],
  ['movePct','movement speed'],
  ['castDurationPct','casting time',true],
  ['swingIntervalPct','basic attack delay (ASPD cap applies)',true],
  ['regularStrikePct','damage taken from normal enemy basic strikes',true],
  ['bossStrikePct','damage taken from elite and boss basic strikes',true],
  ['elementalStrikePct','damage taken from non-neutral enemy basic strikes',true],
];
export function insigniaBonusTags(item){
  return bonusTags.flatMap(([id,label,lower])=> item[id]>0?[ `${lower?'−':'+'}${item[id]}% ${label}` ]:[]);
}
export function insigniaSkillFactor(item,{magic=false,areaCount=0,mvp=false}={}){
  return 1 + pct((item.skillDamagePct||0)+(!magic?(item.physicalSkillPct||0):0)
    +(areaCount>=2?(item.groupSkillPct||0):0)+(mvp?(item.mvpSkillPct||0):0));
}
export function insigniaStrikeFactor(item,{ordinary,element='neutral'}){
  const reduction=(ordinary?(item.regularStrikePct||0):(item.bossStrikePct||0))
    +(element!=='neutral'?(item.elementalStrikePct||0):0);
  return 1-pct(reduction);
}
