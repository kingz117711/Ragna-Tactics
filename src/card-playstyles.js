// First card-effects playtest. Existing card IDs, socket rules and loot stay unchanged.
export const CARD_PLAYSTYLES = Object.freeze({
  phreeoni:{mvp:true,role:'Precision',effect:'Physical attack skills ignore 60% of monster evasion. Basic attacks are unchanged.'},
  goldenThiefBugBoss:{mvp:true,role:'Cast protection',effect:'Take 18% less damage from ordinary monster strikes while casting. Does not protect against boss telegraphs.'},
  osirisBoss:{mvp:true,role:'Finisher',effect:'Attack skills deal 12% more damage to a target below 30% HP.'},
  pharaohBoss:{mvp:true,role:'SP efficiency',effect:'Skill casts cost 15% less SP, rounded up. Does not discount resurrection or legacy field shortcuts.'},
  orcLordBoss:{mvp:true,role:'Frontline burst',effect:'Physical attack skills deal 14% more damage while you are below 45% HP.'},
  darkLord:{mvp:true,role:'Burning combos',effect:'Magic attack skills deal 12% more damage to burning targets.'},
  detaleBoss:{mvp:true,role:'Emergency healer',effect:'Direct heals are 18% stronger on allies below 35% HP. Not for self-heals.'},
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
export const cardIncomingFactor=(cards,casting)=>cards.goldenThiefBugBoss&&casting?.kind!=='retreat'&&casting?.remaining>0?0.82:1;
export const cardSpCost=(cards,cost)=>cards.pharaohBoss&&cost>0?Math.ceil(cost*.85):cost;
export function cardHealFactor(cards,self,recipientHp,maxHp) {
  if(self)return 1;
  return 1+(cards.obeaune?0.06:0)+(cards.detaleBoss&&recipientHp<maxHp*.35?0.18:0);
}
export function cardAttackFactor(cards,{skill,magic,enemyHp,maxEnemyHp,actorHp,maxActorHp,statuses}) {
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
  return 1+Math.min(bonus,.22);
}
