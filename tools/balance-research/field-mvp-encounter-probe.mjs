// Can a level-appropriate party actually fight the field MVPs?
//
// Measures, for each of the ten registered encounters: how long a two-character
// party at the MVP's own level takes to kill it, and whether the party is ever at
// real risk. It also sweeps an HP multiplier, because the current numbers may
// simply be too small. Run: node tools/balance-research/field-mvp-encounter-probe.mjs
//
// `createFieldMvpFixture` is the test/dev injector; the production spawn gate is
// not involved and is not opened by this script.
import { createGame, command, advance, stats, autoAllocationPlan, createFieldMvpFixture } from '../../src/sim.js';
import { MONSTERS } from '../../src/data.js';
import { FIELD_MVP_ENCOUNTERS, FIELD_MVP_IDS } from '../../src/field-mvp.js';

const SEED = Number(process.env.SEED || 11);
const MAX_SECONDS = 900;
const baseHp = Object.fromEntries(FIELD_MVP_IDS.map(id => [FIELD_MVP_ENCOUNTERS[id].kind, MONSTERS[FIELD_MVP_ENCOUNTERS[id].kind].hp]));

// `react` models a player who reads the marker: when the MVP starts a wind-up,
// the nearest character is ordered to step outside the ring. The simulation has
// no automatic dodge, so without this arm every run is effectively "pinned" and
// the telegraph looks unavoidable. `stationary` is the opposite: pin both
// characters every step so every ring lands.
function fight(id, { stationary = false, react = false } = {}) {
  const enc = FIELD_MVP_ENCOUNTERS[id];
  const level = MONSTERS[enc.kind].level;
  const s = createGame(SEED);
  const [a, b] = s.characters;
  const job = level >= 90 ? 'runeKnight' : level >= 40 ? 'knight' : 'swordsman';
  const healer = level >= 90 ? 'archBishop' : level >= 40 ? 'priest' : 'acolyte';
  for (const [c, j] of [[a, job], [b, healer]]) {
    c.level = level; c.job = j; c.attributes = autoAllocationPlan(c);
    c.hp = stats(c).hp; c.sp = stats(c).sp;
  }
  command(s, { type: 'party', ids: ['c1', 'c2'] });
  if (command(s, { type: 'deploy', ids: ['c1', 'c2'], mapId: enc.mapId })) return null;
  const m = createFieldMvpFixture(s, id);
  // An MVP is consent-gated: nothing attacks it until the party deliberately does.
  if (command(s, { type: 'focus', ids: ['c1', 'c2'], targetId: m.id })) return null;
  // `stationary` models a player who never reacts to a telegraph: both
  // characters are pinned in place every step, so any telegraphed zone under
  // them always lands. That is the difference the mechanic is supposed to make.
  const pinned = [a, b].map(c => ({ c, x: c.x, y: c.y }));
  let lowest = 1;
  let elapsed = 0;
  for (; elapsed < MAX_SECONDS; elapsed += 10) {
    // Watch the whole ten-second slice so a wind-up is noticed while it is live,
    // not after it has already resolved.
    for (let t = 0; t < 10; t++) {
      advance(s, 1, { effects: false });
      if (stationary) for (const p of pinned) { p.c.x = p.x; p.c.y = p.y; }
      const cast = s.maps[enc.mapId].telegraph;
      if (react && cast?.mvpId && cast.remaining > 0.6) {
        // Step out by position rather than by order: a `move` command would clear
        // the focus target, so the party would stop fighting the MVP and the arm
        // would measure disengagement instead of dodging.
        for (const c of [a, b]) {
          if (c.status === 'down' || Math.hypot(c.x - cast.x, c.y - cast.y) >= cast.radius) continue;
          const dx = c.x - cast.x || 1, dy = c.y - cast.y || 0;
          const length = Math.hypot(dx, dy) || 1;
          const step = cast.radius + 1.5;
          c.x = cast.x + dx / length * step;
          c.y = cast.y + dy / length * step;
        }
      }
      if (m.hp <= 0) break;
    }
    lowest = Math.min(lowest, a.hp / stats(a).hp, b.hp / stats(b).hp);
    if (s.characters.every(c => c.status === 'down')) return { id, level, wiped: true, at: elapsed, lowest: Math.round(lowest * 100) };
    if (m.hp <= 0) return { id, level, killed: elapsed, lowest: Math.round(lowest * 100) };
  }
  return { id, level, timeout: true, hpLeft: Math.round(m.hp), lowest: Math.round(lowest * 100) };
}

// Multipliers are relative to SHIPPED HP (which already includes
// MVP_HP_MULTIPLIER), so x1 is what a player meets today; the other rows bracket
// it so a later change can see what it is trading rather than re-deriving it.
for (const multiplier of [0.5, 1, 2]) {
  for (const [kind, hp] of Object.entries(baseHp)) MONSTERS[kind].hp = Math.round(hp * multiplier);
  const rows = FIELD_MVP_IDS.map(id => fight(id, { react: true })).filter(Boolean);
  console.log(`shipped hp x${multiplier}: ` + rows.map(r => `${r.id}=${r.wiped ? `WIPE@${r.at}s` : r.killed ? `${r.killed}s (lowest ${r.lowest}%)` : `timeout ${r.hpLeft}hp left`}`).join(' | '));
  for (const [kind, hp] of Object.entries(baseHp)) MONSTERS[kind].hp = hp;
}
// Reaction value: the same fight with the party pinned (every ring lands) and with
// the party free to walk out (rings are avoidable). The gap is the mechanic.
console.log('--- reacting vs pinned ---');
for (const id of FIELD_MVP_IDS) {
  const free = fight(id, { react: true }), pinned = fight(id, { stationary: true });
  if (!free || !pinned) continue;
  console.log(`${id}: dodging=${free.wiped ? `WIPE@${free.at}s` : `${free.killed}s`} (lowest ${free.lowest}%) | pinned=${pinned.wiped ? `WIPE@${pinned.at}s` : `${pinned.killed}s`} (lowest ${pinned.lowest}%)`);
}

// Does reacting to the telegraph matter? Same fights, with the party pinned in
// place so every telegraphed zone lands.
console.log('--- stationary party (never leaves a telegraph) ---');
for (const id of FIELD_MVP_IDS) {
  const r = fight(id, { stationary: true });
  if (r) console.log(`${r.id}: ${r.wiped ? `WIPE@${r.at}s` : r.killed ? `${r.killed}s (lowest ${r.lowest}%)` : `timeout, lowest ${r.lowest}%`}`);
}
