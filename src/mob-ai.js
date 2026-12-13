// Data-driven field-mob behavior. Combat stats and sprite records stay in their
// existing catalogs; this module supplies the decisions the shared field AI
// needs to make for every placed species.
const PASSIVE = new Set([
  'poring', 'fabre', 'pupa', 'lunatic', 'drops', 'rocker', 'spore',
]);

export const MOB_PACKS = Object.freeze({
  slime: ['poring', 'poporing', 'drops', 'mastering', 'angeling', 'deviling', 'ghostring'],
  woodland: ['fabre', 'pupa', 'rocker', 'willow', 'elderWillow', 'woodie', 'savage', 'savageBabe', 'bigfoot', 'dokebi', 'nineTail'],
  sewer: ['thiefBug', 'familiar', 'tarou', 'cramp', 'poisonSpore'],
  undead: ['zombie', 'skeleton', 'skeletonSoldier', 'skeletonWorker', 'wreckSkeleton', 'mummy', 'ghoul', 'wraith', 'darkIllusion', 'anubis', 'draugr', 'evilDruid', 'megalodon'],
  orc: ['orcWarrior', 'orcArcher', 'zenorc'],
  aquatic: ['marse', 'obeaune', 'marineSphereOrb', 'kukre', 'marina', 'phen', 'angler', 'strouf', 'merman', 'crab', 'kapha', 'seaOtter', 'coelacanth', 'sedora'],
  scaraba: ['andre', 'horn', 'mantis', 'hornScaraba', 'antlerScaraba', 'queenScaraba'],
  desert: ['anacondaq', 'scorpion', 'peco', 'wolf', 'desertWolf', 'muka', 'sandman', 'hode', 'sidewinder', 'miGao', 'minorous', 'pasana'],
});

const PACK_FOR_KIND = new Map();
for (const [pack, kinds] of Object.entries(MOB_PACKS)) {
  for (const kind of kinds) if (!PACK_FOR_KIND.has(kind)) PACK_FOR_KIND.set(kind, pack);
}

export const packForMonsterKind = kind => PACK_FOR_KIND.get(kind) || null;

/** Resolve an encounter profile without mutating the monster or its catalog record. */
export function mobProfile(mob, definition, mapDefinition) {
  const kind = typeof mob === 'string' ? mob : mob?.kind;
  const elite = typeof mob === 'object' && Boolean(mob?.isElite);
  const miniBoss = typeof mob === 'object' && Boolean(mob?.isMiniBoss);
  const bossMap = Boolean(mapDefinition?.boss);
  const mapBoss = bossMap && mapDefinition.monster === kind;
  const range = Number.isFinite(definition?.range) ? definition.range : 1.5;
  const passive = !bossMap && !elite && !miniBoss && PASSIVE.has(kind);
  const ranged = !passive && range >= 3.5;
  const tier = mapBoss ? 'boss' : miniBoss ? 'mini-boss' : elite ? 'elite' : passive ? 'passive' : ranged ? 'ranged' : 'aggressive';

  return {
    tier,
    passive,
    ranged,
    aggroRadius: mapBoss ? 30 : bossMap ? 25 : miniBoss ? 12 : elite ? 8 : passive ? 0 : ranged ? Math.max(6, range + 1.5) : 5,
    leashRadius: mapBoss ? 30 : bossMap ? 25 : miniBoss ? 20 : 18,
    pack: PACK_FOR_KIND.get(kind) || null,
    assistRadius: PACK_FOR_KIND.has(kind) ? 5 : 0,
  };
}
