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

function fight(id) {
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
  let lowest = 1;
  let elapsed = 0;
  for (; elapsed < MAX_SECONDS; elapsed += 10) {
    advance(s, 10, { effects: false });
    lowest = Math.min(lowest, a.hp / stats(a).hp, b.hp / stats(b).hp);
    if (s.characters.every(c => c.status === 'down')) return { id, level, wiped: true, at: elapsed };
    if (m.hp <= 0) return { id, level, killed: elapsed, lowest: Math.round(lowest * 100) };
  }
  return { id, level, timeout: true, hpLeft: Math.round(m.hp), lowest: Math.round(lowest * 100) };
}

for (const multiplier of [1, 2, 3, 4, 6]) {
  for (const [kind, hp] of Object.entries(baseHp)) MONSTERS[kind].hp = Math.round(hp * multiplier);
  const rows = FIELD_MVP_IDS.map(fight).filter(Boolean);
  console.log(`hp x${multiplier}: ` + rows.map(r => `${r.id}=${r.wiped ? `WIPE@${r.at}s` : r.killed ? `${r.killed}s (lowest ${r.lowest}%)` : `timeout ${r.hpLeft}hp left`}`).join(' | '));
  for (const [kind, hp] of Object.entries(baseHp)) MONSTERS[kind].hp = hp;
}
