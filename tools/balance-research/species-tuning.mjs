// Species-tuning evidence probe. Not a progression forecast: it measures whether
// one character at the field's recommended level, using the shipped default
// tactics, can farm that field for a session, and whether a two-character party
// is comfortable rather than trivial. Run: node tools/balance-research/species-tuning.mjs
//
// It writes nothing and changes no game data; the constants it validates live in
// src/overhaul-content.js (fieldCurve, FIELD_ATK_PRESSURE).
import { createGame, command, advance, stats, autoAllocationPlan } from '../../src/sim.js';
import { baseNeed, MAPS, MONSTERS } from '../../src/data.js';

const cum = c => Array.from({ length: c.level - 1 }, (_, i) => baseNeed(i + 1)).reduce((a, b) => a + b, 0) + c.exp;
const SESSION = 1800;
const SEED = Number(process.env.SEED || 11);

// level, solo job, party healer job, field. One field per level band, all of them
// fields a player would actually farm at that level.
const CASES = [
  [10, 'swordsman', 'acolyte', 'forest'],
  [25, 'swordsman', 'acolyte', 'payon'],
  [40, 'knight', 'priest', 'pyramid-dungeon'],
  [60, 'knight', 'priest', 'sphinx'],
  [75, 'knight', 'priest', 'clock-tower'],
  [90, 'runeKnight', 'archBishop', 'glast-heim'],
  [100, 'runeKnight', 'archBishop', 'juno-field'],
  [120, 'runeKnight', 'archBishop', 'abyss-lake'],
  [140, 'runeKnight', 'archBishop', 'biolabs-2f'],
];

function solo(level, job, map, seconds = SESSION) {
  const s = createGame(SEED), c = s.characters[0];
  c.level = level; c.job = job; c.attributes = autoAllocationPlan(c);
  c.hp = stats(c).hp; c.sp = stats(c).sp;
  const xp0 = cum(c);
  const error = command(s, { type: 'deploy', ids: ['c1'], mapId: map });
  if (error) throw new Error(error);
  let downAt = null;
  for (let t = 0; t < seconds; t += 10) {
    advance(s, 10, { effects: false });
    if (c.status === 'down') { downAt = t + 10; break; }
  }
  return { downAt, kills: c.kills, xp: Math.round(cum(c) - xp0), hpPct: Math.round(c.hp / stats(c).hp * 100) };
}

function party(level, job, healer, map) {
  const s = createGame(SEED), [a, b] = s.characters;
  for (const [c, j] of [[a, job], [b, healer]]) {
    c.level = level; c.job = j; c.attributes = autoAllocationPlan(c);
    c.hp = stats(c).hp; c.sp = stats(c).sp;
  }
  let error = command(s, { type: 'party', ids: ['c1', 'c2'] });
  if (!error) error = command(s, { type: 'deploy', ids: ['c1', 'c2'], mapId: map });
  if (error) throw new Error(error);
  for (let t = 0; t < SESSION; t += 10) advance(s, 10, { effects: false });
  return { kills: a.kills + b.kills, down: s.characters.filter(c => c.status === 'down').length };
}

function offline(level, job, map, seconds = 4 * 3600) {
  const s = createGame(SEED), c = s.characters[0];
  c.level = level; c.job = job; c.attributes = autoAllocationPlan(c);
  c.hp = stats(c).hp; c.sp = stats(c).sp;
  const xp0 = cum(c);
  const error = command(s, { type: 'deploy', ids: ['c1'], mapId: map });
  if (error) throw new Error(error);
  // settleOffline is imported lazily so the active probe stays cheap.
  return import('../../src/sim.js').then(({ settleOffline }) => {
    settleOffline(s, seconds);
    return { xp: Math.round(cum(c) - xp0), kills: c.kills, down: c.status === 'down' ? 1 : 0 };
  });
}

console.log('level,map,spec,solo_down_at_s,solo_kills,solo_xp,solo_hp_pct,party_kills,party_down,offline_4h_xp,offline_4h_down');
for (const [level, job, healer, map] of CASES) {
  const one = solo(level, job, map);
  const two = party(level, job, healer, map);
  const spec = MAPS[map].species.map(k => `${k}(L${MONSTERS[k].level},${MONSTERS[k].hp}hp,${MONSTERS[k].atk}atk)`).join(' ');
  console.log([level, map, `"${spec}"`, one.downAt ?? 'survived', one.kills, one.xp, one.hpPct,
    two.kills, two.down, '-', '-'].join(','));
}
if (process.env.OFFLINE) {
  for (const [level, job, , map] of CASES) {
    const result = await offline(level, job, map);
    console.log([level, map, '"4h offline"', '', '', result.xp, '', '', '', result.xp, result.down].join(','));
  }
}
