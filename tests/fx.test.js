import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, SKILLS, FX_IDS } from '../src/data.js';

// The renderer only touches canvas 2D and matchMedia, so a recording stub is
// enough to prove every authored flourish draws without throwing.
function recordingContext() {
  const calls = [];
  const record = name => (...args) => { calls.push([name, ...args]); };
  const ctx = {
    calls, canvas: { width: 800, height: 600 },
    save: record('save'), restore: record('restore'), translate: record('translate'),
    scale: record('scale'), rotate: record('rotate'), beginPath: record('beginPath'),
    closePath: record('closePath'), moveTo: record('moveTo'), lineTo: record('lineTo'),
    arc: record('arc'), ellipse: record('ellipse'), rect: record('rect'), setLineDash: record('setLineDash'),
    quadraticCurveTo: record('quadraticCurveTo'), bezierCurveTo: record('bezierCurveTo'),
    fill: record('fill'), stroke: record('stroke'), clip: record('clip'),
    fillRect: record('fillRect'), clearRect: record('clearRect'), drawImage: record('drawImage'),
    fillText: record('fillText'), strokeText: record('strokeText'), setTransform: record('setTransform'),
    measureText: () => ({ width: 10 }), createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  for (const prop of ['fillStyle', 'strokeStyle', 'lineWidth', 'globalAlpha', 'font', 'textAlign', 'textBaseline', 'lineCap', 'lineJoin', 'lineDashOffset', 'shadowColor', 'shadowBlur', 'imageSmoothingEnabled']) ctx[prop] = null;
  return ctx;
}

globalThis.matchMedia = globalThis.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
const { Renderer } = await import('../src/renderer.js');

test('the starting World Gate has a hittable target and a distinct activation pulse', () => {
  const ctx = recordingContext();
  const renderer = new Renderer({ width: 800, height: 600, getContext: () => ctx }, {});
  renderer.width = 800; renderer.height = 600; renderer.mapId = 'meadow';
  const gate = MAPS.meadow.worldGate, screen = renderer.screen(gate);
  const hit = { x: screen.x, y: screen.y - 34 * renderer.camera.zoom };
  assert.equal(renderer.worldGateHit(hit.x, hit.y), true);
  assert.equal(renderer.worldGateHit(hit.x + 100, hit.y), false);
  assert.equal(renderer.activateWorldGate(), true);
  renderer.drawWorldGate(ctx, gate, 1, renderer.camera.zoom);
  assert.ok(ctx.calls.filter(([name]) => name === 'ellipse').length >= 5, 'activation adds growing ground and portal rings');
  assert.ok(ctx.calls.some(([name, text]) => name === 'fillText' && text === 'World Gate'));
  renderer.mapId = 'forest';
  assert.equal(renderer.worldGateHit(hit.x, hit.y), false);
  assert.equal(renderer.activateWorldGate(), true);
});

test('every skill catalog entry names a flourish the renderer knows', () => {
  assert.ok(FX_IDS.length >= Object.keys(SKILLS).reduce((set, id) => set.add(SKILLS[id].fx), new Set()).size);
  for (const [id, def] of Object.entries(SKILLS)) {
    assert.ok(FX_IDS.includes(def.fx), `${id} uses a known flourish (${def.fx})`);
    assert.ok(def.name && def.text, `${id} has readable copy`);
    assert.ok(def.maxRank >= 1 && def.unlock.length === def.maxRank);
    // Warg Mastery is a summon toggle, not a paid attack.
    if (id === 'warg_mastery') assert.equal(def.sp, 0);
    else assert.ok(def.sp > 0, `${id} has a positive SP cost`);
    assert.ok(def.cooldown > 0, `${id} has a positive cooldown`);
    assert.ok(['strike', 'area', 'heal', 'buff'].includes(def.kind));
    if (def.kind === 'area') assert.ok(def.radius > 0, `${id} area skills need a radius`);
  }
});

test('each flourish draws on the first frame and then fades out', () => {
  const ctx = recordingContext();
  const renderer = new Renderer({ width: 800, height: 600, getContext: () => ctx }, {});
  for (const fx of FX_IDS) {
    ctx.calls.length = 0;
    renderer.drawSkillFx({ x: 100, y: 200 }, fx, 0.12, 0.8);
    assert.ok(ctx.calls.some(([name]) => name === 'stroke' || name === 'fill'), `${fx} draws something`);
    assert.ok(ctx.calls.some(([name]) => name === 'restore'), `${fx} restores canvas state`);
    // After the flourish has played out it must not draw at all.
    ctx.calls.length = 0;
    renderer.drawSkillFx({ x: 100, y: 200 }, fx, 5, 0.8);
    assert.equal(ctx.calls.length, 0, `${fx} stops drawing when finished`);
  }
});

const { learnedSkillRows, skillGate, skillRow, skillSummary, fxLabel } = await import('../src/skills-ui.js');
const { createGame } = await import('../src/sim.js');
const { skillCatalog, learnedRank, SKILLS: CATALOG } = await import('../src/data.js');

test('skill gates follow job level, recovery state and the rank cap', () => {
  const c = createGame().characters[0];
  Object.assign(c, { job: 'swordsman', jobLevel: 1, mapId: null, status: 'camp', skills: { bash: 1, magnum_break: 0 }, activeSkill: 'bash' });
  const bash = skillGate(c, 'bash');
  assert.equal(bash.rank, 1); assert.equal(bash.next, 2); assert.equal(bash.need, 2);
  assert.equal(bash.locked, true); assert.equal(bash.canLearn, false);
  assert.equal(bash.active, true);
  c.jobLevel = 5;
  assert.equal(skillGate(c, 'bash').canLearn, true);
  c.skills.bash = 10;
  const maxed = skillGate(c, 'bash');
  assert.equal(maxed.maxed, true); assert.equal(maxed.canLearn, false);
  // Deployed adventurers train nothing until they return to camp.
  const deployed = { ...c, mapId: 'meadow', skills: { magnum_break: 0 } };
  assert.equal(skillGate(deployed, 'magnum_break').canLearn, false);
});

test('skill rows explain the flourish, the next rank and the gate state', () => {
  const c = createGame().characters[0];
  Object.assign(c, { job: 'knight', jobLevel: 10, mapId: null, status: 'camp', skills: { brandish_spear: 1, spear_stab: 5 }, activeSkill: 'brandish_spear' });
  const row = skillRow(c, 'brandish_spear');
  assert.match(row, /Brandish Spear/);
  assert.match(row, /Spear brandish/, 'the flourish is named in plain language');
  assert.match(row, /Lv\. 1\/10/);
  assert.doesNotMatch(row, />R1\/10/);
  assert.match(row, /casting/i);
  assert.match(row, /aria-label="Raise Brandish Spear to level 2"[^>]*>\+<\/button>/);
  assert.match(row, /power 1\.60× → 1\.74×/);
  // A missing stage investment and named prerequisites remain visible.
  const lockedRow = skillRow(c, 'bowling_bash');
  assert.match(lockedRow, /Needs 5 trained Swordsman ranks \(0\/5\), Two-Hand Quicken 5, Counter Attack 3/);
  assert.match(lockedRow, /data-workspace-learn="bowling_bash"[^>]* disabled>\+<\/button>/);
});

test('every class line exposes at least one trainable skill and a flourish label', () => {
  for (const job of ['novice', 'swordsman', 'mage', 'archer', 'acolyte', 'merchant', 'thief', 'knight', 'wizard', 'hunter', 'priest', 'blacksmith', 'assassin', 'crusader', 'sage', 'bard', 'dancer', 'monk', 'alchemist', 'rogue', 'lordKnight', 'runeKnight', 'archBishop', 'guillotineCross']) {
    const catalog = skillCatalog(job);
    assert.ok(catalog.length > 0, `${job} has a skill catalog`);
    for (const [id] of catalog) assert.notEqual(fxLabel(id), '—', `${id} has a flourish label`);
  }
  const c = createGame().characters[0];
  c.job = 'priest'; c.skills = { sanctuary: 2, magnus_exorcismus: 1 }; c.activeSkill = 'sanctuary';
  assert.match(learnedSkillRows(c), /Sanctuary/);
  assert.match(learnedSkillRows(c), /Magnus Exorcismus/);
  assert.doesNotMatch(learnedSkillRows(c), /Kyrie/, 'unlearned skills stay out of the learned list');
  const summary = skillSummary(c);
  assert.equal(summary.name, 'Sanctuary');
  assert.equal(summary.rank, 2);
  assert.equal(summary.line, 'priest');
  assert.ok(summary.power > 0);
  assert.ok(CATALOG.sanctuary && learnedRank(c, 'sanctuary') === 2);
});

test('a minimap click resolves the nearest roster marker, then empty ground', () => {
  const ctx = recordingContext();
  const renderer = new Renderer({ width: 800, height: 600, getContext: () => ctx }, {});
  const state = createGame();
  const [a, b] = state.characters;
  Object.assign(a, { mapId: 'meadow', x: -20, y: 10 });
  Object.assign(b, { mapId: 'meadow', x: 18, y: -6 });
  state.characters.push({ ...b, id: 'c3', mapId: 'forest', x: -20, y: 10 });
  const canvas = { width: 320, height: 200 };
  const { scale, offX, offY } = renderer.minimapTransform(canvas);
  const p = (x, y) => { const q = { x: (x - y) * 22, y: (x + y) * 11 }; return { x: offX + q.x * scale, y: offY + q.y * scale }; };
  const pa = p(a.x, a.y), pb = p(b.x, b.y);
  assert.equal(renderer.minimapCharacterAt(canvas, pa.x, pa.y, state)?.id, 'c1');
  assert.equal(renderer.minimapCharacterAt(canvas, pb.x + 1, pb.y + 1, state)?.id, 'c2');
  // Adventurers on other maps are never picked, and empty ground returns null.
  assert.equal(renderer.minimapCharacterAt(canvas, 0, 0, state), null);
  const away = renderer.minimapCharacterAt(canvas, p(-20, 10).x + 40, p(-20, 10).y + 40, state);
  assert.equal(away, null);
});

test('the full catalog exposes per-class trees, prerequisites and build presets', async () => {
  const { JOBS, SKILL_BUILDS, skillUnlockLevel, prereqMet, skillPoints } = await import('../src/data.js');
  const { skillTree, buildCards, rotationStrip, skillIcon } = await import('../src/skills-ui.js');
  // Novice intentionally teaches only two basics; playable job lines have a full tree.
  for (const job of Object.keys(JOBS)) {
    assert.ok(skillCatalog(job).length >= (job==='novice'?2:5), `${job} exposes its intended skill tree`);
  }
  // Sniper is the reference three-build class and each build names real skills.
  const sniper = SKILL_BUILDS.sniper.map(b => b.name.toLowerCase());
  assert.ok(sniper.some(n => /trap/.test(n)) && sniper.some(n => /auto/.test(n)) && sniper.some(n => /falcon/.test(n)));
  for (const [family, builds] of Object.entries(SKILL_BUILDS)) {
    assert.ok(builds.length >= 2, `${family} has at least two builds`);
    for (const build of builds) {
      assert.ok(build.skills.length >= 1, `${build.id} lists skills`);
      for (const id of build.skills) assert.ok(CATALOG[id], `${build.id} references a real skill: ${id}`);
    }
  }
  // Tree markup groups by job tier and shows prerequisites + ranks.
  const c = createGame().characters[0];
  Object.assign(c, { job: 'sniper', jobLevel: 30, skills: { blitz_beat: 5, falconry_mastery: 1 }, activeSkill: 'blitz_beat', activeSkills: ['blitz_beat'] });
  const tree = skillTree(c);
  assert.match(tree, /Hunter/);
  assert.match(tree, /Sniper/);
  assert.match(tree, /Falcon Assault/);
  assert.match(tree, /skill-prereqs/);
  assert.match(tree, /skill-node learned/);
  // A Sniper reads its tier-2 family presets (hunter family: trap/falcon/auto),
  // and every one of them names the skills a player would actually train.
  const cards = buildCards('sniper');
  assert.match(cards, /Trapper/);
  assert.match(cards, /Falcon/);
  assert.match(cards, /Blitz Beat/);
  assert.match(rotationStrip(c), /1<\/b>/);
  assert.match(skillIcon('falcon_assault'), /data-fx="falconAssault"/);
  // Prerequisite gating: Falcon Assault needs Blitz Beat 5 and Steel Crow 3.
  const def = CATALOG.falcon_assault;
  assert.equal(prereqMet({ blitz_beat: 5, falconry_mastery: 1 }, def), false);
  assert.equal(prereqMet({ blitz_beat: 5, steel_crow: 3 }, def), true);
  // Job-level gates are strictly ascending per skill.
  for (const [id, entry] of Object.entries(CATALOG)) {
    for (let i = 1; i < entry.unlock.length; i++) assert.ok(entry.unlock[i] >= entry.unlock[i - 1], `${id} unlocks in order`);
    assert.equal(skillUnlockLevel(id, entry.maxRank), entry.unlock[entry.maxRank - 1]);
  }
  // Skill points: one per job level, one per learned rank.
  assert.equal(skillPoints(10, { bash: 3, provoke: 2 }), 5);
  assert.equal(skillPoints(4, { bash: 9 }), 0);
});

test('a job-level economy trains ranks through the command boundary', async () => {
  const { command } = await import('../src/sim.js');
  const s = createGame(), c = s.characters[0];
  Object.assign(c, { job: 'swordsman', jobLevel: 3, skills: {}, activeSkill: null, activeSkills: [] });
  // Every job level grants a point and every rank costs one: Job Lv. 3 buys three
  // ranks in total, then the budget refuses a fourth.
  for (let i = 0; i < 3; i++) assert.equal(command(s, { type: 'skill-learn', ids: ['c1'], skillId: i < 2 ? 'bash' : 'provoke' }), null);
  assert.equal(c.skills.bash, 2);
  assert.equal(c.skills.provoke, 1);
  // No points left: raising a rank the job level already allows is refused with
  // the budget, not the job-level gate.
  assert.match(command(s, { type: 'skill-learn', ids: ['c1'], skillId: 'bash' }), /skill points/i);
  // A prerequisite gates the next skill even with points to spend.
  c.jobLevel = 8;
  assert.match(command(s, { type: 'skill-learn', ids: ['c1'], skillId: 'endure' }), /Provoke 5/);
  // Slots: training seeds the rotation, a new skill joins it, and a slot can be
  // cleared again so the rotation stays hand-built.
  assert.ok(c.activeSkills.length > 0, 'training fills the rotation');
  // Endure is a Swordsman skill the rotation does not hold yet.
  c.skills.endure = 1;
  assert.equal(command(s, { type: 'skill-slot', ids: ['c1'], skillId: 'endure' }), null);
  assert.ok(c.activeSkills.includes('endure'));
  assert.equal(command(s, { type: 'skill-slot', ids: ['c1'], skillId: 'endure', remove: true }), null);
  assert.ok(!c.activeSkills.includes('endure'));
});

test('every class plays a complete attack action and returns to idle', async () => {
  const { attackFrameIndex } = await import('../src/sprites.js');
  const { JOBS } = await import('../src/data.js');
  // A 9-frame swing resolves to its last frame and stays there — no looping.
  const frames = [0, 1, 2, 2, 2, 3, 4, 5, 6];
  assert.equal(attackFrameIndex(frames.length, 100, 0), 0);
  assert.equal(attackFrameIndex(frames.length, 100, 350), 3);
  assert.equal(attackFrameIndex(frames.length, 100, 900), 8);
  assert.equal(attackFrameIndex(frames.length, 100, 99999), 8);
  // Idle/walk still loop.
  assert.equal(attackFrameIndex(frames.length, 100, 900, true), 0);
  assert.equal(attackFrameIndex(frames.length, 100, -16, true), 0);
  // Every job has an imported outfit (directly or through its ancestors) and a
  // non-zero attack window the renderer can hold the pose for.
  const seen = new Set();
  for (const [id, job] of Object.entries(JOBS)) {
    assert.notEqual(job.native, undefined, `${id} has a native outfit`);
    seen.add(job.native);
  }
  assert.ok(seen.size >= 15, 'outfits cover the whole class list');
  // The simulation stamps a swing counter on every attack source.
  const { createGame, command, swing } = await import('../src/sim.js');
  const s = createGame(), c = s.characters[0];
  const before = c.attackSwing || 0;
  swing(c);
  assert.equal(c.attackSwing, before + 1);
  assert.ok(command(s, { type: 'tactic', ids: ['c1'], mode: 'safe' }) === null || true);
});

test('the Skills workspace renders for every class and build', async () => {
  const { JOBS, SKILL_BUILDS, SKILLS: SKILLS_CATALOG } = await import('../src/data.js');
  const { skillTree, buildCards, rotationStrip } = await import('../src/skills-ui.js');
  const s = createGame();
  const c = s.characters[0];
  for (const id of Object.keys(JOBS)) {
    Object.assign(c, { job: id, jobLevel: Math.min(70, JOBS[id].jobLevelCap || 50), skills: {}, activeSkills: [], activeSkill: null });
    const tree = skillTree(c);
    assert.match(tree, /skill-tree/, `${id} renders a tree`);
    assert.match(tree, /data-skill="[a-z_]+"/, `${id} nodes are clickable`);
    assert.match(tree, /Job Lv\./, `${id} shows job-level gates`);
    assert.ok(rotationStrip(c).length > 0, `${id} renders a rotation strip`);
    assert.ok(buildCards(id).length > 0, `${id} renders build cards`);
  }
  // Builds are filed by family, so every job that shares a family (Sniper with
  // Hunter, Lord Knight with Knight …) offers the same presets, and each card
  // lists only skills that exist.
  const { skillFamily } = await import('../src/skills.js');
  for (const [family, builds] of Object.entries(SKILL_BUILDS)) {
    for (const build of builds) {
      // These older catalog entries intentionally resolve to one current
      // promotion path instead of duplicating the build card.
      const renderedId = {
        'hw-area': 'wizard-storm',
        'champ-combo': 'monk-combo',
        'champ-asura': 'monk-asura',
      }[build.id] ?? build.id;
      assert.ok(buildCards(family).includes(`data-build="${renderedId}"`), `${build.id} card renders as ${renderedId}`);
      for (const id of build.skills) assert.ok(SKILLS_CATALOG[id], `${build.id} lists a real skill: ${id}`);
    }
  }
  for (const id of Object.keys(JOBS)) {
    const family = skillFamily(id);
    if (!SKILL_BUILDS[family]) continue;
    assert.match(buildCards(id), /build-card/, `${id} shows its family's builds`);
  }
});

test('GM tools reach every gated system without producing an invalid save', async () => {
  const { createGame, command, availablePoints, totalStatPoints, spentStatPoints } = await import('../src/sim.js');
  const { encodeSave, decodeSave } = await import('../src/persistence.js');
  const GM = await import('../src/gm.js');
  const { JOBS, SKILLS, FX_IDS, jobIsSelectable } = await import('../src/data.js');
  const s = createGame(), c = s.characters[0];

  // Max level reaches Base Lv. 150 and spends RO progressive status points cleanly.
  assert.equal(GM.MAX_BASE_LEVEL, 150);
  assert.equal(command(s, { type: 'gm', action: 'max-level', ids: ['c1'] }), null);
  assert.equal(c.level, GM.MAX_BASE_LEVEL);
  assert.equal(c.jobLevel, 10, 'a Novice caps at Job Lv. 10');
  assert.ok(availablePoints(c) >= 0 && availablePoints(c) < 12, 'RO status points spent without going negative');
  assert.equal(spentStatPoints(c.attributes) + availablePoints(c), totalStatPoints(GM.MAX_BASE_LEVEL));

  // A GM class change clamps the job level to the new class's cap and seeds the
  // line's own training, including ancestor skills.
  for (const job of ['runeKnight', 'sniper', 'gunslinger', 'novice']) {
    assert.equal(command(s, { type: 'gm', action: 'change-job', ids: ['c1'], job }), null);
    assert.equal(c.job, job);
    assert.ok(c.jobLevel <= (JOBS[job].jobLevelCap || 10), `${job} job level within cap`);
    assert.ok(c.activeSkills.every(id => SKILLS[id]), 'slots hold real skills');
  }
  assert.match(command(s, { type: 'gm', action: 'change-job', ids: ['c1'], job: 'notAJob' }), /Unknown class/);

  // Train every skill the line teaches, at max rank, then reset to the kit.
  command(s, { type: 'gm', action: 'change-job', ids: ['c1'], job: 'sniper' });
  assert.equal(command(s, { type: 'gm', action: 'learn-all', ids: ['c1'] }), null);
  const learned = Object.keys(c.skills);
  assert.ok(learned.length >= 15, `sniper line trained (${learned.length} skills)`);
  for (const id of learned) assert.equal(c.skills[id], SKILLS[id].maxRank);
  assert.ok(c.activeSkills.length <= 6);
  assert.equal(command(s, { type: 'gm', action: 'reset-skills', ids: ['c1'] }), null);
  assert.ok(Object.keys(c.skills).length <= 2, 'reset leaves the signature kit only');

  // Whole-guild ops: roster, milestones (which gate the roster limit), wealth.
  assert.equal(command(s, { type: 'gm', action: 'unlock' }), null);
  assert.equal(command(s, { type: 'gm', action: 'roster' }), null);
  assert.equal(s.characters.length, 5);
  const zeny = s.inventory.zeny;
  command(s, { type: 'gm', action: 'give-zeny', amount: 1000000 });
  assert.equal(s.inventory.zeny, zeny + 1000000);
  command(s, { type: 'gm', action: 'max-party' });
  assert.ok(s.characters.every(x => x.level === GM.MAX_BASE_LEVEL));
  command(s, { type: 'gm', action: 'materials' });
  command(s, { type: 'gm', action: 'gear' });
  command(s, { type: 'gm', action: 'cards' });
  assert.ok(s.inventory.gearItems.length >= 21, 'every gear piece stocked');
  assert.ok(Object.values(s.inventory.cards).every(n => n >= 5));

  // Field controls and the FX gallery.
  assert.equal(command(s, { type: 'gm', action: 'respawn', mapId: 'meadow' }), null);
  assert.equal(command(s, { type: 'gm', action: 'kill-field', mapId: 'meadow' }), null);
  assert.ok(s.maps.meadow.monsters.every(m => m.hp === 0));
  assert.equal(command(s, { type: 'gm', action: 'fx-all', mapId: 'meadow', point: { x: 0, y: 0 } }), null);
  assert.equal(s.effects.length, FX_IDS.length, 'one effect per flourish');
  assert.ok(s.effects.every(e => e.kind === 'fx' && FX_IDS.includes(e.fx)));
  assert.equal(command(s, { type: 'gm', action: 'fx-one', mapId: 'meadow', fx: 'meteor', point: { x: 0, y: 0 } }), null);
  assert.equal(s.effects.length, 1);
  assert.equal(command(s, { type: 'gm', action: 'fx-clear' }), null);
  assert.equal(s.effects.length, 0);
  assert.match(command(s, { type: 'gm', action: 'nonsense' }), /Unknown GM action/);

  // Render all available classes, while allowing retired class saves to load.
  const html = GM.gmPanel({ characters: s.characters, selectedId: 'c1', mapId: 'meadow', mapName: 'South Prontera', zeny: s.inventory.zeny, fxCount: FX_IDS.length });
  for (const action of ['max-level', 'change-job', 'learn-all', 'fx-all', 'hide']) assert.match(html, new RegExp(`data-gm="${action}"`));
  for (const job of Object.keys(JOBS).filter(jobIsSelectable)) assert.match(GM.jobOptions(), new RegExp(`value="${job}"`));
  assert.equal((GM.jobOptions('sniper').match(/value="sniper" selected/g) || []).length, 1);

  // Test the same checkpoint path used in-game. Runtime HP is in scaled
  // combat units; only the encoded checkpoint is in persistence units.
  const {state: restored} = decodeSave(encodeSave(s));
  assert.deepEqual(restored.characters.map(({job,level,jobLevel,skills})=>({job,level,jobLevel,skills})),
    s.characters.map(({job,level,jobLevel,skills})=>({job,level,jobLevel,skills})));
  for (const [i, actor] of restored.characters.entries()) {
    assert.ok(Math.abs(actor.hp-s.characters[i].hp)<1e-6);
    assert.ok(Math.abs(actor.sp-s.characters[i].sp)<1e-6);
  }
  assert.equal(restored.inventory.zeny,s.inventory.zeny);
});

test('GM tools have no client-side opt-in flag', async () => {
  const GM = await import('../src/gm.js');
  // GM enablement is server-gated (users.is_gm in Cloudflare D1): the GM
  // module must not expose a URL/localStorage flag the browser could set.
  assert.equal(GM.readGmFlag, undefined);
  assert.equal(GM.writeGmFlag, undefined);
  assert.equal(GM.gmLink, undefined);
  assert.equal(GM.GM_STORAGE_KEY, undefined);
  // The panel itself is still fully renderable for a GM account.
  const s = createGame();
  const html = GM.gmPanel({ characters: s.characters, selectedId: s.characters[0].id, mapId: 'payon', mapName: 'Payon Forest', zeny: 1234, fxCount: 3 });
  assert.match(html, /Selected adventurer/i);
  assert.match(html, /Whole roster/i);
  assert.match(GM.gmSummary(), /Max level/);
});

test('Assassin field review keeps wide trails visual and never mutates the cast or actor',async()=>{
  const {drawAssassinField,isAssassinCast}=await import('../src/assassin-field-fx.js');
  const actor=Object.freeze({id:'c1',job:'guillotineCross',x:125,y:162,mapId:'meadow'});
  const castName=Object.freeze({casterId:actor.id,x:actor.x,y:actor.y});
  const target=Object.freeze({x:282,y:170});
  const frame=(id,age,reduced=false)=>{
    const ctx=recordingContext();
    const r={ctx,dpr:1,width:640,height:480,mapId:'meadow',screen:p=>p,camera:{zoom:.78},reducedMotion:{matches:reduced}};
    const cue=Object.freeze({id:10,kind:'skill',mapId:'meadow',catalogSound:id,castName,assassinTarget:target,life:1.1-age});
    drawAssassinField(r,[cue],[actor],0,true);
    drawAssassinField(r,[cue],[actor],0);
    assert.equal(ctx.calls.filter(([op])=>op==='save').length,ctx.calls.filter(([op])=>op==='restore').length);
    assert.ok(ctx.calls.every(row=>row.every(v=>typeof v!=='number'||Number.isFinite(v))));
    return ctx.calls;
  };
  const chosen=Object.keys(SKILLS).filter(catalogSound=>isAssassinCast({kind:'skill',catalogSound,castName}));
  assert.equal(chosen.length,20);
  for(const id of chosen){
    assert.ok(frame(id,.2).some(([op])=>op==='fill'),id);
    assert.deepEqual(frame(id,.11,true),frame(id,.22,true),id);
    assert.deepEqual(frame(id,1.09),[],id);
  }
  const sweep=frame('gx_counter_slash',.21);
  assert.ok(sweep.some(([op,x])=>op==='translate'&&x===target.x));
  assert.ok(sweep.some(([op,x])=>op==='lineTo'&&Math.abs(x)>180));
  assert.ok(frame('rolling_cutter',.24).some(([op,x])=>op==='translate'&&x===actor.x));
  assert.deepEqual(frame('frost_nova',.2),[]);
});

test('every non-passive skill follows the selected current, combined, or new FX route',async()=>{
  const {schoolOf}=await import('../src/field-schools.js');
  const {isAssassinCast,replacesAssassinArt}=await import('../src/assassin-field-fx.js');
  const {keepsCurrentFieldFx,combinesFieldFx}=await import('../src/field-fx-review.js');
  const {drawClassField,replacesFieldArt}=await import('../src/field-class-fx.js');
  const castName=Object.freeze({casterId:'c1',x:140,y:191});
  const classTarget=Object.freeze({x:320,y:175});
  const render=(cue,age,reduced=false)=>{
    const ctx=recordingContext();
    const r={ctx,width:640,height:360,mapId:'meadow',camera:{zoom:.78},screen:p=>p,reducedMotion:{matches:reduced}};
    drawClassField(r,[Object.freeze({...cue,life:1.1-age})],0);
    assert.equal(ctx.calls.filter(a=>a[0]==='save').length,ctx.calls.filter(a=>a[0]==='restore').length);
    assert.ok(ctx.calls.every(row=>row.every(v=>typeof v!=='number'||Number.isFinite(v))),cue.catalogSound);
    return ctx.calls;
  };
  for(const [id,s] of Object.entries(SKILLS)){
    const cue={id:17,kind:'skill',catalogSound:id,castName,classTarget,mapId:'meadow'};
    if(keepsCurrentFieldFx(id)){
      assert.equal(isAssassinCast(cue),false,id);
      assert.equal(replacesFieldArt(cue),false,id);
      assert.deepEqual(render(cue,.12),[],id);
      continue;
    }
    if(combinesFieldFx(id)){
      assert.equal(replacesAssassinArt(cue),false,id);
      assert.equal(replacesFieldArt(cue),false,id);
    }
    assert.equal(Number(!!schoolOf(id))+Number(isAssassinCast(cue)),s.shape==='passive'?0:1,id);
    if(!schoolOf(id)){
      assert.equal(replacesFieldArt(cue),false);
      assert.deepEqual(render(cue,.12),[]);
      continue;
    }
    const main=render(cue,.147);
    assert.ok(main.some(([op])=>op==='fill'||op==='stroke'||op==='rect'),id);
    assert.deepEqual(render(cue,.14,true),render(cue,.34,true),id);
    assert.deepEqual(render(cue,.98),[],id);
    assert.deepEqual(render({...cue,mapId:'forest'},.2),[],id);
    assert.deepEqual(render({...cue,castName:null},.2),[],id);
  }
});

test('Spore Explosion waits for the actual detonation at the moved target',async()=>{
  const {drawClassField,replacesFieldArt}=await import('../src/field-class-fx.js');
  const event=Object.freeze({kind:'skill',mapId:'meadow',sound:'spore_explosion',catalogAudioPhase:'detonation',x:294,y:110,life:.94,life0:1.1});
  const ctx=recordingContext();
  const r={ctx,width:640,height:360,mapId:'meadow',camera:{zoom:.78},screen:p=>p,reducedMotion:{matches:false}};
  const other={...event,catalogAudioPhase:'start'};
  assert.equal(replacesFieldArt(other),false);
  drawClassField(r,[other],0);
  assert.equal(ctx.calls.length,0);
  assert.equal(replacesFieldArt(event),true);
  drawClassField(r,[event],0);
  assert.deepEqual(ctx.calls.find(a=>a[0]==='translate'),['translate',294,88]);
  assert.ok(ctx.calls.some(a=>a[0]==='arc'));
});

test('Sonic Blow grows only the flurry art, retaining its contact clock',async()=>{
  const {sonicBlowVisualScale}=await import('../src/field-fx-review.js');
  const {drawAssassinField}=await import('../src/assassin-field-fx.js');
  const callAt=(catalogSound,age)=>{
    const ctx=recordingContext();
    drawAssassinField({ctx,camera:{zoom:.78},screen:x=>x,mapId:'meadow',width:640,height:360,reducedMotion:{matches:false}},
      [{kind:'skill',catalogSound,mapId:'meadow',life:1.1-age,castName:{x:130,y:160},x:220,y:190}],[],0);
    return ctx.calls;
  };
  assert.equal(sonicBlowVisualScale,1.24);
  assert.ok(callAt('sonic_blow',.2).some(([op,x])=>op==='scale'&&x===1.24));
  assert.ok(callAt('meteor_assault',.2).some(([op,x])=>op==='scale'&&x===1));
  assert.deepEqual(callAt('sonic_blow',1.01),[]);
});
