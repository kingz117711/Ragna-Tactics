// Turn these on in a separately reviewed release. No user/browser flag.
export const THANATOS_PILOT_ENABLED = true;
export const ENDGAME_VITALITY_ENABLED = true;
export const JOB_VITALITY_ENABLED = true;
export const ORDINARY_FIELD_PRESSURE_ENABLED = true;
export const WORLD_DAMAGE_GROWTH_ENABLED = true;
export const THANATOS_MAP_ID = 'thanatos-tower';
export const THANATOS_KIND = 'thanatos';
export const THANATOS_PILOT_HP = 240000000;
export const THANATOS_OUTGOING_FACTOR = 4.5;
export const THANATOS_WARNING_FACTOR = 2.4;
export const THANATOS_CONTACT_FACTOR = 2.05;
export const THANATOS_CLEAVE_FACTOR = 7;
export function isThanatosPilot(m) {
  return THANATOS_PILOT_ENABLED && m?.mapId === THANATOS_MAP_ID && m.kind === THANATOS_KIND;
}
export function healthUnitAtLevel(level) {
  if (!ENDGAME_VITALITY_ENABLED || level <= 60) return 1;
  const anchors=[[60,1],[99,2],[110,4],[125,12],[135,24],[150,40]];
  for(let i=1;i<anchors.length;i++){
    const [lo,a]=anchors[i-1], [hi,b]=anchors[i];
    if(level<=hi)return a+(b-a)*(level-lo)/(hi-lo);
  }
  return 40;
}
export const vitalityScale=c=>healthUnitAtLevel(Number(c?.level)||1);

// Growth in nominal points per level for each lineage. Branches with a distinct
// role get their own line; VIT/INT and equipment are applied later by stats().
const JOB_GROWTH = Object.freeze({
  novice:[14,4], swordsman:[16,3.9], mage:[12,4.8], acolyte:[14,4.8],
  archer:[13,4], thief:[13,4], merchant:[15,4],
  knight:[17,3.9], crusader:[19,4.2], wizard:[12,4.9], sage:[13,5.0],
  priest:[14.5,5.15], monk:[15.5,4.55], hunter:[13,4.05],
  bard:[13.5,4.7], dancer:[13.5,4.7], assassin:[13.5,4.05], rogue:[13.5,4.25],
  blacksmith:[16,4.05], alchemist:[15,4.65], superNovice:[14,4.4],
  gunslinger:[14,4.25], ninja:[14,4.55], taekwon:[15,4.1],
  starGladiator:[16,4.2], soulLinker:[15,4.95],
});
export function jobGrowth(level, lineage) {
  const [hp,sp] = Object.hasOwn(JOB_GROWTH,lineage) ? JOB_GROWTH[lineage] : JOB_GROWTH.novice;
  // Accrue the class delta gradually from level 30. A job change selects the
  // destination lineage; there is no stacking multiplier from promotions.
  const mid = Math.max(0, Math.min(level,99)-30);
  const gained = mid * (mid + 1) / (2 * 69) + Math.max(0,level-99);
  return {hp:(level-1)*14 + (hp-14)*gained,sp:level*4 + (sp-4)*gained};
}

// These are combat units, not a critical-hit bonus. Actor level determines
// outgoing damage to all targets. Target level sets the target’s fixed HP budget.
const WORLD_DAMAGE_CURVE = [[60,1],[80,1.13],[99,1.30],[105,1.40],[120,1.95],[125,2.15],[135,2.90],[145,4.25],[150,5]];
export function worldDamageUnitAtLevel(level) {
  if (!WORLD_DAMAGE_GROWTH_ENABLED || !Number.isFinite(level) || level<=60) return 1;
  const points=WORLD_DAMAGE_CURVE;
  for(let i=1;i<points.length;i++){
    const [a,x]=points[i-1], [b,y]=points[i];
    if(level<=b)return x+(y-x)*(level-a)/(b-a);
  }
  return 5;
}
