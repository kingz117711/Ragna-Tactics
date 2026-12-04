// Field MVP encounter registry.
//
// This module declares identities, placements and engagement consent rules.
// All ten have authentic art and authored stats. Normal saves still have the
// default-closed FIELD_MVP_SPAWN_GATE; art-ready fixtures and explicitly
// enabled research encounters share the live simulation and reward code.
// Placements follow docs/balance/MVP-PLACEMENT-PROPOSAL.md. `roMap` records the
// source Ragnarok map the placement is derived from; `placement` says whether
// that is an exact match or an adaptation, because the versions disagree.

// An MVP may only be harmed, taunted or given status effects by someone who
// deliberately joined it. Never infer consent from proximity or party farming.
export function fieldMvpAllows(m, c) {
  return !m?.isFieldMvp || Boolean(c && c.mapId === m.mapId && m.mvpParticipants?.includes(c.id));
}

// Provisional respawn window for a defeated field MVP, in seconds. This is a
// bounded local value chosen to sit above the rewarded-clear window so a kill
// cannot be re-farmed for a second payout; it is NOT an observed Ragnarok
// respawn timer and must be replaced by tuned, documented data.
export const FIELD_MVP_RESPAWN_SECONDS = 900;

export const FIELD_MVP_ENCOUNTERS = Object.freeze({
  goldenThiefBug: Object.freeze({
    id: 'goldenThiefBug', name: 'Golden Thief Bug', mapId: 'prontera-culvert-4f',
    warning: 'Gilded Quake', pattern: Object.freeze({ shape: 'burst', radius: 4.2, seconds: 2.6 }),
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
    warning: 'Tiger Flame', pattern: Object.freeze({ shape: 'cone', radius: 8, seconds: 2.8 }),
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
    warning: 'Drowned Broadside', pattern: Object.freeze({ shape: 'cone', radius: 8.5, seconds: 3 }),
    roMap: 'treasure02', placement: 'exact', element: 'water',
    kind: 'drake', artReady: true, sprite: 'drake', sourceLabel: 'native RO mob atlas',
    notes: 'RO Sunken Ship 2, also Origin\u2019s Sunken Ship. The field keeps Corsair Specter as its token miniboss.',
  }),
  osiris: Object.freeze({
    id: 'osiris', name: 'Osiris', mapId: 'pyramid-dungeon',
    warning: 'Tomb Seal', pattern: Object.freeze({ shape: 'ring', radius: 6, seconds: 3, innerRadius: 2.2 }),
    roMap: 'moc_pryd04', placement: 'exact', element: 'ghost',
    kind: 'osirisBoss', artReady: true, sprite: 'osiris',
    sourceLabel: 'Korean client mirror (Althaeas/Data.grf) · osiris',
    notes: 'Pyramid 4 at Lv62. pyramid-dungeon has no miniboss, so no lookalike replacement is owed there.',
  }),
  pharaoh: Object.freeze({
    id: 'pharaoh', name: 'Pharaoh', mapId: 'sphinx-sanctum',
    warning: 'Scarab Eclipse', pattern: Object.freeze({ shape: 'ring', radius: 6.5, seconds: 3, innerRadius: 2.4 }),
    roMap: 'in_sphinx5', placement: 'exact', element: 'undead',
    kind: 'pharaohBoss', artReady: true, sprite: 'pharaoh',
    sourceLabel: 'Korean client mirror (Althaeas/Data.grf) · pharaoh',
    notes: 'Sphinx 5 at Lv78. sphinx-sanctum already fields Medusa as a distinct miniboss.',
  }),
  orcLord: Object.freeze({
    id: 'orcLord', name: 'Orc Lord', mapId: 'orc-village',
    warning: 'Warlord Stomp', pattern: Object.freeze({ shape: 'burst', radius: 5, seconds: 2.8 }),
    roMap: 'gef_fild10', placement: 'exact', element: 'earth',
    kind: 'orcLordBoss', artReady: true, sprite: 'orc_lord',
    sourceLabel: 'Korean client mirror (Althaeas/Data.grf) · orc_lord',
    notes: 'Geffen Field 10 / Orc Village at Lv86. orc-village has no miniboss today.',
  }),
  darkLord: Object.freeze({
    id: 'darkLord', name: 'Dark Lord', mapId: 'glast-churchyard',
    warning: 'Gravefire', pattern: Object.freeze({ shape: 'burst', radius: 4.8, seconds: 3.2, interruptible: true }),
    roMap: 'gl_chyard', placement: 'exact', element: 'undead',
    kind: 'darkLord', artReady: true, sprite: '1272', sourceLabel: 'native RO mob atlas',
    notes: 'Churchyard, not gl_church. The field keeps Churchyard Wraith as its token miniboss.',
  }),
  ifrit: Object.freeze({
    id: 'ifrit', name: 'Ifrit', mapId: 'thor-volcano',
    warning: 'Magma Eruption', pattern: Object.freeze({ shape: 'burst', radius: 5.2, seconds: 2.8 }),
    roMap: 'thor_v03', placement: 'exact', element: 'fire',
    kind: 'ifrit', artReady: true, sprite: '1832', sourceLabel: 'native RO mob atlas',
    notes: 'Thor Volcano 3. The field keeps Volcano Salamander as its token miniboss.',
  }),
  detardeurus: Object.freeze({
    id: 'detardeurus', name: 'Detardeurus', mapId: 'abyss-lake',
    warning: 'Abyssal Breaker', pattern: Object.freeze({ shape: 'cone', radius: 9, seconds: 3.2 }),
    roMap: 'abyss_03', placement: 'exact', element: 'water',
    kind: 'detaleBoss', artReady: true, sprite: 'detale',
    sourceLabel: 'Korean client mirror (Althaeas/Data.grf) · detale',
    notes: 'Abyss Lake 3 at Lv118; Detardeurus is DETALE in client data. abyss-lake has no miniboss today.',
  }),
  gloomUnderNight: Object.freeze({
    id: 'gloomUnderNight', name: 'Gloom Under Night', mapId: 'rachel-inner',
    warning: 'Nightfall', pattern: Object.freeze({ shape: 'ring', radius: 7, seconds: 3.3, innerRadius: 2.5 }),
    followUp: Object.freeze({ warning: 'Blackout', shape: 'burst', radius: 5.1, seconds: 2.9 }),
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
export function fieldMvpTelegraphContains(cast, point) {
  const dx = point.x - cast.x, dy = point.y - cast.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= cast.radius || distance < (cast.innerRadius || 0)) return false;
  if (!Number.isFinite(cast.mvpAngle)) return true;
  const theta = Math.atan2(dy, dx) - cast.mvpAngle;
  return distance < 1e-8 || Math.abs(Math.atan2(Math.sin(theta), Math.cos(theta))) <= FIELD_MVP_CONE_HALF_ANGLE;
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
