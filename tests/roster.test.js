import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { ATLAS_REGIONS, ATLAS_SIZE } from '../src/atlas.js';
import { MAPS, MONSTERS, CARDS, PLACED_MONSTERS, PLACED_CARDS, AFFINITIES, GEAR_ITEMS, GEAR_SETS } from '../src/data.js';
import { createGame, command, tick, stats, achievementState, canHealAllies } from '../src/sim.js';
import { encodeSave, decodeSave } from '../src/persistence.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {cardForMonster} from '../src/field-card-expansion.js';
import { Sprites } from '../src/sprites.js';

const roster = JSON.parse(readFileSync('src/roster.json'));
const index = JSON.parse(readFileSync('public/assets/index.json'));
const obtainableSources=[...PLACED_MONSTERS,...Object.values(FIELD_MVP_ENCOUNTERS).map(e=>e.kind)];
const live = ['zombie', 'skeleton', 'phreeoni', 'scorpion', 'peco', 'poring', 'fabre', 'willow', 'baphomet'];

test('generated roster and documentation are current and retain candidate lists for 21 regional destinations', () => {
  const check = spawnSync(process.platform==='win32'?'python':'python3', ['scripts/build_roster.py', '--check'], { encoding: 'utf8' });
  assert.equal(check.status, 0, check.stdout + check.stderr);
  assert.equal(ATLAS_SIZE, 81);
  assert.equal(Object.keys(MAPS).length, ATLAS_SIZE);
  assert.equal(Object.keys(roster.monsters).length, 47);
  assert.ok(Object.keys(roster.monsters).every(id=>MONSTERS[id]));
  assert.equal(Object.keys(CARDS).length, 148);
  const unplaced = ATLAS_REGIONS.flatMap(region => region.destinations).filter(map => Object.hasOwn(roster.destinations,map.id));
  assert.equal(unplaced.length, 21);
  assert.deepEqual(Object.keys(roster.destinations).sort(), unplaced.map(map => map.id).sort());
  for (const map of unplaced) {
    const candidates = roster.destinations[map.id];
    assert.ok(new Set(candidates).size >= 2, map.id);
    for (const id of candidates) assert.ok(roster.monsters[id].destinations.includes(map.id));
  }
});

test('every staged monster has native art, a native illustrated card, affinity, rewards and a valid basic-gear pool', () => {
  const setPieces = new Set(GEAR_SETS.flatMap(set => set.items.map(String)));
  const provenance = JSON.parse(readFileSync('public/assets/provenance.json'));
  // The five field MVP placements carry their own Korean-client atlases rather
  // than an owner native-fields texture, so they are checked against their own
  // provenance record instead of the owner manifest.
  const mvpProvenance = JSON.parse(readFileSync('public/assets/dungeon-mobs/field-mvp-provenance.json'));
  const catalog = JSON.parse(readFileSync('public/assets/dungeon-mobs/catalog.json'));
  for (const [id, mob] of Object.entries(roster.monsters)) {
    assert.equal(PLACED_CARDS.includes(id),obtainableSources.some(monsterId=>cardForMonster(monsterId)===id),id);
    if (mob.role === 'mvp') {
      assert.ok(mvpProvenance.outputs[mob.sprite], id);
      assert.ok(mvpProvenance.sources[mob.sprite].spriteSha256, id);
      assert.ok(catalog[mob.sprite].actions.length === 24, id);
      assert.ok(existsSync('public/assets/dungeon-mobs/' + mob.sprite + '.webp'), id);
      assert.ok(existsSync('public/assets/dungeon-mobs/portraits/' + mob.sprite + '.webp'), id);
      // An MVP is an encounter, not a farm species: it must never be placed by
      // the atlas or reachable through auto-targeting.
      assert.deepEqual(mob.destinations, [], id);
      assert.ok(!PLACED_MONSTERS.includes(id), id);
    } else {
      assert.ok(index.monsters[mob.sprite], id);
      const texture = 'mobs/' + index.monsters[mob.sprite].texture.split('/').pop();
      assert.ok(existsSync('public/assets/' + texture));
      assert.ok(provenance.files.some(rec => rec.local === texture && rec.bytes > 0));
    }
    for (const key of ['hp', 'atk', 'exp', 'jobExp', 'zeny', 'speed', 'range', 'interval']) assert.ok(mob[key] > 0, `${id}.${key}`);
    assert.ok(mob.material && (mob.role === 'mvp' || mob.destinations.length > 0) && AFFINITIES[id]);
    const card = CARDS[id];
    assert.ok(card && card.roId && card.art && card.description);
    assert.ok(existsSync('public' + card.art));
    assert.ok(mob.cardChance > 0 && mob.cardChance <= 1);
    assert.ok(mob.gearDrop.chance > 0 && mob.gearDrop.chance <= 1);
    assert.ok(mob.gearDrop.pool.length >= 4);
    for (const key of mob.gearDrop.pool) {
      const item = GEAR_ITEMS[key];
      assert.ok(item, `${id}: ${key}`);
      assert.ok(!setPieces.has(String(item.roId)), `${id}: no set pieces`);
      assert.ok((item.equipLevel || 1) <= Math.min(80, Math.max(5, mob.level)));
    }
  }
});

test('adding staging data creates no new spawns and does not make the bestiary unattainable', () => {
  assert.ok(live.every(id=>PLACED_MONSTERS.includes(id)));
  assert.deepEqual(PLACED_CARDS,[...new Set(obtainableSources.map(cardForMonster))].filter(id=>CARDS[id]?.art));
  const s = createGame();
  assert.deepEqual([...new Set(Object.values(s.maps).flatMap(map => map.monsters.map(mob => mob.kind)))].sort(), [...PLACED_MONSTERS].sort());
  s.collection.monsters = Object.fromEntries(Object.keys(roster.monsters).map(id => [id, 100]));
  assert.equal(achievementState(s).find(a => a.id === 'collector-all').complete, false);
  s.collection.monsters = Object.fromEntries(PLACED_MONSTERS.map(id => [id, 1]));
  assert.equal(achievementState(s).find(a => a.id === 'collector-all').complete, true);
  delete s.collection.monsters.peco;
  s.collection.monsters.hornet = 100;
  assert.equal(achievementState(s).find(a => a.id === 'collector-all').complete, false);
});

test('startup loads nine placed textures only, and explicit monster loads honor PNG paths and deduplicate', async () => {
  const previousImage = globalThis.Image, previousFetch = globalThis.fetch;
  const loaded = [];
  globalThis.Image = class {
    set src(src) { loaded.push(src); queueMicrotask(() => this.onload()); }
  };
  globalThis.fetch = async path => new Response(readFileSync('public' + path));
  try {
    const sprites = new Sprites();
    await sprites.init();
    const monsterLoads = loaded.filter(path => path.startsWith('/assets/mobs/'));
    assert.equal(monsterLoads.length, 9);
    assert.deepEqual(monsterLoads.map(path => path.split('/').pop().split('.')[0]).sort(), live.map(id => MONSTERS[id].sprite).sort());
    assert.ok(!loaded.includes('/assets/mobs/1115.png'));
    await Promise.all([sprites.loadMonster('1115'), sprites.loadMonster('1115')]);
    assert.equal(loaded.filter(path => path === '/assets/mobs/1115.png').length, 1);
    assert.ok(sprites.assets.has('mob-1115'));
  } finally {
    globalThis.Image = previousImage; globalThis.fetch = previousFetch;
  }
});

test('a staged monster awards its own material, EXP, Zeny, card and additional gear pool when explicitly exercised', () => {
  const s = createGame(12345);
  assert.equal(command(s, { type: 'deploy', ids: ['c1'], mapId: 'meadow' }), null);
  const c = s.characters[0], def = MONSTERS.hornet;
  c.tactics = { autoSkill: false, potionAt: 0, retreatAt: 0, healAt: 0.65, targetPref: 'nearest' };
  c.x = 0; c.y = 0; c.home = { x: 0, y: 0 }; c.order = 'hold';
  const mob = s.maps.meadow.monsters[0];
  s.maps.meadow.monsters = [mob];
  const beforeUids = new Set(s.inventory.gearItems.map(item => item.uid));
  const zeny = s.inventory.zeny;
  let replacementZeny = 0;
  for (let i = 0; i < 300; i++) {
    const journalHead = s.journal[0];
    Object.assign(mob, { kind: 'hornet', hp: 1, rewarded: false, respawn: 0, x: 0, y: 0, targetId: null });
    // Attacks can legitimately miss; keep taking real combat ticks until this kill lands.
    for (let attempt = 0; attempt < 50 && !mob.rewarded; attempt++) {
      c.attackTimer = 0; c.hp = stats(c).hp;
      tick(s, 0.1);
    }
    assert.equal(mob.rewarded, true, `kill ${i} resolved`);
    // Account for the previously shipped equipment-to-Zeny conversion, one
    // kill at a time so the rolling journal cannot discard a payout.
    for (const event of s.journal) {
      if (event === journalHead) break;
      const match = /^Hornet · Lv. [0-9][0-9]* dropped (\d+) extra Zeny instead of equipment\.$/.exec(event.message);
      replacementZeny += match ? Number(match[1]) : 0;
    }
  }
  assert.equal(c.kills, 300);
  assert.ok(replacementZeny > 0);
  assert.equal(s.inventory.zeny, zeny + 300 * def.zeny + replacementZeny);
  assert.equal(s.inventory.materials[def.material], 300);
  assert.ok(c.level > 1 && c.jobLevel > 1);
  assert.ok(s.inventory.cards.hornet > 0);
  const newGear = s.inventory.gearItems.filter(item => !beforeUids.has(item.uid));
  assert.ok(newGear.some(item => def.gearDrop.pool.includes(item.itemId)), 'own roster pool actually drops');
  const restored = decodeSave(encodeSave(s)).state;
  assert.equal(restored.inventory.cards.hornet, s.inventory.cards.hornet);
  assert.equal(restored.inventory.materials[def.material], 300);
});

test('First Aid stays self-only and non-healers have no ally healing capability', () => {
  for (const job of ['novice', 'swordsman', 'assassin', 'acolyte']) {
    const s = createGame();
    assert.equal(command(s, { type: 'party', ids: ['c1', 'c2'], name: 'Heal check' }), null);
    assert.equal(command(s, { type: 'deploy', ids: ['c1', 'c2'], mapId: 'meadow' }), null);
    const [caster, ally] = s.characters;
    caster.job = job; caster.level = 20; caster.jobLevel = 20;
    const skill = job === 'acolyte' ? 'heal' : 'first_aid';
    caster.skills = { [skill]: 1 }; caster.activeSkills = [skill]; caster.activeSkill = skill;
    caster.sp = stats(caster).sp; caster.hp = stats(caster).hp - 30;
    Object.assign(caster, { x: 0, y: 0, cooldown: 0, skillCooldowns: {} });
    Object.assign(ally, { x: 0, y: 0, hp: 5 });
    const allyHp = ally.hp, selfHp = caster.hp;
    assert.equal(canHealAllies(caster), job === 'acolyte');
    const result = command(s, { type: 'skill', ids: ['c1'] });
    if (job === 'acolyte') {
      assert.equal(result, null);
      assert.ok(ally.hp > allyHp, 'a real ally-healer can heal its party member');
    } else {
      assert.equal(ally.hp, allyHp, `${job}: never heals a party member`);
      if (job === 'novice') {
        assert.equal(result, null);
        assert.ok(caster.hp > selfHp, 'First Aid heals its caster');
      } else {
        assert.ok(result, `${job}: cannot cast First Aid or heal without an ally-heal skill`);
        assert.equal(caster.hp, selfHp);
      }
    }
  }
});
