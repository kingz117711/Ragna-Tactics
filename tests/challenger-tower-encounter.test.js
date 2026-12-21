import test from 'node:test';
import assert from 'node:assert/strict';
import {beginTowerAttempt, readyTowerAttempt, tickTowerAttempt, towerEnemyDefeated,
  nextTowerFloor, endTowerAttempt, towerEncounter} from '../src/challenger-tower/encounter.js';
import {walkable, towerLayout} from '../src/challenger-tower/layout.js';

function engage(attempt) { return tickTowerAttempt(readyTowerAttempt(attempt), 4.5); }
function defeatWave(attempt) {
  for (const id of [...attempt.remaining]) attempt = towerEnemyDefeated(attempt, id);
  return attempt;
}
function clear(attempt) {
  attempt = engage(attempt);
  while (attempt.phase !== 'cleared') {
    attempt = defeatWave(attempt);
    if (attempt.phase === 'warning') attempt = tickTowerAttempt(attempt, 1.5);
  }
  return attempt;
}

test('all regular and first two endless laps preserve the encounter budget and sockets', () => {
  for (const mode of ['regular', 'endless']) for (let floor = 1; floor <= (mode === 'regular' ? 100 : 200); floor++) {
    const encounter = towerEncounter(floor, mode), units = encounter.waves.flat();
    assert.equal(units.reduce((sum, unit) => sum + unit.maxHp, 0), encounter.hp);
    assert.equal(new Set(units.map(unit => unit.id)).size, units.length);
    assert.ok(units.every(unit => Number.isSafeInteger(unit.maxHp) && unit.maxHp > 0 && walkable(towerLayout(encounter.hall), unit.position)));
    if (encounter.rank !== 'normal') {
      assert.equal(units[0].maxHp, Math.floor(encounter.hp * (encounter.rank === 'mvp' ? .9 : .75)));
    }
  }
});

test('validates checkpoints, progress and unique active party', () => {
  const options = {best: 27, floor: 26, party: ['a', 'b']};
  assert.equal(beginTowerAttempt(options).floor, 26);
  for (const floor of [2, 31, 0, -4]) assert.throws(() => beginTowerAttempt({...options, floor}));
  for (const party of [[], ['a', 'a'], [''], Array(6).fill('a')]) assert.throws(() => beginTowerAttempt({...options, party}));
  assert.throws(() => beginTowerAttempt({...options, best: 101}));
  assert.equal(beginTowerAttempt({...options, best: 100, floor: 96}).floor, 96);
  assert.equal(beginTowerAttempt({...options, mode: 'endless', best: 100, floor: 101}).floor, 101);
});

test('countdown, warning, duplicate deaths and consecutive progress', () => {
  let run = beginTowerAttempt({party: ['a']});
  assert.throws(() => nextTowerFloor(run));
  run = readyTowerAttempt(run);
  run = tickTowerAttempt(run, 3);
  assert.equal(run.phase, 'warning');
  run = tickTowerAttempt(run, 1.49);
  assert.equal(run.phase, 'warning');
  run = tickTowerAttempt(run, .02);
  assert.equal(run.phase, 'combat');
  const dead = run.remaining[0];
  run = towerEnemyDefeated(run, dead);
  assert.equal(towerEnemyDefeated(run, dead), run);
  run = defeatWave(run);
  assert.equal(run.phase, 'cleared');
  assert.equal(run.best, 1);
  run = nextTowerFloor(run);
  assert.equal(run.floor, 2);
  assert.equal(clear(run).best, 2);
});

test('two-wave floors wait for every enemy and a new warning', () => {
  let run = beginTowerAttempt({party: ['a'], best: 5, floor: 6});
  run = nextTowerFloor(clear(run)); // 7
  run = nextTowerFloor(clear(run)); // 8
  run = engage(run);
  const stale = run.remaining[0];
  run = defeatWave(run);
  assert.equal(run.phase, 'warning');
  assert.equal(run.wave, 1);
  assert.equal(towerEnemyDefeated(run, stale), run);
  assert.equal(tickTowerAttempt(run, 1.49).phase, 'warning');
  run = tickTowerAttempt(run, 1.5);
  assert.equal(run.phase, 'combat');
  run = defeatWave(run);
  assert.equal(run.phase, 'cleared');
  assert.equal(run.best, 8);
});

test('replay does not lower progress, completion and wipe remain separate', () => {
  let run = beginTowerAttempt({party: ['a'], best: 100, floor: 96});
  for (let floor = 96; floor <= 100; floor++) {
    run = clear(run);
    assert.equal(run.best, 100);
    run = nextTowerFloor(run);
  }
  assert.equal(run.phase, 'complete');
  const wipe = endTowerAttempt(beginTowerAttempt({party: ['a'], best: 27, floor: 26}), 'wipe');
  assert.equal(wipe.best, 27);
  assert.throws(() => nextTowerFloor(wipe));
  assert.equal(endTowerAttempt(wipe, 'leave'), wipe);
});

test('an attempt pins the weekly roster through subsequent floors',()=>{
  let run=beginTowerAttempt({party:['a'],week:1234});
  assert.equal(run.encounter.week,1234);
  run=nextTowerFloor(clear(run));
  assert.equal(run.week,1234);
  assert.equal(run.encounter.week,1234);
  assert.deepEqual(run.encounter,towerEncounter(2,'regular',1234));
});
