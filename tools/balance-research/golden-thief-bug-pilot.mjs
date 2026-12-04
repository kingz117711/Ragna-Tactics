// Full-HP pilot on the actual farm field. Synthetic builds, not a progression forecast.
// Run: node tools/balance-research/golden-thief-bug-pilot.mjs
import assert from 'node:assert/strict';
import { createGame, command, prepareFieldMvpRollout, tick, stats, autoAllocationPlan } from '../../src/sim.js';
import { defaultSkills, MAPS, monsterMaxHp, STEP } from '../../src/data.js';
import { FIELD_MVP_ENCOUNTERS } from '../../src/field-mvp.js';
import { snapToFloor } from '../../src/dungeon-navigation.js';

const { id, mapId } = FIELD_MVP_ENCOUNTERS.goldenThiefBug;
const gate = { enabled: [id] };
const seconds = 600;
for (const level of [40, 50]) {
  for (const seed of [11, 23, 41, 64]) {
    for (const dodge of [false, true]) {
      const s = createGame(seed), chars = s.characters, ids = chars.map(c => c.id);
      for (const [c, job, skills, activeSkills] of [
        [chars[0], 'knight', { bash: 5, pierce: 5 }, ['bash', 'pierce']],
        [chars[1], 'priest', { heal: 5, holy_light: 5 }, ['heal', 'holy_light']],
      ]) {
        Object.assign(c, defaultSkills(job), { level, job, jobLevel: 24, buildId: null, skills, activeSkills, activeSkill: activeSkills[0] });
        c.attributes = autoAllocationPlan(c);
        const st = stats(c); c.hp = st.hp; c.sp = st.sp;
      }
      assert.equal(command(s, { type: 'party', ids }), null);
      assert.equal(command(s, { type: 'deploy', ids, mapId }), null);
      prepareFieldMvpRollout(s, false, gate);
      const field = s.maps[mapId], boss = field.monsters.find(m => m.isFieldMvp);
      assert.ok(boss && boss.hp === monsterMaxHp(boss));
      const hp = boss.hp;
      assert.equal(command(s, { type: 'focus', ids, targetId: boss.id }), null);
      const idleMaps = new Set(Object.keys(MAPS).filter(key => key !== mapId));
      let elapsed = 0, moves = 0, lowestHp = 1;
      const downs = new Set();
      const moving = new Set();
      let handledCast;
      while (elapsed < seconds && boss.hp > 0 && chars.some(c => c.hp > 0 && c.mapId === mapId)) {
        tick(s, STEP, { effects: false, idleMaps });
        elapsed += STEP;
        for (const c of chars) {
          if (c.hp <= 0) downs.add(c.id);
          lowestHp = Math.min(lowestHp, c.hp / stats(c).hp);
        }
        const cast = field.telegraph;
        if (dodge && cast?.mvpId === boss.id && cast !== handledCast) {
          handledCast = cast;
          for (const c of chars.filter(c => c.mapId === mapId && c.hp > 0)) {
            if (Math.hypot(c.x - cast.x, c.y - cast.y) >= cast.radius) continue;
            const candidates = Array.from({ length: 12 }, (_, i) => {
              const a = i * Math.PI / 6;
              return snapToFloor(mapId, { x: cast.x + Math.cos(a) * (cast.radius + 2), y: cast.y + Math.sin(a) * (cast.radius + 2) });
            }).filter(p => Math.hypot(p.x - cast.x, p.y - cast.y) > cast.radius + 0.3);
            candidates.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y));
            if (candidates.length && !command(s, { type: 'move', ids: [c.id], point: candidates[0] })) {
              moving.add(c.id); moves++;
            }
          }
        }
        if (!cast) for (const c of chars.filter(c => moving.has(c.id))) {
          if (c.mapId === mapId && c.hp > 0 && boss.hp > 0)
            command(s, { type: 'focus', ids: [c.id], targetId: boss.id });
          moving.delete(c.id);
        }
      }
      console.log(JSON.stringify({ level, seed, dodge, startHp: hp, hpLeft: Math.round(boss.hp), cleared: boss.hp <= 0,
        seconds: Math.round(elapsed), downs: downs.size, moves, lowestHpPct: Math.round(lowestHp * 100) }));
    }
  }
}
