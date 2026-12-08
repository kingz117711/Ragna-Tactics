import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateUsername, validatePassword, validateEmail, profileIdFor, hashPassword, verifyPassword,
  cloudRegister, cloudGetSave, cloudPutSave, cloudMe, cloudDeleteSave,
  getSession, setSession, getBrowserSession, setBrowserSession, clearBrowserSession, SESSION_KEY,
  clearSession, testSession, getApiBase, shouldSkipLogin,
} from '../src/auth.js';
import {
  SAVE_KEY, BACKUP_KEY, AUTOSAVE_INTERVAL_MS, MAX_GUILD_SLOTS,
  saveKeysFor, migrateLegacySave, saveGame, loadGame, encodeSave,
} from '../src/persistence.js';
import { createGame } from '../src/sim.js';
import { accountApiForHost } from '../src/account-config.js';
import { guildSlotSummary } from '../src/login.js';

const memory = () => {
  const map = new Map();
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
};

test('username and password validation matches the Worker rules', () => {
  assert.equal(validateUsername('Aren_1'), null);
  assert.equal(validateUsername('ab'), 'Username must be 6–20 characters: letters, numbers, _ or -.');
  assert.equal(validateUsername('has space'), 'Username must be 6–20 characters: letters, numbers, _ or -.');
  assert.equal(validateUsername('guest'), '"guest" is reserved for the internal test profile.');
  assert.equal(validateUsername(''), 'Enter a username.');
  assert.equal(validateUsername('Aren'), 'Username must be 6–20 characters: letters, numbers, _ or -.');
  assert.equal(validateUsername('Aren', { legacy: true }), null);
  assert.equal(validateUsername('a'.repeat(21)), 'Username must be 6–20 characters: letters, numbers, _ or -.');
  assert.equal(validatePassword('12345678'), null);
  assert.equal(validatePassword('1234567'), 'Password must be at least 8 characters.');
  assert.equal(validatePassword('1234', { legacy: true }), null);
  assert.equal(validatePassword('1'.repeat(65)), 'Password must be at most 64 characters.');
  assert.equal(validateEmail(' Guild+test@Example.com '), null);
  assert.equal(validateEmail(''), 'Enter an email address.');
  for (const invalid of ['guild', 'guild@example', 'g..u@example.com', 'guild@-example.com', 'guild@example..com']) {
    assert.equal(validateEmail(invalid), 'Enter a valid email address.');
  }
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
  assert.deepEqual(getSession(storage), { mode: 'cloud', username: 'Aren', profileId: 'aren', token: 'tok', isGm: true, slot: 2 });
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
  assert.deepEqual(testSession(), { mode: 'test', username: 'Test', profileId: 'guest', token: null, isGm: false, slot: 1 });
});

test('API base uses deployment configuration, not old browser overrides', () => {
  const storage = memory();
  const old = globalThis.__RAGNA_API__;
  storage.setItem('ragna-tactics:api-base', 'https://untrusted.example/');
  const session = { apiBase: 'https://stale.example' };
  try {
    delete globalThis.__RAGNA_API__;
    assert.equal(getApiBase(storage, session), '/api');
    globalThis.__RAGNA_API__ = 'https://configured.example/';
    assert.equal(getApiBase(storage, session), 'https://configured.example');
  } finally {
    if (old === undefined) delete globalThis.__RAGNA_API__;
    else globalThis.__RAGNA_API__ = old;
  }
});

test('registration client includes the required email; HTTP errors retain status', async () => {
  let request;
  const fetch = async (url, options) => {
    request = [url, JSON.parse(options.body)];
    return Response.json({ username: 'Aren_1' }, { status: 201 });
  };
  await assert.rejects(cloudRegister('/api', 'Aren_1', '12345678', '', fetch), /email address/);
  assert.equal(request, undefined, 'invalid registrations never reach the server');
  assert.deepEqual(await cloudRegister('/api', ' Aren_1 ', '12345678', ' guild@example.org ', fetch),
    { username: 'Aren_1' });
  assert.deepEqual(request, ['/api/auth/register', { username: 'Aren_1', password: '12345678', email: 'guild@example.org' }]);
  for (const status of [401, 404]) {
    await assert.rejects(cloudGetSave('/api', 'token', 1,
      async () => Response.json({ error: 'test failure' }, { status })),
    { status, message: 'test failure' });
  }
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

test('only the production Pages origin uses the live Worker', () => {
  const worker = 'https://ragna-tactics-api.kingz117711.workers.dev';
  assert.equal(accountApiForHost('ragna-t.pages.dev'), worker);
  assert.equal(accountApiForHost('abcd1234.ragna-t.pages.dev'), '/api');
  assert.equal(accountApiForHost('codex-combat-number-scale.ragna-t.pages.dev'), '/api');
  assert.equal(accountApiForHost('127.0.0.1'), '/api');
  assert.equal(accountApiForHost(''), '/api');
  assert.equal(accountApiForHost('irrelevant.example'), '/api');
});

test('legacy guild summaries read valid saves without writing a slot', () => {
  const storage = memory();
  assert.equal(guildSlotSummary(storage, 'aren', 1), null);
  saveGame(storage, createGame(), 10000, saveKeysFor('aren', 1));
  const summary = guildSlotSummary(storage, 'aren', 1);
  assert.equal(summary.savedAt, 10000);
  assert.equal(summary.characters.length, 2);
  assert.equal(summary.characters[0].name, 'Aren');
  assert.equal(typeof summary.zeny, 'number');
  storage.setItem(saveKeysFor('aren', 1).saveKey, 'broken');
  assert.equal(guildSlotSummary(storage, 'aren', 1), null);
  assert.ok(encodeSave(createGame()).length > 0);
});


test('cloud browser sessions never carry forward the legacy local token or touch save keys', () => {
  const tab=memory(), otherTab=memory(), persistent=memory(), stores={tab,persistent};
  const old={mode:'cloud',username:'Traveler',profileId:'traveler',token:'old-token',slot:1};
  const realmKeys=saveKeysFor('traveler',1,'https://accounts.example.test');
  const saved=[[SAVE_KEY,'guest'],[BACKUP_KEY,'guestbackup'],[realmKeys.saveKey,'existing progress'],[realmKeys.backupKey,'existing backup']];
  for(const [key,value] of saved) persistent.setItem(key,value);
  setSession(persistent,old);
  assert.equal(getBrowserSession(stores),null);
  assert.equal(persistent.getItem(SESSION_KEY),null);
  const next={...old,token:'new-token',accountRealm:'https://accounts.example.test',apiBase:'https://stale.example'};
  setBrowserSession(next,stores);
  assert.equal(getBrowserSession(stores)?.token,'new-token');
  assert.equal(getBrowserSession(stores)?.accountRealm,next.accountRealm);
  assert.equal(JSON.parse(tab.getItem(SESSION_KEY)).apiBase,undefined);
  assert.equal(getBrowserSession({tab:otherTab,persistent}),null);
  assert.equal(persistent.getItem(SESSION_KEY),null);
  clearBrowserSession(stores);
  assert.equal(getBrowserSession(stores),null);
  for(const [key,value] of saved) assert.equal(persistent.getItem(key),value);
});

test('a storage-restricted tab never writes cloud authentication to persistent storage',()=>{
  const persistent=memory();
  const tab={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');},removeItem(){throw Error('blocked');}};
  const session={mode:'cloud',username:'Traveler',token:'in-memory-only',slot:1};
  assert.equal(getBrowserSession({tab,persistent}),null);
  assert.deepEqual(setBrowserSession(session,{tab,persistent}),session);
  assert.equal(persistent.getItem(SESSION_KEY),null);
  assert.doesNotThrow(()=>clearBrowserSession({tab,persistent}));
});

test('cloud saves negotiate gzip and only fall back after an explicit pre-write rejection', async () => {
  const envelope = JSON.parse(encodeSave(createGame(19), 12345));
  const seen = [];
  let result = 200;
  const fetchSave = async (_url, { body }) => {
    seen.push(JSON.parse(body));
    const status = result;
    result = 200;
    return Response.json(status === 200 ? { ok: true } : { error: 'test failure' }, { status });
  };
  const opts = { codec: 'gzip-v1' };
  await cloudPutSave('/api', 'token', 1, envelope, fetchSave);
  assert.deepEqual(seen.pop(), { envelope });

  await cloudPutSave('/api', 'token', 1, envelope, fetchSave, opts);
  const packed = seen.pop();
  assert.equal(packed.codec, opts.codec);
  assert.ok(packed.data.length < JSON.stringify(envelope).length / 4);
  const content = new Blob([Buffer.from(packed.data, 'base64')]).stream();
  assert.deepEqual(await new Response(content.pipeThrough(new DecompressionStream('gzip'))).json(), envelope);

  result = 415;
  await cloudPutSave('/api', 'token', 1, envelope, fetchSave, opts);
  assert.equal(seen.length, 2);
  assert.equal(seen[0].codec, opts.codec);
  assert.deepEqual(seen[1], { envelope });
  seen.length = 0;

  result = 503;
  await assert.rejects(cloudPutSave('/api', 'token', 1, envelope, fetchSave, opts), { status: 503 });
  assert.equal(seen.length, 1);
});

test('save requests retain the travel-pack capability when requesting the rank-aware route',async()=>{
 const requests=[];
 const fetchSave=async(url,init)=>{
   requests.push({url:new URL(url,'https://example.invalid'),method:init.method,body:init.body?JSON.parse(init.body):null});
   return new Response('{}',{headers:{'Content-Type':'application/json'}});
 };
 const opts={cardSaveProtocol:2,travelPackProtocol:1,potionCarryProtocol:1,skillRankSaveProtocol:1,expectedCheckpoint:4};
 await cloudMe('/api','token',fetchSave,opts);
 await cloudGetSave('/api','token',1,fetchSave,{...opts,checkpoint:true});
 await cloudPutSave('/api','token',1,{version:1,state:{}},fetchSave,opts);
 await cloudDeleteSave('/api','token',1,fetchSave,opts);
 for(const request of requests.slice(0,2)){
   for(const key of ['travelPackProtocol','potionCarryProtocol','skillRankSaveProtocol'])
     assert.equal(request.url.searchParams.get(key),'1');
 }
 for(const request of requests.slice(1))assert.match(request.url.pathname,/\/save-protocol\/v3\/slots\/1$/);
 for(const request of requests.slice(2)){
   for(const key of ['travelPackProtocol','potionCarryProtocol','skillRankSaveProtocol'])assert.equal(request.body[key],1);
   assert.equal(request.body.expectedCheckpoint,4);
 }
});
