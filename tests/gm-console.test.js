import test from 'node:test';
import assert from 'node:assert/strict';
import { GM_COMMANDS, parseGmCommand, gmActionFor, gmHelpText } from '../src/gm-console.js';
import { createGame, command } from '../src/sim.js';

test('the console parser accepts every documented command shape', () => {
  assert.deepEqual(parseGmCommand('help'), { name: 'help', args: [] });
  assert.deepEqual(parseGmCommand('help zeny'), { name: 'help', args: ['zeny'] });
  assert.deepEqual(parseGmCommand('zeny'), { name: 'zeny', args: [1_000_000] });
  assert.deepEqual(parseGmCommand('zeny 500'), { name: 'zeny', args: [500] });
  assert.deepEqual(parseGmCommand('level 150 50'), { name: 'level', args: [150, 50] });
  assert.deepEqual(parseGmCommand('level 10'), { name: 'level', args: [10, undefined] });
  assert.deepEqual(parseGmCommand('job Sniper'), { name: 'job', args: ['sniper'] });
  assert.deepEqual(parseGmCommand('fx all'), { name: 'fx', args: ['all'] });
  assert.deepEqual(parseGmCommand('fx Meteor'), { name: 'fx', args: ['meteor'] });
  assert.deepEqual(parseGmCommand('max-level'), { name: 'maxlevel', args: [] }, 'alias resolves to the canonical name');
  assert.deepEqual(parseGmCommand('  ZENY   42  '), { name: 'zeny', args: [42] }, 'case and spacing are forgiving');
});

test('the parser rejects bad input with a helpful error', () => {
  assert.match(parseGmCommand('').error, /help/);
  assert.match(parseGmCommand('nonsense').error, /Unknown command/);
  assert.match(parseGmCommand('zeny -5').error, /amount/);
  assert.match(parseGmCommand('zeny abc').error, /amount/);
  assert.match(parseGmCommand('level 0').error, /level/);
  assert.match(parseGmCommand('level 151').error, /level/);
  assert.match(parseGmCommand('level 10 99').error, /Job level/);
  assert.match(parseGmCommand('job').error, /job/);
  assert.match(parseGmCommand('fx').error, /fx/);
});

test('every sim-backed command maps to a real GM action', () => {
  const cases = {
    'zeny 100': { action: 'give-zeny', extra: { amount: 100 } },
    'level 150 50': { action: 'set-levels', extra: { level: 150, jobLevel: 50 } },
    maxlevel: { action: 'max-level', extra: {} },
    maxparty: { action: 'max-party', extra: {} },
    'job sniper': { action: 'change-job', extra: { job: 'sniper' } },
    skills: { action: 'learn-all', extra: {} },
    'reset-skills': { action: 'reset-skills', extra: {} },
    'learn-everything': { action: 'learn-everything', extra: {} },
    gear: { action: 'gear', extra: {} },
    cards: { action: 'cards', extra: {} },
    materials: { action: 'materials', extra: {} },
    potions: { action: 'potions', extra: {} },
    unlock: { action: 'unlock', extra: {} },
    roster: { action: 'roster', extra: {} },
    heal: { action: 'heal', extra: {} },
    'heal-party': { action: 'heal-party', extra: {} },
    retreat: { action: 'retreat-party', extra: {} },
    respawn: { action: 'respawn', extra: {} },
    'kill-field': { action: 'kill-field', extra: {} },
    boss: { action: 'boss', extra: {} },
    'fx all': { action: 'fx-all', extra: {} },
    'fx clear': { action: 'fx-clear', extra: {} },
    'fx meteor': { action: 'fx-one', extra: { fx: 'meteor' } },
  };
  for (const [line, expected] of Object.entries(cases)) {
    assert.deepEqual(gmActionFor(parseGmCommand(line)), expected, line);
  }
  // Console-local commands have no sim action.
  for (const line of ['help', 'clear', 'whoami', 'save', 'panel', 'logout', 'hide']) {
    assert.equal(gmActionFor(parseGmCommand(line)), null, line);
  }
});

test('mapped console commands run through the sim command boundary', () => {
  const s = createGame();
  const before = s.inventory.zeny;
  const mapped = gmActionFor(parseGmCommand('zeny 500'));
  assert.equal(command(s, { type: 'gm', action: mapped.action, ...mapped.extra, ids: ['c1'], mapId: 'meadow' }), null);
  assert.equal(s.inventory.zeny, before + 500);
  const leveled = gmActionFor(parseGmCommand('level 150 10'));
  assert.equal(command(s, { type: 'gm', action: leveled.action, ...leveled.extra, ids: ['c1'], mapId: 'meadow' }), null);
  assert.equal(s.characters[0].level, 150);
});

test('help lists every command and answers single-command queries', () => {
  const help = gmHelpText();
  for (const cmd of GM_COMMANDS) assert.ok(help.includes(cmd.usage), cmd.name);
  assert.match(gmHelpText('zeny'), /zeny \[amount\]/);
  assert.match(gmHelpText('nope'), /Unknown command/);
});
