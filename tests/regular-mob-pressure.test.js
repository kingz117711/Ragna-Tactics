import test from 'node:test';
import assert from 'node:assert/strict';
import { MONSTERS, REGULAR_COMBAT_REVISION, COMBAT_NUMBER_REVISION, PLAYER_DAMAGE_SCALE, ELITE_ATK_MULT, baselineMonsterMaxHp, baselineMonsterAtk, monsterAtkScale, priorMonsterMaxHp, monsterMaxHp, monsterAtk, monsterHitDamage } from '../src/data.js';
import { createGame } from '../src/sim.js';
import { decodeSave, encodeSave } from '../src/persistence.js';

// Write historical HP directly into the checkpoint format. The current
// encoder normalizes live HP first and must not be given old-unit HP.
function historicalHpEnvelope(state, maxHp, overrides, now) {
  const envelope=JSON.parse(encodeSave(state,now));
  for(const [id,field] of Object.entries(envelope.state.maps)){
    const live=new Map(state.maps[id].monsters.map(m=>[m.id,m]));
    field.monsters=field.monsters.map(row=>{
      const m=live.get(Array.isArray(row)?'m'+row[0]:row.id);
      const hp=overrides.get(m.id)??maxHp(m);
      if(!Array.isArray(row))return {...row,hp};
      const [id,slot,previous={}]=row;
      const delta={...previous};
      if(hp===maxHp(m))delete delta.hp;else delta.hp=hp;
      return Object.keys(delta).length?[id,slot,delta]:[id,slot];
    });
  }
  return envelope;
}

test('regional pressure is preserved under the new combat units', () => {
  const poring = {kind:'poring', mapId:'meadow'};
  assert.equal(baselineMonsterAtk(poring), MONSTERS.poring.atk);
  assert.ok(monsterAtk(poring) > baselineMonsterAtk(poring));
  assert.equal(monsterHitDamage(poring, monsterAtk(poring), 80), 1);
  const orc = {kind:'orcWarrior', mapId:'orc-village'};
  const atk = monsterAtk(orc);
  assert.ok(monsterMaxHp(orc) > priorMonsterMaxHp(orc) * 1.2);
  assert.ok(atk > MONSTERS.orcWarrior.atk);
  assert.ok(monsterHitDamage(orc, atk, 135) > 1);
  assert.equal(monsterHitDamage(orc, atk, 0), atk);
  assert.ok(monsterHitDamage(orc, atk, 135, .72, .8) < monsterHitDamage(orc, atk, 135));
  for (const variant of [{mapId:'byalan-dungeon',isElite:true}, {mapId:'byalan-dungeon',isMiniBoss:true}, {isFieldMvp:true}, {mapId:'lair'}, {mapId:undefined}]) {
    const m = {...orc, ...variant}, raw = MONSTERS[m.kind].atk;
    // Regional variants have independent peer-based floors and encounter units.
    assert.ok(baselineMonsterMaxHp(m) >= priorMonsterMaxHp(m));
    assert.ok(monsterMaxHp(m) >= baselineMonsterMaxHp(m) * PLAYER_DAMAGE_SCALE);
    assert.ok(baselineMonsterAtk(m) >= (m.isElite ? Math.round(raw * ELITE_ATK_MULT) : raw));
    assert.equal(monsterAtk(m), Math.round(baselineMonsterAtk(m) * monsterAtkScale(m)));
    assert.equal(monsterHitDamage(m, monsterAtk(m), 9999), 1);
  }
});

test('live pre-retune saves preserve full, injured and dead HP and compact area rows', () => {
  const state = createGame(41);
  const map = state.maps['clock-belfry'];
  const ordinary = map.monsters.find(m => !m.areaMob && !m.isMiniBoss && !m.isElite && !m.isFieldMvp);
  const [full, hurt, dead] = map.monsters.filter(m => m.areaMob);
  assert.ok(ordinary && full && hurt && dead);
  dead.hp = 0;
  dead.respawn = 3.5;
  const envelope=historicalHpEnvelope(state,priorMonsterMaxHp,new Map([
    [ordinary.id,priorMonsterMaxHp(ordinary)*.43],[hurt.id,priorMonsterMaxHp(hurt)*.4],[dead.id,0]
  ]),123);
  delete envelope.state.regularCombatRevision;
  delete envelope.state.combatNumberRevision;
  // This compact full-health row was emitted before the HP curve changed.
  const slots = envelope.state.maps[map.id].monsters;
  const fullIndex = slots.findIndex(m => Array.isArray(m) && m[1] === full.huntPackSlot);
  assert.notEqual(fullIndex, -1);
  slots[fullIndex] = [Number(full.id.slice(1)), full.huntPackSlot];
  const loaded = decodeSave(JSON.stringify(envelope), 123).state;
  const byId = (save, m) => save.maps[map.id].monsters.find(row => row.id === m.id);
  assert.equal(loaded.regularCombatRevision, REGULAR_COMBAT_REVISION);
  assert.equal(byId(loaded, full).hp, monsterMaxHp(full));
  assert.ok(Math.abs(byId(loaded, ordinary).hp / monsterMaxHp(ordinary) - .43) < 1e-10);
  assert.ok(Math.abs(byId(loaded, hurt).hp / monsterMaxHp(hurt) - .4) < 1e-10);
  assert.equal(byId(loaded, dead).hp, 0);
  assert.equal(byId(loaded, dead).respawn, 3.5);
  assert.equal(byId(decodeSave(encodeSave(loaded, 123), 123).state, hurt).hp, byId(loaded, hurt).hp);
});


test('shipped compact saves migrate current HP proportionally, once, without touching player progression or inventory', () => {
  const s = createGame(234), map = s.maps['clock-belfry'];
  const [full, hurt, dead] = map.monsters.filter(m=>m.areaMob);
  const elite = Object.values(s.maps).flatMap(f=>f.monsters).find(m=>m.isElite);
  const boss = s.maps.arena.monsters[0];
  const expectedRevision = COMBAT_NUMBER_REVISION;
  // Emit the exact old-unit HP, including a compact row that omits full HP.
  dead.hp=0; dead.respawn=4;
  const envelope=historicalHpEnvelope(s,baselineMonsterMaxHp,new Map([
    [hurt.id,baselineMonsterMaxHp(hurt)*.31],[elite.id,baselineMonsterMaxHp(elite)*.6],
    [boss.id,baselineMonsterMaxHp(boss)*.45],[dead.id,0]
  ]),10);
  delete envelope.state.combatNumberRevision;
  const row = envelope.state.maps[map.id].monsters.findIndex(m=>Array.isArray(m)&&m[1]===full.huntPackSlot);
  assert.ok(row >= 0);
  envelope.state.maps[map.id].monsters[row] = [Number(full.id.slice(1)),full.huntPackSlot];
  const migrated = decodeSave(JSON.stringify(envelope),10).state;
  assert.equal(migrated.combatNumberRevision,expectedRevision);
  const loaded = m=>migrated.maps[m.mapId].monsters.find(x=>x.id===m.id);
  assert.equal(loaded(full).hp,monsterMaxHp(full));
  for (const [m,fraction] of [[hurt,.31],[elite,.6],[boss,.45]]) assert.ok(Math.abs(loaded(m).hp / monsterMaxHp(m) - fraction) < 1e-10);
  assert.equal(loaded(dead).hp,0); assert.equal(loaded(dead).respawn,4);
  assert.deepEqual(migrated.characters,s.characters);
  assert.deepEqual(migrated.inventory,s.inventory);
  assert.deepEqual(decodeSave(encodeSave(migrated,10),10).state,migrated);
});

test('revision 1 live saves migrate halfway-damaged elites and bosses to the 3× units once',()=>{
 const s=createGame(24);
 const elite=s.maps['abyss-lake'].monsters.find(m=>m.isElite),boss=s.maps['biolabs-3f'].monsters[0];
 for(const map of Object.values(s.maps))for(const m of map.monsters)m.hp=baselineMonsterMaxHp(m)*2;
 for(const m of [elite,boss])m.hp*=.57;
 s.combatNumberRevision=1;
 const back=decodeSave(encodeSave(s)).state;
 assert.equal(back.combatNumberRevision,2);
 for(const m of [elite,boss])assert.ok(Math.abs(back.maps[m.mapId].monsters.find(n=>n.id===m.id).hp/monsterMaxHp(m)-.57)<1e-10);
 assert.deepEqual(back.inventory,s.inventory);
 assert.deepEqual(decodeSave(encodeSave(back)).state,back);
});
