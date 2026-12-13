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
test('a ranged unit fights from where it stands instead of kiting', () => {
  const { s, c, mob, st } = duel({ job: 'sniper', level: 100, mapId: 'hugel-woods', slots: ['double_strafe'], gap: 8 });
  let retreatFrames = 0;
  let approachFrames = 0;
  let previous = { x: c.x, y: c.y };
  let lastDirection = 0;
  let reversals = 0;
  const start = { x: c.x, y: c.y };
  const frames = 600;
  for (let i = 0; i < frames; i++) {
    tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
    const moved = Math.hypot(c.x - previous.x, c.y - previous.y);
    if (moved > 1e-4) {
      // Which way did it step, relative to the target it is shooting?
      const ax = c.x - mob.x, ay = c.y - mob.y;
      const length = Math.hypot(ax, ay) || 1;
      const proj = ((c.x - previous.x) * ax + (c.y - previous.y) * ay) / length;
      const direction = Math.abs(proj) < 1e-6 ? 0 : Math.sign(proj);
      if (direction !== 0) {
        if (lastDirection !== 0 && direction !== lastDirection) reversals++;
        lastDirection = direction;
        if (direction > 0) retreatFrames++; else approachFrames++;
      }
    }
    previous = { x: c.x, y: c.y };
  }
  // Spacing is not a goal. What must not happen is the old loop: shoot, step
  // back, step in, shoot - forever.
  assert.ok(Math.hypot(c.x - start.x, c.y - start.y) < st.range + 4,
    `it wandered ${Math.hypot(c.x - start.x, c.y - start.y).toFixed(1)} units away from its firing spot`);
  // The actual bug was a reversal every weapon cooldown: shoot, step back, step
  // in, shoot. Constrain the flip-flopping rather than all movement.
  assert.ok(reversals <= 8,
    `it reversed ${reversals} times in ${frames} frames; that is the kite loop, not spacing`);
  assert.ok(retreatFrames + approachFrames < frames * 0.6,
    `it spent ${retreatFrames + approachFrames}/${frames} frames walking instead of shooting`);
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

// ---------------------------------------------------------------------------
// 5. Regression: the unit must never freeze in place.
// ---------------------------------------------------------------------------
// Movement is not a goal in itself - a bow that kills everything from one spot is
// working correctly. What must never happen is idling with nothing to do, or
// refusing to close on a target that is out of reach.
test('a ranged unit never idles when there is something to chase', () => {
  const { s, c } = stage({ job: 'ranger', level: 95, mapId: 'juno-field',
    slots: ['double_strafe', 'arrow_storm'], attributes: { str: 120, agi: 60, dex: 80, int: 1, vit: 60, luk: 1 } });
  command(s, { type: 'auto-battle', ids: [c.id], enabled: true, target: 'all', radius: 40, wholeMap: true });
  let idleWithoutTarget = 0;
  let fightingFrames = 0;
  let previous = { x: c.x, y: c.y };
  for (let i = 0; i < 900; i++) {
    c.hp = 1e9; c.sp = 1e9;
    tick(s, STEP, { idleMaps: idleMaps('juno-field') });
    const moved = Math.hypot(c.x - previous.x, c.y - previous.y) > 1e-4;
    previous = { x: c.x, y: c.y };
    if (c.targetId) fightingFrames++;
    else if (!moved) idleWithoutTarget++;
  }
  // The freeze bug looked exactly like this: a live target on the map and a
  // character that neither moves nor fights.
  assert.ok(idleWithoutTarget < 90, `it idled ${idleWithoutTarget}/900 frames with no target and no movement`);
  assert.ok(fightingFrames > 600, `it should be engaging for most of the fight, not ${fightingFrames}/900`);
});

// The behaviour the previous commit's regression test was really protecting.
test('an out-of-reach target is always closed on, from any class', () => {
  const { s, c, mob } = duel({ job: 'sniper', level: 100, mapId: 'hugel-woods', slots: ['double_strafe'], gap: 6 });
  for (let i = 0; i < 60; i++) tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
  const settled = Math.hypot(c.x - mob.x, c.y - mob.y);
  // Flee well beyond the bow's reach.
  Object.assign(mob, { x: c.x, y: c.y + 26, home: { x: c.x, y: c.y + 26 } });
  for (let i = 0; i < 240; i++) tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
  const after = Math.hypot(c.x - mob.x, c.y - mob.y);
  assert.ok(after < settled + 3,
    `it should have closed the gap after the target fled: ${settled.toFixed(1)} -> ${after.toFixed(1)}`);
});

test('a ranged unit in melee range keeps attacking instead of backing off', () => {
  // No kiting at all: a bow at point blank still fires.
  const { s, c, mob } = duel({ job: 'sniper', level: 100, mapId: 'hugel-woods', slots: ['double_strafe'], gap: 1.2 });
  const spot = { x: c.x, y: c.y };
  for (let i = 0; i < 200; i++) tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
  assert.ok(Math.hypot(c.x - spot.x, c.y - spot.y) < 1.5,
    `it should stand and shoot, not retreat: moved ${Math.hypot(c.x - spot.x, c.y - spot.y).toFixed(1)} units`);
});

test('a unit holding ground still chases a target that walks away', () => {
  // Holding space must never outrank closing distance, or the unit lets a mob
  // leave and keeps firing at empty ground.
  const { s, c, mob } = duel({ job: 'sniper', level: 100, mapId: 'hugel-woods', slots: ['double_strafe'], gap: 6 });
  // Let it engage and settle into a firing rhythm.
  for (let i = 0; i < 120; i++) tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
  const settled = Math.hypot(c.x - mob.x, c.y - mob.y);
  // Now the monster retreats, out of reach but still on open ground.
  Object.assign(mob, { x: c.x, y: c.y + 12, home: { x: c.x, y: c.y + 12 } });
  for (let i = 0; i < 240; i++) tick(s, STEP, { idleMaps: idleMaps('hugel-woods') });
  const after = Math.hypot(c.x - mob.x, c.y - mob.y);
  assert.ok(after < 14, `it should have followed the fleeing target: ${settled.toFixed(1)} -> ${after.toFixed(1)}`);
});

test('skills-only waits without normal attacks when SP is exhausted', () => {
  const {s,c,mob}=duel({job:'sniper',level:100,mapId:'hugel-woods',slots:['double_strafe'],gap:3,standing:true});
  c.autoBattle.skillsOnly=true;
  c.sp=0; c.tactics.autoSkill=true;
  const hp=mob.hp;
  for(let i=0;i<10;i++) { c.sp=0; tick(s,STEP,{idleMaps:idleMaps('hugel-woods')}); }
  assert.equal(mob.hp,hp);
  c.autoBattle.skillsOnly=false;
  for(let i=0;i<15;i++) tick(s,STEP,{idleMaps:idleMaps('hugel-woods')});
  assert.ok(mob.hp<hp);
});

test('GX can repeatedly auto-cast Rolling Cutter without a nine-second lockout',()=>{
  const {s,c,mob}=duel({job:'guillotineCross',level:130,mapId:'meadow',slots:['rolling_cutter'],gap:1,standing:true});
  c.autoBattle.skillsOnly=true;
  c.sp=stats(c).sp;
  let casts=0,previous=0;
  for(let i=0;i<30;i++){
    tick(s,STEP,{idleMaps:idleMaps('meadow')});
    const timer=c.skillTimers?.rolling_cutter||0;
    if(timer>previous+0.01)casts++;
    previous=timer;
  }
  assert.ok(casts>=3,`only ${casts} spins in three seconds`);
  assert.ok(mob.hp<1e9);
});

test('Ninja can repeatedly auto-cast Throw Kunai with its short action delay',()=>{
  const {s,c,mob}=duel({job:'ninja',level:90,mapId:'meadow',slots:['ninja_kunai'],gap:2,standing:true});
  c.autoBattle.skillsOnly=true;c.sp=stats(c).sp;
  let casts=0,previous=0;
  for(let i=0;i<30;i++){
    tick(s,STEP,{idleMaps:idleMaps('meadow')});
    const timer=c.skillTimers?.ninja_kunai||0;
    if(timer>previous+0.01)casts++;
    previous=timer;
  }
  assert.ok(casts>=3,`only ${casts} kunai casts in three seconds`);
  assert.ok(mob.hp<1e9);
});

test('GX Ripper-first priority opens with Rolling Cutter and then uses Ripper',()=>{
  const {s,c}=duel({job:'guillotineCross',level:130,mapId:'meadow',slots:['cross_ripper_slasher','rolling_cutter'],gap:1,standing:true});
  c.autoBattle.skillsOnly=true;c.sp=stats(c).sp;
  const seen=[];let previous={};
  for(let i=0;i<30;i++){
    tick(s,STEP,{idleMaps:idleMaps('meadow')});
    for(const id of ['rolling_cutter','cross_ripper_slasher']){
      const timer=c.skillTimers?.[id]||0;
      if(timer>(previous[id]||0)+0.01)seen.push(id);
      previous[id]=timer;
    }
  }
  assert.ok(seen.length>=2,JSON.stringify(seen));
  assert.deepEqual(seen.slice(0,2),['rolling_cutter','cross_ripper_slasher']);
});

test('Monk auto priority skips Chain Combo until Trifecta opens it',()=>{
  const {s,c}=duel({job:'monk',level:90,mapId:'meadow',slots:['chain_combo','raging_trifecta'],gap:1,standing:true});
  c.autoBattle.skillsOnly=true;c.sp=stats(c).sp;
  const seen=[];let previous={};
  for(let i=0;i<70;i++){
    tick(s,STEP,{idleMaps:idleMaps('meadow')});
    for(const id of ['raging_trifecta','chain_combo']){
      const timer=c.skillTimers?.[id]||0;
      if(timer>(previous[id]||0)+0.01)seen.push(id);
      previous[id]=timer;
    }
  }
  assert.ok(seen.length>=2,JSON.stringify(seen));
  assert.deepEqual(seen.slice(0,2),['raging_trifecta','chain_combo']);
});

// ---------------------------------------------------------------------------
// Auto chase retargeting: a far lock must not walk past clearly closer mobs.
// ---------------------------------------------------------------------------
test('an auto chase abandons a far lock for a clearly closer mob on a clear path', () => {
  const mapId = 'hugel-woods';
  const { s, c, mob: far } = duel({ job: 'sniper', level: 100, mapId, slots: ['double_strafe'], gap: 40 });
  const spot = MAPS[mapId].deploy;
  for (let i = 0; i < 5; i++) tick(s, STEP, { idleMaps: idleMaps(mapId) });
  assert.equal(c.targetId, far.id, 'the far mob should be locked first');
  const near = { ...far, id: 'm999001', x: spot.x, y: spot.y + 34, home: { x: spot.x, y: spot.y + 34 },
    hp: 1e9, timer: 1e9, statuses: {} };
  s.maps[mapId].monsters.push(near);
  for (let i = 0; i < 20; i++) tick(s, STEP, { idleMaps: idleMaps(mapId) });
  assert.equal(c.targetId, near.id,
    'the chase should switch to the closer mob instead of walking to the far one');
  assert.ok(Math.hypot(c.x - near.x, c.y - near.y) < Math.hypot(c.x - far.x, c.y - far.y),
    'the character should end up nearer to the mob it is now chasing');
});

test('a nearly tied mob does not steal the chase, a clearly closer one does', () => {
  const mapId = 'hugel-woods';
  const { s, c, mob: far } = duel({ job: 'sniper', level: 100, mapId, slots: ['double_strafe'], gap: 40 });
  const spot = MAPS[mapId].deploy;
  const add = (id, dy) => {
    const mob = { ...far, id, x: spot.x, y: spot.y + dy, home: { x: spot.x, y: spot.y + dy },
      hp: 1e9, timer: 1e9, statuses: {} };
    s.maps[mapId].monsters.push(mob);
    return mob;
  };
  for (let i = 0; i < 5; i++) tick(s, STEP, { idleMaps: idleMaps(mapId) });
  const first = add('m999001', 34);
  for (let i = 0; i < 5; i++) tick(s, STEP, { idleMaps: idleMaps(mapId) });
  assert.equal(c.targetId, first.id, 'the clearly closer mob should take over the chase');
  const tied = add('m999002', 33.2);
  for (let i = 0; i < 10; i++) tick(s, STEP, { idleMaps: idleMaps(mapId) });
  assert.equal(c.targetId, first.id,
    'a mob less than 1.25 units nearer must not flip the lock back and forth');
  const clearer = add('m999003', 30);
  for (let i = 0; i < 8; i++) tick(s, STEP, { idleMaps: idleMaps(mapId) });
  assert.equal(c.targetId, clearer.id, 'a clearly nearer mob should still win the chase');
});

test('a manual focus keeps its target while a closer mob walks up', () => {
  const mapId = 'hugel-woods';
  const { s, c, mob: far } = duel({ job: 'sniper', level: 100, mapId, slots: ['double_strafe'], gap: 14 });
  const spot = MAPS[mapId].deploy;
  assert.equal(command(s, { type: 'focus', ids: [c.id], targetId: far.id }), null);
  const near = { ...far, id: 'm999002', x: spot.x, y: spot.y - 10, home: { x: spot.x, y: spot.y - 10 },
    hp: 1e9, timer: 1e9, statuses: {} };
  s.maps[mapId].monsters.push(near);
  assert.ok(Math.hypot(c.x - near.x, c.y - near.y) < Math.hypot(c.x - far.x, c.y - far.y),
    'sanity: the new mob is closer than the focused target');
  for (let i = 0; i < 60; i++) tick(s, STEP, { idleMaps: idleMaps(mapId) });
  assert.equal(c.targetId, far.id, 'a player-issued focus must never be stolen by auto retargeting');
});

for (const [job,level,slots] of [['swordsman',50,['bash']],['sniper',100,['double_strafe']]]) {
  for (const order of ['middle-first','nearest-first']) {
    test(`${job} during cooldown chooses the nearest eligible new target (${order})`,()=>{
      const mapId='hugel-woods';
      const {s,c,mob:far,st}=duel({job,level,mapId,slots,gap:36});
      const make=(id,dy)=>({...far,id,x:c.x,y:c.y+dy,home:{x:c.x,y:c.y+dy},statuses:{}});
      const near=make('m999011',21), middle=make('m999012',22);
      const dead=make('m999013',8);dead.hp=0;dead.respawn=60;
      const mvp=make('m999014',6);mvp.isFieldMvp=true;
      assert.ok(21>st.range,JSON.stringify({range:st.range}));
      assert.ok(22-21<1.25,'both qualify against the far lock but not each other');
      s.maps[mapId].monsters=[far,dead,mvp,...(order==='middle-first'?[middle,near]:[near,middle])];
      Object.assign(c,{targetId:far.id,attackTimer:1.5,tactics:{...c.tactics,autoSkill:false}});
      tick(s,STEP,{idleMaps:idleMaps(mapId)});
      assert.ok(c.attackTimer>0,'first frame still in basic cooldown');
      assert.equal(c.targetId,near.id);
      for(let i=0;i<5;i++)tick(s,STEP,{idleMaps:idleMaps(mapId)});
      assert.equal(c.targetId,near.id,'old middle target cannot steal the new lock');
    });
  }
}

test('lowest HP keeps its existing chase while on cooldown',()=>{
  const mapId='hugel-woods';
  const {s,c,mob:far}=duel({job:'sniper',level:100,mapId,slots:['double_strafe'],gap:36});
  far.hp=2000;
  const nearer={...far,id:'m999021',x:c.x,y:c.y+20,home:{x:c.x,y:c.y+20},hp:100000};
  s.maps[mapId].monsters.push(nearer);
  Object.assign(c,{targetId:far.id,attackTimer:1.5,tactics:{...c.tactics,autoSkill:false,targetPref:'lowest'}});
  tick(s,STEP,{idleMaps:idleMaps(mapId)});
  assert.equal(c.targetId,far.id);
});
