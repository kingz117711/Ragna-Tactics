// First card-effects playtest. Existing card IDs, socket rules and loot stay unchanged.
export const CARD_PLAYSTYLES = Object.freeze({
  phreeoni:{mvp:true,role:'Precision',effect:'Physical attack skills ignore 60% of monster evasion. Basic attacks are unchanged.'},
  goldenThiefBugBoss:{mvp:true,role:'Cast protection',effect:'Take 18% less damage from ordinary monster strikes while casting. Does not protect against boss telegraphs.'},
  osirisBoss:{mvp:true,role:'Finisher',effect:'Attack skills deal 12% more damage to a target below 30% HP.'},
  pharaohBoss:{mvp:true,role:'SP efficiency',effect:'Skill casts cost 15% less SP, rounded up. Does not discount resurrection or legacy field shortcuts.'},
  orcLordBoss:{mvp:true,role:'Frontline burst',effect:'Physical attack skills deal 14% more damage while you are below 45% HP.'},
  darkLord:{mvp:true,role:'Burning combos',effect:'Magic attack skills deal 12% more damage to burning targets.'},
  detaleBoss:{mvp:true,role:'Emergency healer',effect:'Direct heals are 18% stronger on allies below 35% HP. Not for self-heals.'},
  baphomet:{mvp:true,role:'Pack breaker',effect:'Physical area attack skills deal 10% more damage when the cast catches at least three enemies.'},
  drake:{mvp:true,role:'Water specialist',effect:'Water attack skills deal 15% more damage against non-Water targets.'},
  eddga:{mvp:true,role:'Healthy frontline',effect:'Monster strikes deal 12% less damage while you have at least 75% HP. Does not protect against boss telegraphs.'},
  eremesMvp:{mvp:true,role:'Venom combo',effect:'Physical attack skills deal 12% more damage to poisoned targets.'},
  gloomUnderNight:{mvp:true,role:'Holy and Shadow hunter',effect:'Attack skills deal 13% more damage against Holy or Shadow monsters.'},
  ifrit:{mvp:true,role:'Fire caster',effect:'Fire attack skills cost 25% less SP, rounded up. Does not stack with Pharaoh.'},
  thanatos:{mvp:true,role:'Armor breaker',effect:'Physical attack skills bypass 35% of monster DEF before other armor-piercing effects.'},
  obeaune:{role:'Party healing',effect:'Direct heals on other adventurers are 6% stronger.'},
  elderWillow:{role:'Spell damage',effect:'Magic attack skills deal 4% more damage.'},
  skeletonWorker:{role:'Physical skills',effect:'Physical attack skills deal 4% more damage.'},
  evilDruid:{role:'Crowd-control combos',effect:'Attack skills deal 5% more damage to a target that is stunned or frozen.'},
  marse:{role:'Elemental combos',effect:'Magic attack skills deal 5% more damage to frozen targets.'},
});
export function cardBattleEffects(ids) {
  return Object.fromEntries([...new Set(ids)].filter(id=>Object.hasOwn(CARD_PLAYSTYLES,id)).map(id=>[id,true]));
}
export const cardPhysicalEvasionFactor=(cards,skill,magic)=>cards.phreeoni&&skill&&!magic?0.4:1;
export const cardIncomingFactor=(cards,casting,hp,maxHp)=>Math.min(
  cards.goldenThiefBugBoss&&casting?.kind!=='retreat'&&casting?.remaining>0 ? .82 : 1,
  cards.eddga&&hp>=maxHp*.75 ? .88 : 1
);
export const cardDefenseFactor=(cards,skill,magic)=>cards.thanatos&&skill&&!magic ? .65 : 1;
export const cardSpCost=(cards,cost,element,attack)=>cost<=0?cost:Math.ceil(cost*(cards.ifrit&&attack&&element==='fire' ? .75 : cards.pharaohBoss ? .85 : 1));
export function cardHealFactor(cards,self,recipientHp,maxHp) {
  if(self)return 1;
  return 1+(cards.obeaune?0.06:0)+(cards.detaleBoss&&recipientHp<maxHp*.35?0.18:0);
}
export function cardAttackFactor(cards,{skill,magic,enemyHp,maxEnemyHp,actorHp,maxActorHp,statuses,element,targetElement,areaCount}) {
  if(!skill)return 1;
  const has=id=>statuses?.[id]?.remaining>0;
  let bonus=0;
  if(cards.osirisBoss&&enemyHp<maxEnemyHp*.30)bonus+=.12;
  if(cards.orcLordBoss&&!magic&&actorHp<maxActorHp*.45)bonus+=.14;
  if(cards.darkLord&&magic&&has('burning'))bonus+=.12;
  if(cards.elderWillow&&magic)bonus+=.04;
  if(cards.skeletonWorker&&!magic)bonus+=.04;
  if(cards.evilDruid&&(has('stun')||has('freeze')))bonus+=.05;
  if(cards.marse&&magic&&has('freeze'))bonus+=.05;
  if(cards.baphomet&&!magic&&areaCount>=3)bonus+=.10;
  if(cards.drake&&element==='water'&&targetElement!=='water')bonus+=.15;
  if(cards.eremesMvp&&!magic&&has('poison'))bonus+=.12;
  if(cards.gloomUnderNight&&['holy','shadow'].includes(targetElement))bonus+=.13;
  return 1+Math.min(bonus,.22);
}
