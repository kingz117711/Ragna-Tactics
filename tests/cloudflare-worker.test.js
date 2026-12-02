import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {
  validateUsername, validatePassword, parseSlot, hashPassword, verifyPassword, corsHeaders,
} from '../cloudflare/worker.js';

// Minimal in-memory D1 stub covering the statements the Worker uses.
function memoryDb() {
  const users = new Map(); // username lower -> row
  const sessions = new Map(); // token -> row
  const saves = new Map(); // `${userId}:${slot}` -> row
  let nextId = 1;
  const prepare = sql => ({
    bind: (...args) => ({
      first: async () => {
        if (sql.includes('FROM sessions')) {
          const s = sessions.get(args[0]);
          if (!s) return null;
          const u = users.get(s.usernameLower);
          return { id: u.id, username: u.username, isGm: u.isGm, expiresAt: s.expiresAt };
        }
        if (sql.includes('FROM users')) return users.get(String(args[0]).toLowerCase()) || null;
        if (sql.includes('FROM saves')) return saves.get(`${args[0]}:${args[1]}`) || null;
        return null;
      },
      all: async () => {
        if (sql.includes('FROM saves')) {
          const results = [...saves.values()].filter(r => r.userId === args[0]).map(r => ({ slot: r.slot, savedAt: r.savedAt, updatedAt: r.updatedAt }));
          return { results };
        }
        return { results: [] };
      },
      run: async () => {
        if (sql.includes('INSERT INTO users')) {
          const key = String(args[0]).toLowerCase();
          if (users.has(key)) throw new Error('UNIQUE constraint failed');
          const row = { id: nextId++, username: args[0], hash: args[1], salt: args[2], isGm: 0, createdAt: args[3] };
          users.set(key, row);
          return { meta: { last_row_id: row.id } };
        }
        if (sql.includes('INSERT INTO sessions')) {
          const user = [...users.values()].find(u => u.id === args[1]);
          sessions.set(args[0], { token: args[0], userId: args[1], usernameLower: user.username.toLowerCase(), createdAt: args[2], expiresAt: args[3] });
          return { meta: {} };
        }
        if (sql.includes('DELETE FROM sessions')) { sessions.delete(args[0]); return { meta: {} }; }
        if (sql.includes('INSERT INTO saves')) {
          saves.set(`${args[0]}:${args[1]}`, { userId: args[0], slot: args[1], envelope: args[2], savedAt: args[3], updatedAt: args[4] });
          return { meta: {} };
        }
        if (sql.includes('DELETE FROM saves')) { saves.delete(`${args[0]}:${args[1]}`); return { meta: {} }; }
        return { meta: {} };
      },
    }),
  });
  return { prepare, _users: users, _saves: saves };
}

const call = (db, method, path, { body, token } = {}) => worker.fetch(
  new Request(`https://api.test${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }),
  { DB: db, ALLOWED_ORIGINS: '' },
);

test('Worker validation matches the client rules', () => {
  assert.equal(validateUsername('Aren_1'), null);
  assert.ok(validateUsername('ab'));
  assert.ok(validateUsername('guest'));
  assert.ok(validatePassword('123'));
  assert.equal(parseSlot('1'), 1);
  assert.equal(parseSlot('3'), 3);
  assert.equal(parseSlot('0'), null);
  assert.equal(parseSlot('4'), null);
  assert.equal(parseSlot('x'), null);
});

test('Worker password hashing verifies and rejects', async () => {
  const salt = 'ab'.repeat(16);
  const hash = await hashPassword('secret1', salt);
  assert.equal(await verifyPassword('secret1', salt, hash), true);
  assert.equal(await verifyPassword('wrong', salt, hash), false);
});

test('CORS reflects allowed origins and defaults to *', () => {
  const req = new Request('https://api.test/health', { headers: { Origin: 'https://game.example' } });
  assert.equal(corsHeaders(req, { ALLOWED_ORIGINS: '' })['Access-Control-Allow-Origin'], '*');
  assert.equal(corsHeaders(req, { ALLOWED_ORIGINS: 'https://game.example' })['Access-Control-Allow-Origin'], 'https://game.example');
});

test('register, login, me, and save round-trip through the Worker', async () => {
  const db = memoryDb();
  assert.deepEqual(await (await call(db, 'GET', '/health')).json(), { ok: true });

  const registered = await call(db, 'POST', '/auth/register', { body: { username: 'Aren', password: 'secret1' } });
  assert.equal(registered.status, 201);
  const { token } = await registered.json();
  assert.ok(token);

  const duplicate = await call(db, 'POST', '/auth/register', { body: { username: 'aren', password: 'secret1' } });
  assert.equal(duplicate.status, 409);

  const badLogin = await call(db, 'POST', '/auth/login', { body: { username: 'Aren', password: 'wrong' } });
  assert.equal(badLogin.status, 401);
  const login = await call(db, 'POST', '/auth/login', { body: { username: 'Aren', password: 'secret1' } });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).username, 'Aren');

  assert.equal((await call(db, 'GET', '/auth/me', { token })).status, 200);
  assert.equal((await call(db, 'GET', '/auth/me')).status, 401);

  const envelope = { format: 'ragna-tactics', version: 1, savedAt: 12345, state: { seed: 1 } };
  assert.equal((await call(db, 'PUT', '/saves/1', { token, body: { envelope } })).status, 200);
  assert.equal((await call(db, 'PUT', '/saves/9', { token, body: { envelope } })).status, 400);
  assert.equal((await call(db, 'PUT', '/saves/1', { body: { envelope } })).status, 401, 'saves need auth');
  const fetched = await (await call(db, 'GET', '/saves/1', { token })).json();
  assert.deepEqual(fetched.envelope, envelope);
  const listed = await (await call(db, 'GET', '/saves', { token })).json();
  assert.equal(listed.saves['1'].savedAt, 12345);
  assert.equal((await call(db, 'GET', '/saves/2', { token })).status, 404);

  // Another account cannot read Aren's save.
  const other = await (await call(db, 'POST', '/auth/register', { body: { username: 'Lyra', password: 'secret1' } })).json();
  assert.equal((await call(db, 'GET', '/saves/1', { token: other.token })).status, 404);

  assert.equal((await call(db, 'DELETE', '/saves/1', { token })).status, 200);
  assert.equal((await call(db, 'GET', '/saves/1', { token })).status, 404);
  assert.equal((await call(db, 'POST', '/auth/logout', { token })).status, 200);
  assert.equal((await call(db, 'GET', '/auth/me', { token })).status, 401);
});
