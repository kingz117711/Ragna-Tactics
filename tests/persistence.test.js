import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, command, advance } from '../src/sim.js';
import { SAVE_KEY, BACKUP_KEY, encodeSave, decodeSave, saveGame, loadGame } from '../src/persistence.js';
import { stats } from '../src/sim.js';
import { MAPS, baselineMonsterMaxHp, combatNumberScaleFor, monsterMaxHp, COMBAT_NUMBER_REVISION } from '../src/data.js';
const memory = () => { const map = new Map(); return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) }; };
test('save round-trip preserves farming assignments, parties, ownership, and progression', () => {
  const s = createGame(); command(s, { type: 'party', ids: ['c1', 'c2'] }); command(s, { type: 'deploy', ids: ['c1'], mapId: 'meadow' }); advance(s, 15);
  const loaded = decodeSave(encodeSave(s, 10000), 20000);
  assert.equal(loaded.elapsed, 10); assert.deepEqual(loaded.state, { ...s, effects: [] });
});
test('a checkpoint is replaced after settlement so elapsed time cannot be claimed twice', () => {
  const storage = memory(), s = createGame(); saveGame(storage, s, 10000);
  assert.equal(loadGame(storage, 20000).elapsed, 10); saveGame(storage, s, 20000); assert.equal(loadGame(storage, 20000).elapsed, 0);
});
test('clock rollback yields no negative elapsed time', () => assert.equal(decodeSave(encodeSave(createGame(), 30000), 20000).elapsed, 0));
test('corrupt current checkpoint recovers the previous valid checkpoint', () => {
  const storage = memory(), s = createGame(); saveGame(storage, s, 10000); saveGame(storage, s, 15000); storage.setItem(SAVE_KEY, 'broken');
  const loaded = loadGame(storage, 20000); assert.equal(loaded.elapsed, 10); assert.match(loaded.warning, /previous checkpoint/);
});
test('unrecoverable files are preserved rather than silently replaced', () => {
  const storage = memory(); storage.setItem(SAVE_KEY, 'broken'); storage.setItem(BACKUP_KEY, 'also broken');
  assert.throws(() => loadGame(storage), /Export/); assert.equal(storage.getItem(SAVE_KEY), 'broken');
});
test('malformed or future-version imported saves are rejected', () => {
  for (const mutate of [
    e => { e.version = 900; }, e => { e.state.characters[0].job = '__proto__'; },
    e => { e.state.characters[0].x = null; }, e => { e.state.characters[0].level = 1e10; },
    e => { e.state.characters[0].mapId = 'missing'; }, e => { e.state.characters[0].equipment = 'missing'; },
    e => { e.state.characters[0].order = 'missing'; }, e => { e.state.characters[0].destination = { x: 999, y: 0 }; },
    e => { e.state.characters[0].partyId = 'p900'; }, e => { e.state.maps.meadow.monsters[0].kind = 'missing'; },
    e => { e.state.inventory.materials = { fake: 4 }; }, e => { e.state.seed = -1; },
    e => { delete e.state.inventory.materials; }, e => { e.state.nextId = 1; },
  ]) { const e = JSON.parse(encodeSave(createGame())); mutate(e); assert.throws(() => decodeSave(JSON.stringify(e))); }
});
test('a new browser starts fresh without manufacturing offline time', () => {
  const loaded = loadGame(memory()); assert.equal(loaded.fresh, true); assert.equal(loaded.elapsed, 0);
});
test('legacy schema-v1 saves receive preset defaults and customized tactics round-trip', () => {
  const envelope = JSON.parse(encodeSave(createGame(), 1000));
  for (const c of envelope.state.characters) { delete c.tactics; delete c.autoBattle; }
  const old = decodeSave(JSON.stringify(envelope), 1000).state;
  assert.deepEqual(old.characters[0].tactics, { autoSkill: true, healAt: 0.65, potionAt: 0.45, retreatAt: 0, spPotionAt: 0, targetPref: 'leader' });
  command(old, { type: 'tactic-config', ids: ['c1'], key: 'potionAt', value: 0.7 });
  assert.equal(decodeSave(encodeSave(old, 2000), 2000).state.characters[0].tactics.potionAt, 0.7);
});
test('older v1 saves receive backward-compatible expedition-goal progress', () => {
  const envelope = JSON.parse(encodeSave(createGame(), 1000));
  delete envelope.state.milestones.expeditionStep;
  const loaded = decodeSave(JSON.stringify(envelope), 1000).state;
  assert.equal(loaded.milestones.expeditionStep, 0);
  loaded.milestones.expeditionStep = 4;
  assert.equal(decodeSave(encodeSave(loaded, 1000), 1000).state.milestones.expeditionStep, 4);
});
test('invalid saved tactics are rejected rather than trusted at the simulation boundary', () => {
  for (const edit of [c => c.tactics = { autoSkill: 'yes' }, c => c.tactics = { autoSkill: true, healAt: 2, potionAt: 0.4, retreatAt: 0.2, targetPref: 'nearest' }, c => c.tactics = { autoSkill: true, healAt: 0.5, potionAt: 0.4, retreatAt: 0.2, targetPref: 'cheat' }]) {
    const envelope = JSON.parse(encodeSave(createGame())); edit(envelope.state.characters[0]);
    assert.throws(() => decodeSave(JSON.stringify(envelope)));
  }
});

test('pre-Dunes guilds gain a populated field with unique ids and empty card storage', () => {
  const s = createGame();
  delete s.maps.morroc; delete s.inventory.cards; delete s.inventory.socketed;
  const restored = decodeSave(encodeSave(s)).state;
  assert.equal(restored.maps.morroc.monsters.filter(m=>!m.areaMob).length,MAPS.morroc.count);
  assert.deepEqual(restored.inventory.cards,{});
  assert.deepEqual(decodeSave(encodeSave(restored)).state,restored);
});

test('older guild acquires Payon without changing owned equipment or assignments', () => {
  const s=createGame(); delete s.maps.payon; delete s.inventory.equipment.reliquary;
  s.characters[0].mapId='forest'; s.inventory.equipment.dune=2;
  const loaded=decodeSave(encodeSave(s)).state;
  assert.equal(loaded.characters[0].mapId,'forest'); assert.equal(loaded.inventory.equipment.dune,2);
  assert.equal(loaded.inventory.equipment.reliquary,0); assert.ok(loaded.maps.payon.monsters.some(m=>m.kind==='skeleton'));
  assert.deepEqual(decodeSave(encodeSave(loaded)).state,loaded);
});

test('pre-skill saves receive the class line\'s signature skill and a usable active cast', () => {
  const s = createGame();
  s.characters[0].job = 'knight';
  s.characters[1].job = 'wizard';
  // Simulate a v1 character saved before learnable skills existed.
  for (const c of s.characters) { delete c.skills; delete c.activeSkill; }
  const loaded = decodeSave(encodeSave(s)).state;
  // A Knight trains the Swordsman tree too, so its signature is the first skill
  // the line opens (Pierce), with Swordsman ranks still available.
  assert.equal(loaded.characters[0].activeSkill, 'pierce');
  assert.deepEqual(loaded.characters[0].skills, { pierce: 1 });
  assert.ok(loaded.characters[0].activeSkills.includes('pierce'));
  assert.equal(loaded.characters[1].activeSkill, 'jupitel_thunder');
  assert.equal(stats(loaded.characters[1]).hp > 0, true);
});

test('learned skill ranks, cast slots and the cast order are validated on load', () => {
  const s = createGame();
  s.characters[0].job = 'swordsman';
  s.characters[0].skills = { bash: 2, magnum_break: 1 };
  s.characters[0].activeSkill = 'bash';
  s.characters[0].activeSkills = ['bash', 'magnum_break'];
  const loaded = decodeSave(encodeSave(s)).state.characters[0];
  assert.deepEqual(loaded.skills, { bash: 2, magnum_break: 1 });
  assert.equal(loaded.activeSkill, 'bash');
  assert.deepEqual(loaded.activeSkills, ['bash', 'magnum_break']);

  // An unknown skill id or an impossible rank is corruption, not a migration.
  s.characters[0].skills = { bash: 2, not_a_skill: 1 };
  assert.throws(() => decodeSave(encodeSave(s)), /unsupported format/);
  // Bash now trains to rank 10, so an impossible rank is the corruption case.
  s.characters[0].skills = { bash: 99 };
  assert.throws(() => decodeSave(encodeSave(s)), /unsupported format/);
  s.characters[0].skills = { bash: 2 };
  s.characters[0].activeSkill = 'not_a_skill';
  assert.throws(() => decodeSave(encodeSave(s)), /unsupported format/);
  // A real-but-foreign cast is treated like a stale job artifact and repaired
  // to the strongest learned skill instead of binning the save.
  s.characters[0].activeSkill = 'storm_gust';
  s.characters[0].activeSkills = ['storm_gust'];
  assert.equal(decodeSave(encodeSave(s)).state.characters[0].activeSkill, 'bash');
  // Schema-v2 saves only stored a single cast: it seeds the first slot.
  delete s.characters[0].activeSkills;
  s.characters[0].activeSkill = 'bash';
  assert.deepEqual(decodeSave(encodeSave(s)).state.characters[0].activeSkills, ['bash']);
});

test('ranks left behind by an earlier job line are dropped, not fatal', () => {
  const s = createGame();
  s.characters[0].job = 'swordsman';
  s.characters[0].skills = { bash: 3, first_aid: 1, storm_gust: 2 };
  s.characters[0].activeSkill = 'bash';
  s.characters[0].activeSkills = ['bash'];
  // A save can carry a stale foreign job skill. A Knight keeps Bash and
  // First Aid from its lineage, but cannot learn Wizard's Storm Gust.
  s.characters[0].job = 'knight';
  const loaded = decodeSave(encodeSave(s)).state.characters[0];
  assert.equal(loaded.job, 'knight');
  assert.deepEqual(loaded.skills, { bash: 3, first_aid: 1 });
  assert.equal(loaded.activeSkill, 'bash');
});

test('a party with no members survives a save and keeps its name until disbanded', () => {
  const s = createGame(); command(s, { type: 'party', ids: ['c1', 'c2'], name: 'Reserve' });
  command(s, { type: 'split', ids: ['c1', 'c2'] });
  const back = decodeSave(encodeSave(s), 0).state;
  assert.equal(back.parties.length, 1); assert.equal(back.parties[0].name, 'Reserve'); assert.equal(back.parties[0].leaderId, null);
});

test('an older single-contract save moves its contract into the list of up to three', () => {
  const envelope = JSON.parse(encodeSave(createGame(), 1000));
  envelope.state.bounty = { id: 'harvest', kills: 5 };
  delete envelope.state.bounties;
  const loaded = decodeSave(JSON.stringify(envelope), 1000).state;
  assert.deepEqual(loaded.bounties, [{ id: 'harvest', kills: 5 }]);
  assert.equal(loaded.bounty, undefined);
});
test('saves written before chat, friends, guild profile and collection records load with defaults', () => {
  // Shape of a save from before these records existed: none of them are present until a command runs.
  const s = createGame();
  for (const key of ['chat', 'friends', 'bounties', 'collection', 'achievements', 'guild']) delete s[key];
  delete s.inventory.eggs; delete s.inventory.pets; delete s.milestones.bountiesClaimed;
  const { state } = decodeSave(encodeSave(s, 10000), 10000);
  assert.deepEqual(state.chat, []);
  assert.deepEqual(state.friends, []);
  assert.deepEqual(state.bounties, []);
  assert.deepEqual(state.collection, { monsters: {}, items: {}, cards: {} });
  assert.deepEqual(state.achievements, { claimed: {} });
  assert.equal(state.guild.name, 'Adventurer Roster');
  assert.deepEqual(state.inventory.pets, []);
  assert.equal(state.milestones.bountiesClaimed, 0);
});

test('auto-battle settings and SP thresholds persist; malformed configs are rejected', () => {
  const s = createGame();
  assert.equal(command(s, {type:'auto-battle', ids:['c1'], enabled:true, target:'fabre', radius:19, wholeMap:true}), null);
  assert.equal(command(s, {type:'tactic-config', ids:['c1'], key:'spPotionAt', value:0.4}), null);
  const roundtrip = decodeSave(encodeSave(s)).state.characters[0];
  assert.deepEqual(roundtrip.autoBattle, {enabled:true, target:'fabre', radius:19, wholeMap:true, standing:false, skillsOnly:false});
  assert.equal(roundtrip.tactics.spPotionAt, 0.4);
  for (const invalid of [{radius:193}, {target:'not-a-monster'}, {enabled:'yes'}, {wholeMap:1}]) {
    const bad = JSON.parse(encodeSave(s)); Object.assign(bad.state.characters[0].autoBattle, invalid);
    assert.throws(() => decodeSave(JSON.stringify(bad)), /invalid/);
  }
});

test('standing and elite settings survive saves and older auto-battle saves migrate', () => {
  const s=createGame();
  assert.equal(command(s,{type:'auto-battle',ids:['c1'],enabled:true,target:'elite:fabre',radius:9,wholeMap:false,standing:true,skillsOnly:false}),null);
  assert.deepEqual(decodeSave(encodeSave(s)).state.characters[0].autoBattle,
    {enabled:true,target:'elite:fabre',radius:9,wholeMap:false,standing:true,skillsOnly:false});
  const old=JSON.parse(encodeSave(s)); delete old.state.characters[0].autoBattle.standing;
  assert.equal(decodeSave(JSON.stringify(old)).state.characters[0].autoBattle.standing,false);
  for (const invalid of [null, 0, 'true']) {
    const bad=JSON.parse(encodeSave(s)); bad.state.characters[0].autoBattle.standing=invalid;
    assert.throws(()=>decodeSave(JSON.stringify(bad)));
  }
});

test('maximum auto range and in-progress return cast survive saving and loading', () => {
  const s=createGame(); command(s,{type:'deploy',ids:['c1'],mapId:'meadow'});
  s.maps.meadow.monsters=[];
  assert.equal(command(s,{type:'auto-battle',ids:['c1'],enabled:true,target:'all',radius:192,wholeMap:false}),null);
  command(s,{type:'retreat',ids:['c1']}); advance(s,1);
  const loaded=decodeSave(encodeSave(s)).state;
  assert.equal(loaded.characters[0].autoBattle.radius,192);
  assert.equal(loaded.characters[0].cast.kind,'retreat');
  advance(loaded,0.9); assert.equal(loaded.characters[0].mapId,'meadow');
  advance(loaded,0.1); assert.equal(loaded.characters[0].mapId,null);
  const bad=JSON.parse(encodeSave(s)); bad.state.characters[0].order='farm';
  assert.throws(()=>decodeSave(JSON.stringify(bad)),/invalid/);
});

test('manual revival deadlines are optional for old saves and reject invalid values', () => {
  const s=createGame();
  assert.equal(decodeSave(encodeSave(s)).state.characters[0].manualReviveReadyAt,undefined);
  s.characters[0].manualReviveReadyAt=-1;
  assert.throws(()=>decodeSave(encodeSave(s)),/invalid/);
});

test('old boss-earned roster slots are grandfathered once; new boss kills grant no new slots', async () => {
  const {rosterLimit}=await import('../src/sim.js');
  const old=createGame(); old.milestones.bossKills=3;
  delete old.milestones.legacyRosterLimit; delete old.milestones.miniBossKills; delete old.milestones.miniBossMaps;
  delete old.inventory.equipment.frontier_emblem; delete old.inventory.equipment.desert_emblem; delete old.inventory.equipment.scholar_emblem;
  const loaded=decodeSave(encodeSave(old)).state;
  assert.equal(loaded.milestones.legacyRosterLimit,4); assert.equal(rosterLimit(loaded),4);
  assert.equal(loaded.inventory.equipment.frontier_emblem,0);
  const fresh=createGame(); fresh.milestones.bossKills=99;
  assert.equal(rosterLimit(fresh),2);
  const twice=decodeSave(encodeSave(fresh)).state; assert.equal(rosterLimit(twice),2);
});

test('invalid miniboss ledgers are rejected rather than granting hunt progress', () => {
  const s=createGame(); s.milestones.miniBossKills=1; s.milestones.miniBossMaps={arena:1};
  assert.throws(()=>decodeSave(encodeSave(s)),/invalid/);
  s.milestones.miniBossMaps={meadow:2}; assert.throws(()=>decodeSave(encodeSave(s)),/invalid/);
});

test('old boss health migrates proportionally once and preserves cleared encounters', async () => {
  const {monsterMaxHp}=await import('../src/data.js');
  const cases=[['arena',2400],['lair',5100],['thanatos-tower',11990],['biolabs-3f',14250]];
  const ids=new Set(cases.map(([id])=>id));
  for(const hasRegularMarker of [false,true])for(const revision of [undefined,1,2]){
    // Supply historical HP in the serialized format. Encoding a modern
    // runtime state with old HP would normalize it before the test even loads.
    const raw=JSON.parse(encodeSave(createGame()));
    delete raw.state.bossBalanceVersion;
    if(!hasRegularMarker)delete raw.state.regularCombatRevision;
    if(revision===undefined)delete raw.state.combatNumberRevision;
    else raw.state.combatNumberRevision=revision;
    for(const [id,map] of Object.entries(raw.state.maps))map.monsters=map.monsters.slice(0,ids.has(id)?1:0);
    for(const [id,hp] of cases)raw.state.maps[id].monsters[0].hp=hp/2;
    const cleared=raw.state.maps['biolabs-3f'];
    cleared.monsters[0].hp=0;cleared.bossDefeated=true;
    const {state}=decodeSave(JSON.stringify(raw));
    assert.equal(state.bossBalanceVersion,1);
    const again=decodeSave(encodeSave(state)).state;
    for(const [id] of cases.slice(0,3)){
      const boss=state.maps[id].monsters[0],msg=`${id}: legacy revision ${revision}, regular marker ${hasRegularMarker}`;
      assert.equal(boss.hp,monsterMaxHp(boss)/2,msg);
      assert.equal(again.maps[id].monsters[0].hp,boss.hp,msg+' survives reloading');
    }
    assert.equal(again.maps['biolabs-3f'].monsters[0].hp,0);
    assert.equal(again.maps['biolabs-3f'].bossDefeated,true);
  }
});

test('new regional insignia stock migrates independently and rejects invalid values', async () => {
  const {FORGE}=await import('../src/data.js');
  const s=createGame(), ids=Object.keys(FORGE).filter(id=>id.endsWith('_emblem'));
  s.inventory.equipment.frontier_emblem=3;
  for(const id of ids.filter(id=>id!=='frontier_emblem')) delete s.inventory.equipment[id];
  const migrated=decodeSave(encodeSave(s)).state;
  assert.equal(migrated.inventory.equipment.frontier_emblem,3);
  for(const id of ids.filter(id=>id!=='frontier_emblem')) assert.equal(migrated.inventory.equipment[id],0);
  migrated.inventory.equipment.coastal_emblem=-1;
  assert.throws(()=>decodeSave(encodeSave(migrated)),/invalid/);
  migrated.inventory.equipment.coastal_emblem=1.5;
  assert.throws(()=>decodeSave(encodeSave(migrated)),/invalid/);
});

test('legacy progression migrates each level fraction exactly once without changing levels or inventory', async () => {
  const {baseNeed,jobNeed,legacyBaseNeed,legacyJobNeed}=await import('../src/data.js');
  const s=createGame(), c=s.characters[0];
  c.job='knight';c.level=70;c.jobLevel=20;c.exp=legacyBaseNeed(70)*.42;c.jobExp=legacyJobNeed(20)*.65;
  s.inventory.materials.Jellopy=44; delete s.progressionVersion;
  let loaded=decodeSave(encodeSave(s)).state;
  assert.equal(loaded.progressionVersion,1); assert.equal(loaded.characters[0].level,70); assert.equal(loaded.characters[0].jobLevel,20);
  assert.ok(Math.abs(loaded.characters[0].exp/baseNeed(70)-.42)<1e-10);
  assert.ok(Math.abs(loaded.characters[0].jobExp/jobNeed(20,'knight')-.65)<1e-10);
  assert.equal(loaded.inventory.materials.Jellopy,44);
  const first=[loaded.characters[0].exp,loaded.characters[0].jobExp];
  loaded=decodeSave(encodeSave(loaded)).state; assert.deepEqual([loaded.characters[0].exp,loaded.characters[0].jobExp],first);
  loaded.progressionVersion=2; assert.throws(()=>decodeSave(encodeSave(loaded)),/invalid/);
});

test('individual field rebalance preserves normal and elite health fractions once', async () => {
  const {FIELD_MONSTER_TUNING,monsterMaxHp,ELITE_HP_MULT}=await import('../src/data.js');
  const s=createGame(); delete s.fieldBalanceVersion;
  const normal=s.maps.meadow.monsters.find(m=>m.kind==='lunatic'&&!m.isElite);
  const elite=s.maps.meadow.monsters.find(m=>m.isElite);
  normal.hp=FIELD_MONSTER_TUNING.lunatic.oldHp*.4;
  const oldElite=FIELD_MONSTER_TUNING[elite.kind]?.oldHp;
  assert.ok(oldElite); elite.hp=Math.round(oldElite*ELITE_HP_MULT)*.25;
  let loaded=decodeSave(encodeSave(s)).state;
  const a=loaded.maps.meadow.monsters.find(m=>m.id===normal.id),b=loaded.maps.meadow.monsters.find(m=>m.id===elite.id);
  assert.equal(loaded.fieldBalanceVersion,2);
  assert.ok(Math.abs(a.hp/monsterMaxHp(a)-.4)<1e-10);
  assert.ok(Math.abs(b.hp/monsterMaxHp(b)-.25)<1e-10);
  const before=[a.hp,b.hp]; loaded=decodeSave(encodeSave(loaded)).state;
  assert.deepEqual([loaded.maps.meadow.monsters.find(m=>m.id===a.id).hp,loaded.maps.meadow.monsters.find(m=>m.id===b.id).hp],before);
});

test('a missing primary keeps the good backup instead of creating a fresh guild', () => {
  const storage = memory(), game = createGame();
  game.inventory.zeny = 321;
  saveGame(storage, game, 10000);
  saveGame(storage, game, 15000);
  storage.removeItem(SAVE_KEY);
  const loaded = loadGame(storage, 20000);
  assert.equal(loaded.state.inventory.zeny, 321);
  assert.equal(loaded.savedAt, 10000);
  assert.match(loaded.warning, /previous checkpoint/);
  assert.equal(storage.getItem(SAVE_KEY), null);
});

test('a missing primary and unreadable backup preserve the checkpoint for export', () => {
  const storage = memory();
  storage.setItem(BACKUP_KEY, 'unreadable');
  assert.throws(() => loadGame(storage), /Export/);
  assert.equal(storage.getItem(BACKUP_KEY), 'unreadable');
  assert.equal(storage.getItem(SAVE_KEY), null);
});


test('revision-one compact mob rows restore their historical HP before migrating combat numbers', () => {
  const state = createGame();
  const full = state.maps['juno-field'].monsters.find(m => m.areaMob && m.kind === 'cendrawasih');
  const injured = state.maps['juno-field'].monsters.find(m => m.areaMob && m.kind === 'cendrawasih' && m.id !== full.id);
  assert.ok(monsterMaxHp(full) > 10_000, 'fixture must exceed the previous absolute validator floor');
  const packed = JSON.parse(encodeSave(state, 10_000));
  const [fullRow, injuredRow] = [full, injured].map(mob=>packed.state.maps['juno-field'].monsters.find(row=>Array.isArray(row)&&row[0]===Number(mob.id.slice(1))));
  assert.equal(fullRow.length, 2, 'untouched mobs omit explicit HP');
  assert.equal(injuredRow.length, 2);
  packed.state.combatNumberRevision = 1;
  const previousScale = combatNumberScaleFor(1);
  for(const map of Object.values(packed.state.maps))for(const enemy of map.monsters)
    if(!Array.isArray(enemy)&&enemy.hp>0)enemy.hp=Math.min(enemy.hp,baselineMonsterMaxHp(enemy)*previousScale);
  injuredRow.push({hp: baselineMonsterMaxHp(injured)*previousScale/2});
  const loaded = decodeSave(JSON.stringify(packed), 10_000);
  const mobs = loaded.state.maps['juno-field'].monsters;
  assert.equal(mobs.find(m=>m.id===full.id).hp, monsterMaxHp(full));
  assert.equal(mobs.find(m=>m.id===injured.id).hp, monsterMaxHp(injured)/2);
  assert.equal(loaded.state.combatNumberRevision, COMBAT_NUMBER_REVISION);
  assert.equal(loaded.state.characters.length, state.characters.length);
});


test('local autosave rejects a broken new checkpoint before touching either good save',()=>{
 const storage=memory(),good=createGame();
 saveGame(storage,good,10_000);saveGame(storage,good,20_000);
 const before=[storage.getItem(SAVE_KEY),storage.getItem(BACKUP_KEY)];
 const corrupt=structuredClone(good);corrupt.characters[0].job='unavailable-job';
 assert.throws(()=>saveGame(storage,corrupt,30_000),/invalid|unsupported/);
 assert.deepEqual([storage.getItem(SAVE_KEY),storage.getItem(BACKUP_KEY)],before);
 assert.equal(loadGame(storage,40_000).savedAt,20_000);
});

test('skills-only and auto-supply settings persist and reject malformed values', () => {
  const s=createGame();
  assert.equal(command(s,{type:'auto-battle',ids:['c1'],enabled:true,target:'all',radius:32,wholeMap:false,skillsOnly:true}),null);
  assert.equal(command(s,{type:'auto-supply',ids:['c1'],item:'fire_converter',enabled:true,travelPackProtocol:1}),null);
  const c=decodeSave(encodeSave(s)).state.characters[0];
  assert.equal(c.autoBattle.skillsOnly,true);
  assert.equal(c.tactics.autoSkill,true);
  assert.equal(c.autoSupply.weapon,'fire_converter');
  assert.equal(c.autoSupplyMode.weapon,'packed');
  const bad=JSON.parse(encodeSave(s)); bad.state.characters[0].autoSupply.weapon='windstep';
  assert.throws(()=>decodeSave(JSON.stringify(bad)),/invalid/);
});
