// Deterministic, reward-free encounter lifecycle. This module is deliberately
// independent of live game state: callers must connect it to real combat, party
// ownership and persistence before exposing it as a playable instance.
import {planFloor, resumeFloor} from './plan.js';
import {towerLayout} from './layout.js';

const WARNING_SECONDS = 1.5;
const COUNTDOWN_SECONDS = 3;
const WEIGHT = [1, 0.85, 0.9, 1.5];

function splitBudget(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let used = 0;
  return weights.map((weight, i) => {
    const value = i === weights.length - 1 ? total - used : Math.floor(total * weight / sum);
    used += value;
    return value;
  });
}

// Keep the encounter-wide HP budget across waves; do not multiply it per mob.
export function towerEncounter(floor, mode = 'regular', week = 0) {
  const plan = planFloor(floor, mode, week);
  if (!Number.isSafeInteger(plan.hp) || plan.hp < 1) throw RangeError('Encounter budget out of range');
  const units = plan.waves.flat();
  let budgets;
  if (plan.rank === 'normal') {
    const kinds = [];
    // Determine each species' role from its chapter, not its order of appearance
    // in this floor's wave. The book always places the same four kinds per ten.
    for (let slot = 1; slot <= 9; slot++) {
      const candidate = planFloor(floor - (floor - 1) % 10 + slot - 1, mode, week);
      for (const unit of candidate.waves.flat()) {
        if (candidate.rank === 'normal' && !kinds.includes(unit.kind)) kinds.push(unit.kind);
      }
    }
    // Floor patterns introduce A, B, C, D in that order.
    budgets = splitBudget(plan.hp, units.map(unit => WEIGHT[kinds.indexOf(unit.kind)]));
  } else {
    const bossHp = Math.floor(plan.hp * (plan.rank === 'mvp' ? 0.9 : 0.75));
    const guards = splitBudget(plan.hp - bossHp, units.slice(1).map(() => 1));
    budgets = [bossHp, ...guards];
  }
  const layout = towerLayout(plan.hall);
  let n = 0;
  const waves = plan.waves.map((wave, waveIndex) => wave.map((unit, index) => {
    const anchor = unit.group === 'boss' ? layout.anchors.boss : layout.anchors[unit.group][unit.socket];
    return {id: `${floor}:${waveIndex}:${index}`, kind: unit.kind, position: {...anchor}, maxHp: budgets[n++]};
  }));
  return {floor, mode, week, hall: plan.hall, rank: plan.rank, hp: plan.hp, level: plan.level, pressure: plan.attack, waves};
}

function validProgress(mode, best) {
  return (mode === 'regular' || mode === 'endless') && Number.isSafeInteger(best) && best >= 0 &&
    (mode !== 'regular' || best <= 100);
}

// A replay starts only at an unlocked five-floor block. Progress belongs to the
// caller and is never inferred from a client-provided floor clear.
export function beginTowerAttempt({mode = 'regular', best = 0, floor = 1, party, week = 0}) {
  if (!validProgress(mode, best)) throw RangeError('Invalid tower progress');
  const latest = mode === 'regular' && best === 100 ? 96 : resumeFloor(best, mode);
  if (!Number.isSafeInteger(floor) || floor < 1 || (floor - 1) % 5 !== 0 || floor > latest)
    throw RangeError('Locked tower checkpoint');
  if (!Array.isArray(party) || party.length < 1 || party.length > 5 ||
      party.some(id => typeof id !== 'string' || !id) || new Set(party).size !== party.length)
    throw RangeError('Choose one to five distinct characters');
  const encounter = towerEncounter(floor, mode, week);
  return {mode, week, best, floor, party: [...party], phase: 'ready', timer: 0, wave: 0,
    remaining: [], encounter};
}

export function readyTowerAttempt(attempt) {
  if (attempt.phase !== 'ready') throw Error('Tower attempt is not ready');
  return {...attempt, phase: 'countdown', timer: COUNTDOWN_SECONDS};
}

// Countdown and wave warnings are distinct. Excess elapsed time carries through
// phase boundaries, so a slow frame cannot skip the first wave.
export function tickTowerAttempt(attempt, seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) throw RangeError('Invalid elapsed time');
  let next = attempt;
  while ((next.phase === 'countdown' || next.phase === 'warning') && seconds >= next.timer) {
    seconds -= next.timer;
    if (next.phase === 'countdown') next = {...next, phase: 'warning', timer: WARNING_SECONDS};
    else next = {...next, phase: 'combat', timer: 0,
      remaining: next.encounter.waves[next.wave].map(unit => unit.id)};
  }
  if ((next.phase === 'countdown' || next.phase === 'warning') && seconds > 0)
    next = {...next, timer: next.timer - seconds};
  return next;
}

// This is an internal combat notification, not a browser or network command.
// Duplicate/stale deaths are harmless and cannot advance a wave twice.
export function towerEnemyDefeated(attempt, id) {
  if (attempt.phase !== 'combat' || !attempt.remaining.includes(id)) return attempt;
  const remaining = attempt.remaining.filter(value => value !== id);
  if (remaining.length) return {...attempt, remaining};
  if (attempt.wave + 1 < attempt.encounter.waves.length)
    return {...attempt, phase: 'warning', timer: WARNING_SECONDS, wave: attempt.wave + 1, remaining};
  return {...attempt, phase: 'cleared', remaining,
    best: attempt.floor === attempt.best + 1 ? attempt.floor : attempt.best};
}

export function nextTowerFloor(attempt) {
  if (attempt.phase !== 'cleared') throw Error('Clear the floor first');
  if (attempt.mode === 'regular' && attempt.floor === 100) return {...attempt, phase: 'complete'};
  const floor = attempt.floor + 1;
  return {...attempt, floor, phase: 'ready', timer: 0, wave: 0, remaining: [],
    encounter: towerEncounter(floor, attempt.mode, attempt.week)};
}

export function endTowerAttempt(attempt, reason) {
  if (!['wipe', 'leave'].includes(reason)) throw RangeError('Invalid exit reason');
  if (['wipe', 'leave', 'complete'].includes(attempt.phase)) return attempt;
  return {...attempt, phase: reason, timer: 0, remaining: []};
}
