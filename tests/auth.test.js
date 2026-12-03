import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateUsername, validatePassword, profileIdFor, hashPassword, verifyPassword,
  getSession, setSession,
  clearSession, testSession, getApiBase, shouldSkipLogin,
} from '../src/auth.js';
import {
  SAVE_KEY, BACKUP_KEY, AUTOSAVE_INTERVAL_MS, MAX_GUILD_SLOTS,
  saveKeysFor, migrateLegacySave, saveGame, loadGame, encodeSave,
} from '../src/persistence.js';
import { createGame } from '../src/sim.js';
import { guildSlotSummary } from '../src/login.js';

const memory = () => {
  const map = new Map();
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
};

test('username and password validation matches the Worker rules', () => {
  assert.equal(validateUsername('Aren_1'), null);
  assert.equal(validateUsername('ab'), 'Username must be 3–20 characters: letters, numbers, _ or -.');
  assert.equal(validateUsername('has space'), 'Username must be 3–20 characters: letters, numbers, _ or -.');
  assert.equal(validateUsername('guest'), '"guest" is reserved for the internal test profile.');
  assert.equal(validateUsername(''), 'Enter a username.');
  assert.equal(validatePassword('1234'), null);
  assert.equal(validatePassword('123'), 'Password must be at least 4 characters.');
  assert.equal(profileIdFor('  Aren '), 'aren');
});

test('password hashing verifies and rejects wrong passwords or salts', async () => {
  const salt = '00'.repeat(16);
  const hash = await hashPassword('secret1', salt);
  assert.notEqual(hash, 'secret1');
  assert.equal(await verifyPassword('secret1', salt, hash), true);
  assert.equal(await verifyPassword('secret1', '11'.repeat(16), hash), false);
  assert.equal(await verifyPassword('wrong', salt, hash), false);
});

test('sessions round-trip and reject malformed records', () => {
  const storage = memory();
  assert.equal(getSession(storage), null);
  setSession(storage, { mode: 'cloud', username: 'Aren', profileId: 'aren', token: 'tok', isGm: true, slot: 2, apiBase: null });
  assert.deepEqual(getSession(storage), { mode: 'cloud', username: 'Aren', profileId: 'aren', token: 'tok', isGm: true, slot: 2, apiBase: null });
  // Modes other than cloud (and the synthetic test session) are rejected.
  storage.setItem('ragna-tactics:session', '{"mode":"local"}');
  assert.equal(getSession(storage), null);
  storage.setItem('ragna-tactics:session', '{"mode":"guest"}');
  assert.equal(getSession(storage), null);
  storage.setItem('ragna-tactics:session', '{"mode":"bogus"}');
  assert.equal(getSession(storage), null);
  clearSession(storage);
  assert.equal(getSession(storage), null);
  // The synthetic test session is only the automated-suite bypass shape.
  assert.deepEqual(testSession(), { mode: 'test', username: 'Test', profileId: 'guest', token: null, isGm: false, slot: 1, apiBase: null });
});

test('API base prefers the session, then the saved override, then /api', () => {
  const storage = memory();
  assert.equal(getApiBase(storage), '/api');
  storage.setItem('ragna-tactics:api-base', 'https://api.example.dev/');
  assert.equal(getApiBase(storage), 'https://api.example.dev');
  assert.equal(getApiBase(storage, { apiBase: 'https://other.dev' }), 'https://other.dev');
});

test('login gating skips automated tests but ?login=1 forces the gate', () => {
  assert.equal(shouldSkipLogin('', { webdriver: true }), true);
  assert.equal(shouldSkipLogin('?skip-login=1', { webdriver: false }), true);
  assert.equal(shouldSkipLogin('?test=1', { webdriver: false }), true);
  assert.equal(shouldSkipLogin('?login=1', { webdriver: true }), false);
  assert.equal(shouldSkipLogin('', { webdriver: false }), false);
});

test('slot keys keep the test profile on the legacy keys and isolate other slots', () => {
  assert.deepEqual(saveKeysFor('guest', 1), { saveKey: SAVE_KEY, backupKey: BACKUP_KEY });
  assert.deepEqual(saveKeysFor('aren', 1), { saveKey: 'ragna-tactics:save:v1:aren:1', backupKey: 'ragna-tactics:backup:v1:aren:1' });
  assert.equal(saveKeysFor('aren', 3).saveKey, 'ragna-tactics:save:v1:aren:3');
  assert.equal(MAX_GUILD_SLOTS, 3);
  assert.equal(AUTOSAVE_INTERVAL_MS, 60_000);
});

test('slot saves are independent and legacy saves migrate once without overwriting', () => {
  const storage = memory();
  const s = createGame();
  saveGame(storage, s, 10000);
  assert.equal(migrateLegacySave(storage, 'aren', 1), true);
  assert.equal(migrateLegacySave(storage, 'aren', 1), false, 'second migration is a no-op');
  assert.equal(loadGame(storage, 20000, saveKeysFor('aren', 1)).elapsed, 10);
  assert.equal(loadGame(storage, 20000, saveKeysFor('aren', 2)).fresh, true, 'slot 2 starts fresh');
  // Legacy copy is preserved, not deleted.
  assert.ok(storage.getItem(SAVE_KEY));
  // A slot save does not touch the legacy key.
  saveGame(storage, s, 30000, saveKeysFor('aren', 2));
  assert.equal(loadGame(storage, 30000, saveKeysFor('aren', 2)).elapsed, 0);
});

test('guild slot summaries peek at saves without booting the game', () => {
  const storage = memory();
  assert.equal(guildSlotSummary(storage, 'aren', 1), null);
  saveGame(storage, createGame(), 10000, saveKeysFor('aren', 1));
  const summary = guildSlotSummary(storage, 'aren', 1);
  assert.equal(summary.savedAt, 10000);
  assert.equal(summary.characters.length, 2);
  assert.equal(summary.characters[0].name, 'Aren');
  assert.equal(typeof summary.zeny, 'number');
  // Corrupt slot reads as empty rather than throwing.
  storage.setItem(saveKeysFor('aren', 1).saveKey, 'broken');
  assert.equal(guildSlotSummary(storage, 'aren', 1), null);
  assert.ok(encodeSave(createGame()).length > 0);
});
