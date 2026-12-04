// Field MVP encounter registry.
//
// This module declares identities, placements and engagement consent rules.
// All ten authentic-art encounters share the live simulation and reward code.
// Placements follow docs/balance/MVP-PLACEMENT-PROPOSAL.md. `roMap` records the
// source Ragnarok map the placement is derived from; `placement` says whether
// that is an exact match or an adaptation, because the versions disagree.

// An MVP may only be harmed, taunted or given status effects by someone who
// deliberately joined it. Never infer consent from proximity or party farming.
export function fieldMvpAllows(m, c) {
  return !m?.isFieldMvp || Boolean(c && c.mapId === m.mapId && m.mvpParticipants?.includes(c.id));
}

// Both field and dedicated MVPs return after 15–45 minutes of active play.
// The minimum remains above the owner-local field payout cooldown.
export const FIELD_MVP_RESPAWN_SECONDS = 15 * 60;
export const MVP_RESPAWN_MAX_SECONDS = 45 * 60;
export function sampleMvpRespawn(seed, identity, defeatNumber) {
  // Domain-separated deterministic draw; never advance the gameplay/loot RNG.
  let n=((seed>>>0)^Math.imul(defeatNumber,0x9e3779b1)^0x75e369a1)>>>0;
  for(const ch of identity)n=Math.imul(n^ch.charCodeAt(0),0x01000193);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  const roll=((n^(n>>>16))>>>0)/0x100000000;
  return FIELD_MVP_RESPAWN_SECONDS+Math.floor(roll*(MVP_RESPAWN_MAX_SECONDS-FIELD_MVP_RESPAWN_SECONDS+1));
}
export const FIELD_MVP_ENCOUNTERS = Object.freeze({
  goldenThiefBug: Object.freeze({
    id: 'goldenThiefBug', name: 'Golden Thief Bug', mapId: 'prontera-culvert-4f',
    warning: 'Culvert Fireball', pattern: Object.freeze({ fx: 'fireBall', shape: 'burst', radius: 4.2, seconds: 2.6 }),
    followUp: Object.freeze({ warning: 'Reflect Shield', shape: 'guard', fx: 'mirrorShield', radius: 2.4, seconds: 3.4 }),
    roMap: 'prt_sewb4', placement: 'exact', element: 'neutral',
    // The normal Culvert species pool already contains `thiefBug`. That is a
    // different species, so it is not a duplicate boss, but the encounter must
    // not be auto-targeted as ordinary farming.
    kind: 'goldenThiefBugBoss', artReady: true, sprite: 'golden_thief_bug',
    sourceLabel: 'Korean client mirror (Althaeas/Data.grf) · thief_bug_egg',
    notes: 'Early-field location at Lv40, so it must stay avoidable for under-leveled parties. Its client sprite is the golden thief-bug egg form, the entity that guards the culvert hoard.',
  }),
  eddga: Object.freeze({
    id: 'eddga', name: 'Eddga', mapId: 'forest-ridge',
    warning: 'Demonstration', pattern: Object.freeze({ fx: 'acidDemonstration', shape: 'burst', radius: 3.8, seconds: 2.8, pulses: 3, beat: 1.25 }),
    roMap: 'pay_fild10', placement: 'varies', element: 'fire',
    kind: 'eddgaBoss', artReady: true, sprite: 'eddga', sourceLabel: 'native RO mob atlas',
    // Foothill Bigfoot is retired here, so this encounter inherits the field's
    // miniboss token opportunity once MVP payouts exist (see RETIRED_FIELD_MINIBOSSES).
    tokenMapId: 'forest-ridge',
    // forest-ridge is kept rather than moving to payon-sanctum: it is the one
    // field whose Foothill Bigfoot was only ever a stand-in for Eddga, so the
    // MVP reclaims its own map and no duplicate is created. The other five
    // art-ready placements already host a distinct replacement miniboss.
    notes: 'iRO and Origin place Eddga in Payon Forest; classic sources list pay_fild11, so versions differ. Reclaims forest-ridge from the Foothill Bigfoot stand-in.',
  }),
  drake: Object.freeze({
    id: 'drake', name: 'Drake', mapId: 'sunken-captain',
    warning: 'Water Ball Volley', pattern: Object.freeze({ fx: 'frostDiver', shape: 'lane', radius: 10, width: 1.15, seconds: 3, pulses: 2, beat: 1.05 }),
    roMap: 'treasure02', placement: 'exact', element: 'water',
    kind: 'drake', artReady: true, sprite: 'drake', sourceLabel: 'native RO mob atlas',
    notes: 'RO Sunken Ship 2, also Origin\u2019s Sunken Ship. The field keeps Corsair Specter as its token miniboss.',
  }),
  osiris: Object.freeze({
    id: 'osiris', name: 'Osiris', mapId: 'pyramid-dungeon',
    warning: 'Tomb Seal', pattern: Object.freeze({ fx: 'ghostBurst', shape: 'ring', radius: 6, seconds: 3, innerRadius: 2.2 }),
    followUp: Object.freeze({ warning: 'Venom Dust', shape: 'burst', fx: 'venom', radius: 3.8, seconds: 2.5, pulses: 2, beat: 1.6 }),
    roMap: 'moc_pryd04', placement: 'exact', element: 'ghost',
    kind: 'osirisBoss', artReady: true, sprite: 'osiris',
    sourceLabel: 'Korean client mirror (Althaeas/Data.grf) · osiris',
    notes: 'Pyramid 4 at Lv62. pyramid-dungeon has no miniboss, so no lookalike replacement is owed there.',
  }),
  pharaoh: Object.freeze({
    id: 'pharaoh', name: 'Pharaoh', mapId: 'sphinx-sanctum',
    warning: 'Thunderstorm Marks', pattern: Object.freeze({ fx: 'lightningBolt', shape: 'spread', radius: 2.8, seconds: 3.1 }),
    roMap: 'in_sphinx5', placement: 'exact', element: 'undead',
    kind: 'pharaohBoss', artReady: true, sprite: 'pharaoh',
    sourceLabel: 'Korean client mirror (Althaeas/Data.grf) · pharaoh',
    notes: 'Sphinx 5 at Lv78. sphinx-sanctum already fields Medusa as a distinct miniboss.',
  }),
  orcLord: Object.freeze({
    id: 'orcLord', name: 'Orc Lord', mapId: 'orc-village',
    warning: 'Shield Charge', pattern: Object.freeze({ fx: 'shieldCharge', shape: 'lane', radius: 9, width: 2, seconds: 2.8, charge: true, punish: 1.3 }),
    roMap: 'gef_fild10', placement: 'exact', element: 'earth',
    kind: 'orcLordBoss', artReady: true, sprite: 'orc_lord',
    sourceLabel: 'Korean client mirror (Althaeas/Data.grf) · orc_lord',
    notes: 'Geffen Field 10 / Orc Village at Lv86. orc-village has no miniboss today.',
  }),
  darkLord: Object.freeze({
    id: 'darkLord', name: 'Dark Lord', mapId: 'glast-churchyard',
    warning: 'Meteor Storm', pattern: Object.freeze({ fx: 'meteor', shape: 'meteor', radius: 2.65, seconds: 3.2, interruptible: true, punish: 1.25 }),
    roMap: 'gl_chyard', placement: 'exact', element: 'undead',
    kind: 'darkLord', artReady: true, sprite: '1272', sourceLabel: 'native RO mob atlas',
    notes: 'Churchyard, not gl_church. The field keeps Churchyard Wraith as its token miniboss.',
  }),
  ifrit: Object.freeze({
    id: 'ifrit', name: 'Ifrit', mapId: 'thor-volcano',
    warning: 'Earthquake', pattern: Object.freeze({ fx: 'quake', shape: 'stack', radius: 9, seconds: 3.0, pulses: 3, beat: 1.1, punish: 1.6 }),
    roMap: 'thor_v03', placement: 'exact', element: 'fire',
    kind: 'ifrit', artReady: true, sprite: '1832', sourceLabel: 'native RO mob atlas',
    notes: 'Thor Volcano 3. The field keeps Volcano Salamander as its token miniboss.',
  }),
  detardeurus: Object.freeze({
    id: 'detardeurus', name: 'Detardeurus', mapId: 'abyss-lake',
    warning: 'Dragon’s Breath', pattern: Object.freeze({ fx: 'dragonBreath', shape: 'cone', radius: 9, seconds: 3.2, pulses: 2, beat: 1.5, sweep: 0.65, punish: 1.3 }),
    roMap: 'abyss_03', placement: 'exact', element: 'water',
    kind: 'detaleBoss', artReady: true, sprite: 'detale',
    sourceLabel: 'Korean client mirror (Althaeas/Data.grf) · detale',
    notes: 'Abyss Lake 3 at Lv118; Detardeurus is DETALE in client data. abyss-lake has no miniboss today.',
  }),
  gloomUnderNight: Object.freeze({
    id: 'gloomUnderNight', name: 'Gloom Under Night', mapId: 'rachel-inner',
    warning: 'Sight Rasher', pattern: Object.freeze({ fx: 'fireWall', shape: 'ring', radius: 7, seconds: 3.3, innerRadius: 2.5 }),
    followUp: Object.freeze({ warning: 'Fire Pillars', shape: 'meteor', fx: 'firePillar', radius: 2.75, seconds: 2.9 }),
    roMap: 'ra_san05', placement: 'exact', element: 'shadow',
    kind: 'gloomUnderNight', artReady: true, sprite: 'gloom', sourceLabel: 'native RO mob atlas',
    notes: 'Rachel Sanctuary 5. The field keeps Chancel Sentinel as its token miniboss.',
  }),
});

// The same world-space wedge is used by combat and the renderer. No tracking
// during wind-up: the marked direction is committed when the cast begins.
export const FIELD_MVP_CONE_HALF_ANGLE = Math.PI / 4;
export function fieldMvpCastName(enc, cast) {
  return enc.followUp && cast.mvpFollowUp ? enc.followUp.warning : enc.warning;
}
export function fieldMvpTelegraphShape(enc, cast) {
  return enc.followUp && cast.mvpFollowUp ? enc.followUp : enc.pattern;
}
export function fieldMvpTelegraphHint(enc, cast) {
  const p = fieldMvpTelegraphShape(enc, cast);
  if (p.shape === 'guard') return 'Pause close attacks until the shield drops; ranged hits are safe.';
  if (p.shape === 'stack') return 'Stack together to share the quake, or get outside it. Three pulses.';
  if (p.shape === 'lane') return p.charge ? 'Sidestep the charge lane.' : 'Sidestep the water lane and stay out for the second volley.';
  if (p.shape === 'spread') return 'Spread before the marks lock, then move out. Overlaps hit twice.';
  if (p.shape === 'meteor') return p.interruptible ? 'Stun to interrupt, or move to a gap between the impacts.' : 'Find a gap between the fire pillars.';
  if (p.shape === 'cone') return p.sweep ? 'Step out of the breath cone, then watch where it sweeps next.' : 'Step sideways out of the marked cone.';
  if (p.shape === 'ring') return 'Move into the clear center or beyond the outer ring.';
  return p.pulses ? 'Leave the burning ground and stay out until it fades.' : 'Move your joined adventurers out of the ring.';
}
export function fieldMvpZoneContains(zone, point) {
  const dx = point.x - zone.x, dy = point.y - zone.y;
  if (Number.isFinite(zone.mvpWidth)) {
    const along = dx * Math.cos(zone.mvpAngle) + dy * Math.sin(zone.mvpAngle);
    const cross = -dx * Math.sin(zone.mvpAngle) + dy * Math.cos(zone.mvpAngle);
    return along >= 0 && along < zone.radius && Math.abs(cross) < zone.mvpWidth;
  }
  const distance = Math.hypot(dx, dy);
  if (distance >= zone.radius || distance < (zone.innerRadius || 0)) return false;
  if (!Number.isFinite(zone.mvpAngle)) return true;
  const theta = Math.atan2(dy, dx) - zone.mvpAngle;
  return distance < 1e-8 || Math.abs(Math.atan2(Math.sin(theta), Math.cos(theta))) <= FIELD_MVP_CONE_HALF_ANGLE;
}
export function fieldMvpZones(cast) {
  return cast.mvpZones?.length ? [cast, ...cast.mvpZones] : [cast];
}
export function fieldMvpTelegraphContains(cast, point) {
  return fieldMvpZones(cast).some(zone => fieldMvpZoneContains(zone, point));
}

export const FIELD_MVP_IDS = Object.freeze(Object.keys(FIELD_MVP_ENCOUNTERS));

// Reverse index: map id -> encounter id. Every MVP owns exactly one map.
export const FIELD_MVP_BY_MAP = Object.freeze(Object.fromEntries(
  FIELD_MVP_IDS.map(id => [FIELD_MVP_ENCOUNTERS[id].mapId, id]),
));

// Back-compat alias for the phase that preceded this registry. Kept so existing
// save-validation and test call sites read the same ten entries.
export const FIELD_MVP_PROTOTYPES = Object.freeze(Object.fromEntries(
  FIELD_MVP_IDS.filter(id => FIELD_MVP_ENCOUNTERS[id].artReady)
    .map(id => [FIELD_MVP_ENCOUNTERS[id].mapId, FIELD_MVP_ENCOUNTERS[id].kind]),
));

export const fieldMvpArtReady = enc => Boolean(enc?.artReady && enc.kind);

export function fieldMvpForMap(mapId) {
  const encId = FIELD_MVP_BY_MAP[mapId];
  return encId ? FIELD_MVP_ENCOUNTERS[encId] : null;
}

export function fieldMvpForKind(mapId, kind) {
  const enc = fieldMvpForMap(mapId);
  return enc && enc.kind && enc.kind === kind ? enc : null;
}
