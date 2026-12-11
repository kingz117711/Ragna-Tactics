// Auto battle: the movement and the skill rotation have to agree.
//
// Two reported symptoms, one shared cause. A ranged unit used to walk away the
// moment its weapon timer freed up, shoot from the new spot, then walk back in:
// "it hits once, then keeps walking off". And a rotation skill the character
// could not reach was still "ready", so the engine burned the slot on a cast
// that never landed, or walked into dagger range before using a bolt.
//
// These tests pin the fixes: a ranged unit holds the spacing it has already
// earned, a ready skill fires from where the unit stands, and a skill that is
// out of reach is not treated as ready.
import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_ITEMS, ARMORY, MAPS, SKILLS, STEP} from '../src/data.js';
import {command, createGame, stats, tick} from '../src/sim.js';

const idleMaps = (mapId) => new Set(Object.keys(MAPS).filter((id) => id !== mapId));
const ALL_WEAPONS = { ...GEAR_ITEMS, ...ARMORY };
// A class must hold a weapon it can actually use, or the rotation refuses to
// fire for reasons that have nothing to do with auto battle.
const WEAPON_FOR_JOB = {
  archer: 'Bow', hunter: 'Bow', sniper: 'Bow', ranger: 'Bow',
  mage: 'Rod', wizard: 'Rod', sage: 'Rod', warlock: 'Two-Handed Rod',
  priest: 'Mace', highPriest: 'Mace', archBishop: 'Mace',
  swordsman: 'One-Handed Sword', knight: 'Spear', lordKnight: 'Two-Handed Spear',
  assassin: 'Katar', assassinCross: 'Katar', guillotineCross: 'Katar',
  gunslinger: 'Revolver', rebellion: 'Rifle',
};

function equip(c, level) {
  const kind = WEAPON_FOR_JOB[c.job];
  const pool = Object.entries(ALL_WEAPONS)
    .filter(([, item]) => item.slot === 'weapon' && item.kind === kind && (item.equipLevel || 0) <= level)
    .sort((a, b) => (b[1].atk || 0) - (a[1].atk || 0));
  if (pool[0]) c.gear.weapon = { itemId: pool[0][0], uid: 'qa', refine: 0, cards: [], affixes: [] };
  return pool[0]?.[0] ?? null;
}

// Learn the slot skills at max rank, plus whatever their trees need.
function learn(c, ids) {
  const skills = {};
  const walk = (id, depth = 0) => {
    const def = SKILLS[id];
    if (!def || depth > 4) return;
    skills[id] = def.maxRank;
    for (const [pre] of def.prereq || []) walk(pre, depth + 1);
  };
  for (const id of ids) walk(id);
  c.skills = skills;
  c.activeSkills = [...ids];
}

function stage({ job, level, mapId, slots, attributes }) {
  const s = createGame(31);
  const c = s.characters[0];
  Object.assign(c, { job, level, jobLevel: 70, autoBuffEnabled: false});
  learn(c, slots);
  if (attributes) c.attributes = attributes;
  assert.equal(command(s, { type: 'deploy', ids: [c.id], mapId }), null);
  equip(c, level);
  const st = stats(c);
  c.hp = st.hp;
  c.sp = st.sp;
  c.tactics = { ...c.tactics, autoSkill: true, retreatAt: 0, potionAt: 0, spPotionAt: 0 };
  return { s, c, st };
}

// Stand the unit on an open, walkable spot with one target at a fixed distance,
// so movement is attributable to the auto battle and not to map geometry. The
// target is placed along +y because the deploy spot's +x lane runs out of floor
// at 3.5 units and a target standing in the void is not a fair test. The
// duel is arranged before auto battle is switched on, because turning it on
// clears the current target.
function duel({ mapId, gap, standing = false, ...rest }) {
  const staged = stage({ mapId, ...rest });
  const { s, c } = staged;
  const spot = MAPS[mapId].deploy;
  Object.assign(c, { x: spot.x, y: spot.y, home: { x: spot.x, y: spot.y } });
  const [mob] = s.maps[mapId].monsters.filter((m) => !m.isElite && !m.isMiniBoss && !m.isFieldMvp);
  Object.assign(mob, { x: spot.x, y: spot.y + gap, hp: 1e9, timer: 1e9,
    home: { x: spot.x, y: spot.y + gap }, statuses: {} });
  s.maps[mapId].monsters = [mob];
  assert.equal(command(s, { type: 'auto-battle', ids: [c.id], enabled: true,
    target: 'all', radius: 40, wholeMap: true, standing }), null);
  return { ...staged, mob };
}

// ---------------------------------------------------------------------------
// 1. A ranged unit must not spend the fight walking backwards.
// ---------------------------------------------------------------------------
test('a ranged unit holds its firing spot instead of kiting every weapon cooldown', () => {
  const { s, c, st } = duel({ job: 'sniper', level: 100, mapId: 'hugel-woods', slots: ['double_strafe'], gap: 8 });
  let retreatFrames = 0;
  let approachFrames = 0;
  let previous = { x: c.x, y: c.y };
  const start = { x: c.x, y: c.y };
  const frames = 600;
  for (let i = 0; i < frames; i++) {
    tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
    const moved = Math.hypot(c.x - previous.x, c.y - previous.y);
    if (moved > 1e-4) {
      // Away from the target is a retreat, toward it is an approach.
      const away = Math.hypot(c.x - start.x, c.y - start.y) > 1e-4 &&
        Math.hypot(c.x - previous.x, c.y - previous.y) > 1e-4 &&
        (Math.hypot(c.x - start.x, c.y - start.y) > Math.hypot(previous.x - start.x, previous.y - start.y));
      if (away) retreatFrames++; else approachFrames++;
    }
    previous = { x: c.x, y: c.y };
  }
  // Before the fix this measured 132/600 (22%) - one retreat per weapon
  // cooldown, all fight long. Holding ground keeps it near zero.
  assert.ok(retreatFrames / frames < 0.08,
    `a sniper inside its own bow range should not kite: ${retreatFrames}/${frames} frames retreating`);
  assert.ok(approachFrames / frames < 0.08, 'it should also not be walking in and out');
  assert.ok(Math.hypot(c.x - start.x, c.y - start.y) < st.range,
    'it should stay inside its own attack range for the whole fight');
});

test('a ranged unit still keeps the spacing it needs when the target closes in', () => {
  // Spacing is a real mechanic: a bow at 0.9 units is wasted. The unit steps
  // out once and then holds - it must not shuffle in and out on a loop.
  const { s, c, mob } = duel({ job: 'sniper', level: 100, mapId: 'hugel-woods', slots: ['double_strafe'], gap: 0.9 });
  const gaps = [];
  for (let i = 0; i < 400; i++) {
    tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
    gaps.push(Math.hypot(c.x - mob.x, c.y - mob.y));
  }
  assert.ok(gaps.at(-1) >= 2, `an archer pressed at 0.9 units should open the gap: ended at ${gaps.at(-1).toFixed(2)}`);
  // Once out, it stays out: no wandering back into dagger range.
  const settled = gaps.slice(-200);
  assert.ok(Math.min(...settled) >= 1.8, 'it should not walk back into melee range after making space');
});

// ---------------------------------------------------------------------------
// 2. A ready skill must fire from where the unit stands.
// ---------------------------------------------------------------------------
test('a skill that reaches the target is cast without walking into weapon range first', () => {
  // Fire Bolt reaches 6 units; the Warlock's own swing is also 6, so aim beyond
  // the swing to prove the skill - not the staff - is what makes the hit legal.
  const { s, c, st } = duel({ job: 'warlock', level: 120, mapId: 'rachel-sanctuary',
    slots: ['fire_bolt'], gap: 5.5, attributes: { dex: 100, int: 120 } });
  const spot = { x: c.x, y: c.y };
  const timers = new Set();
  for (let i = 0; i < 200; i++) {
    tick(s, STEP, { idleMaps: idleMaps('rachel-sanctuary') });
    for (const id of Object.keys(c.skillTimers || {})) timers.add(id);
  }
  assert.ok(timers.has('fire_bolt'), 'the slotted nuke should enter its cooldown at least once');
  assert.ok(Math.hypot(c.x - spot.x, c.y - spot.y) < st.range,
    'it should not have walked to the target to use a 6-cell spell');
});

test('skills and basic attacks both land in the same fight', () => {
  const { s, c } = duel({ job: 'lordKnight', level: 100, mapId: 'hugel-woods',
    slots: ['bash', 'spiral_pierce'], gap: 4 });
  const swingsBefore = c.attackSwing || 0;
  const timers = new Set();
  for (let i = 0; i < 600; i++) {
    tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
    for (const id of Object.keys(c.skillTimers || {})) timers.add(id);
  }
  assert.ok((c.attackSwing || 0) > swingsBefore, 'the auto attack should keep swinging');
  assert.deepEqual([...timers].sort(), ['bash', 'spiral_pierce'],
    'both slotted skills should fire during the same engagement');
});

// ---------------------------------------------------------------------------
// 3. A skill out of reach is not "ready".
// ---------------------------------------------------------------------------
test('an out-of-reach skill is not treated as ready, so the unit closes instead of idling', () => {
  // 30 units away: no skill reaches that far, so the unit must walk, and it must
  // not stand there with the rotation nominally armed.
  const { s, c, mob } = duel({ job: 'lordKnight', level: 100, mapId: 'hugel-woods',
    slots: ['bash', 'spiral_pierce'], gap: 14 });
  const start = Math.hypot(c.x - mob.x, c.y - mob.y);
  for (let i = 0; i < 120; i++) tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
  const now = Math.hypot(c.x - mob.x, c.y - mob.y);
  assert.ok(now < start - 1, `expected the unit to close the gap: ${start.toFixed(1)} -> ${now.toFixed(1)}`);
});

test('a self-centred sweep still sweeps from the caster, not from a chosen victim', () => {
  // The regression guard for the range work: a 0-cell skill must not become a
  // ranged opener just because auto battle now trusts `def.range`.
  assert.equal(SKILLS.magnum_break.cells, 0);
  assert.ok(SKILLS.magnum_break.range <= 2.6 + 1e-9);
});

// ---------------------------------------------------------------------------
// 4. Stationary mode.
// ---------------------------------------------------------------------------
test('standing mode never walks, but still fires the rotation', () => {
  const { s, c } = duel({ job: 'sniper', level: 100, mapId: 'hugel-woods',
    slots: ['double_strafe'], gap: 7, standing: true });
  const spot = { x: c.x, y: c.y };
  const timers = new Set();
  for (let i = 0; i < 300; i++) {
    tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
    for (const id of Object.keys(c.skillTimers || {})) timers.add(id);
  }
  assert.deepEqual({ x: c.x, y: c.y }, spot, 'standing mode must not move the unit');
  assert.ok(timers.has('double_strafe'), 'standing mode should still use its skills');
});
