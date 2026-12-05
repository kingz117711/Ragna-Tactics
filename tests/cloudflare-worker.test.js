import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { encodeCloudEnvelope } from '../src/save-compression.js';
import worker, {
  validateUsername, validatePassword, validateEmail, parseSlot, hashPassword, verifyPassword, corsHeaders,
} from '../cloudflare/worker.js';

// Minimal in-memory D1 stub covering the statements the Worker uses.
function memoryDb() {
  const users = new Map(); // username lower -> row
  const sessions = new Map(); // token -> row
  const saves = new Map(); // `${userId}:${slot}` -> row
  const registrations = new Map();
  let nextId = 1;
  const prepare = sql => ({
    bind: (...args) => ({
      first: async () => {
        if(sql.includes('INSERT INTO saves')&&sql.includes('RETURNING')){
          const [userId,slot,envelope,savedAt,updatedAt]=args,key=`${userId}:${slot}`;
          const old=saves.get(key);
          if (old && (sql.includes('DO NOTHING') || old.envelope.startsWith('rt-card-v1:'))) return null;
          const checkpoint=old?Math.max(old.updatedAt+1,updatedAt):updatedAt;
          saves.set(key,{userId,slot,envelope,savedAt,updatedAt:checkpoint});
          return {checkpoint};
        }
        if(sql.includes('UPDATE saves')&&sql.includes('RETURNING')){
          const capable=sql.includes('CASE WHEN');
          const [envelope,savedAt,now,userId,slot,expected]=capable?args.slice(1):args,key=`${userId}:${slot}`,old=saves.get(key);
          if(!old||old.updatedAt!==expected)return null;
          const protectedSave=old.envelope.startsWith('rt-card-v1:');
          if(protectedSave&&!capable)return null;
          const updatedAt=Math.max(now,old.updatedAt+1);
          saves.set(key,{userId,slot,envelope:protectedSave?args[0]:envelope,savedAt,updatedAt});
          return {checkpoint:updatedAt};
        }
        if (sql.startsWith('DELETE FROM saves')) {
          const [userId,slot,expected]=args, key=`${userId}:${slot}`, old=saves.get(key);
          if(!old || (expected===undefined?old.envelope.startsWith('rt-card-v1:'):old.updatedAt!==expected))return null;
          saves.delete(key);return {slot};
        }
        if (sql.includes('FROM sessions')) {
          const s = sessions.get(args[0]);
          if (!s) return null;
          const u = users.get(s.usernameLower);
          return { id: u.id, username: u.username, isGm: u.isGm, expiresAt: s.expiresAt };
        }
        if (sql.includes('FROM user_registration')) return registrations.get(args[0]) || null;
        if (sql.includes('FROM users')) return users.get(String(args[0]).toLowerCase()) || null;
        if (sql.includes('FROM saves')) { const row=saves.get(`${args[0]}:${args[1]}`);return row?{...row,checkpoint:row.updatedAt}:null; }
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
          if (users.has(key)) throw new Error('UNIQUE constraint failed: users.username');
          const row = { id: nextId++, username: args[0], hash: args[1], salt: args[2], isGm: 0, createdAt: args[3] };
          users.set(key, row);
          return { meta: { last_row_id: row.id } };
        }
        if (sql.includes('INSERT INTO user_registration')) {
          const user = users.get(args[1].toLowerCase());
          registrations.set(user.id, { user_id: user.id, email: args[0] });
          return { meta: {} };
        }
        if (sql.includes('INSERT INTO sessions')) {
          const [token, userKey, createdAt, expiresAt] = sql.includes('SELECT')
            ? [args[0], users.get(args[3].toLowerCase()).id, args[1], args[2]] : args;
          const user = [...users.values()].find(u => u.id === userKey);
          sessions.set(token, { token, userId: user.id, usernameLower: user.username.toLowerCase(), createdAt, expiresAt });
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
  const batch = async statements => { for (const statement of statements) await statement.run(); };
  return { prepare, batch, _users: users, _saves: saves, _sessions: sessions, _registrations: registrations };
}

const call = (db, method, path, { body, token, codec, pilot, rollout, guard } = {}) => worker.fetch(
  new Request(`https://api.test${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }),
  { DB: db, ALLOWED_ORIGINS: '', SAVE_COMPRESSION: codec, SAVE_COMPRESSION_PILOT_USER_ID: pilot, SAVE_COMPRESSION_ROLLOUT: rollout, SAVE_CONFLICT_GUARD:guard },
);

test('Worker validation matches the client rules', () => {
  assert.equal(validateUsername('Aren_1'), null);
  assert.ok(validateUsername('Aren'));
  assert.equal(validateUsername('Aren', { legacy: true }), null);
  assert.ok(validateUsername('guest'));
  assert.ok(validatePassword('1234567'));
  assert.equal(validatePassword('12345678'), null);
  assert.equal(validateEmail('g@example.org'), null);
  assert.ok(validateEmail('g@example'));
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

  const registered = await call(db, 'POST', '/auth/register', { body: { username: 'Aren_1', password: 'secret123', email: 'Test+tag@Example.ORG ' } });
  assert.equal(registered.status, 201);
  const { token, ...profile } = await registered.json();
  assert.ok(token);
  assert.deepEqual(profile, { username: 'Aren_1', isGm: false });
  assert.equal(db._registrations.get(1).email, 'Test+tag@example.org');

  const duplicate = await call(db, 'POST', '/auth/register', { body: { username: 'aren_1', password: 'secret123', email: 'test@example.org' } });
  assert.equal(duplicate.status, 409);

  const badLogin = await call(db, 'POST', '/auth/login', { body: { username: 'Aren_1', password: 'wrong' } });
  assert.equal(badLogin.status, 401);
  const login = await call(db, 'POST', '/auth/login', { body: { username: 'Aren_1', password: 'secret123' } });
  assert.equal(login.status, 200);
  const signedIn = await login.json();
  assert.equal(signedIn.username, 'Aren_1');
  assert.equal('email' in signedIn, false);

  assert.deepEqual(await (await call(db, 'GET', '/auth/me', { token })).json(), { ...profile, singlePlayer: true, cardSaveProtocol:1 });
  assert.equal((await call(db, 'GET', '/auth/me')).status, 401);

  const envelope = { format: 'ragna-tactics', version: 1, savedAt: 12345, state: { seed: 1 } };
  assert.equal((await call(db, 'PUT', '/saves/1', { token, body: { envelope } })).status, 200);
  assert.equal((await call(db, 'PUT', '/saves/9', { token, body: { envelope } })).status, 400);
  assert.equal((await call(db, 'PUT', '/saves/1', { body: { envelope } })).status, 401, 'saves need auth');
  const fetched = await (await call(db, 'GET', '/saves/1', { token })).json();
  assert.deepEqual(fetched.envelope, envelope);
  const listed = await (await call(db, 'GET', '/saves', { token })).json();
  assert.equal(listed.saves['1'].savedAt, 12345);
  assert.equal((await call(db, 'GET', '/saves/2', { token })).status, 400);
  assert.equal((await call(db, 'PUT', '/saves/2', { token, body: { envelope } })).status, 400);
  assert.equal((await call(db, 'DELETE', '/saves/3', { token })).status, 400);
  assert.equal(db._saves.has('1:2'), false);

  // Another account cannot read Aren's save.
  const other = await (await call(db, 'POST', '/auth/register', { body: { username: 'Lyra_1', password: 'secret123', email: 'second@example.org' } })).json();
  assert.equal((await call(db, 'GET', '/saves/1', { token: other.token })).status, 404);

  assert.equal((await call(db, 'DELETE', '/saves/1', { token })).status, 200);
  assert.equal((await call(db, 'GET', '/saves/1', { token })).status, 404);
  assert.equal((await call(db, 'POST', '/auth/logout', { token })).status, 200);
  assert.equal((await call(db, 'GET', '/auth/me', { token })).status, 401);
});

test('registration rejects missing/invalid email and legacy-length credentials', async () => {
  const db = memoryDb();
  for (const [username, password, email] of [
    ['Arena1', 'password', undefined], ['Arena1', 'password', 'invalid@'],
    ['Aren', 'password', 'test@example.org'], ['Arena1', '1234567', 'test@example.org'],
  ]) {
    assert.equal((await call(db, 'POST', '/auth/register', { body: { username, password, email } })).status, 400);
  }
  assert.equal(db._users.size, 0);
});

test('legacy short credentials still sign in and their old slots remain writable', async () => {
  const db = memoryDb();
  const salt = 'cd'.repeat(16);
  const hash = await hashPassword('1234', salt);
  await db.prepare('INSERT INTO users (username, password_hash, salt, created_at) VALUES (?, ?, ?, ?)')
    .bind('Aren', hash, salt, 1).run();
  const login = await call(db, 'POST', '/auth/login', { body: { username: 'aren', password: '1234' } });
  assert.equal(login.status, 200);
  const { token } = await login.json();
  const envelope = { format: 'ragna-tactics', version: 1, savedAt: 3, state: { seed: 3 } };
  assert.equal((await call(db, 'PUT', '/saves/3', { token, body: { envelope } })).status, 200);
  assert.deepEqual((await (await call(db, 'GET', '/saves/3', { token })).json()).envelope, envelope);
  const expired = db._sessions.get(token);
  expired.expiresAt = Date.now() - 1000;
  for (const endpoint of ['/auth/me', '/saves', '/saves/3']) {
    const response = await call(db, 'GET', endpoint, { token });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'Not signed in.' });
  }
});

test('additive SQLite migration is idempotent and leaves existing account, token and save intact', async t => {
  let DatabaseSync;
  try { ({ DatabaseSync } = await import('node:sqlite')); }
  catch { t.skip('node:sqlite is unavailable on this Node version'); return; }
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  const load = name => readFileSync(new URL('../cloudflare/' + name, import.meta.url), 'utf8');
  sqlite.exec(load('schema.sql'));
  const salt = 'ab'.repeat(16);
  const hash = await hashPassword('1234', salt);
  sqlite.prepare('INSERT INTO users (id, username, password_hash, salt, is_gm, created_at) VALUES (1, ?, ?, ?, 1, 0)')
    .run('Aren', hash, salt);
  sqlite.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, 1, 0, ?)')
    .run('old-token', Date.now() + 60000);
  const envelope = { format: 'ragna-tactics', version: 1, savedAt: 3, state: { seed: 3 } };
  sqlite.prepare('INSERT INTO saves (user_id, slot, envelope, saved_at, updated_at) VALUES (1, 3, ?, 3, 3)')
    .run(JSON.stringify(envelope));

  const db = {
    prepare: sql => ({ bind: (...args) => ({
      first: () => sqlite.prepare(sql).get(...args),
      all: () => ({ results: sqlite.prepare(sql).all(...args) }),
      run: () => {
        const meta = sqlite.prepare(sql).run(...args);
        return { meta: { last_row_id: meta.lastInsertRowid } };
      },
    }) }),
    batch: async statements => {
      sqlite.exec('BEGIN');
      try {
        const answers = statements.map(s => s.run());
        sqlite.exec('COMMIT');
        return answers;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };

  const beforeMigration = await call(db, 'GET', '/saves/3', { token: 'old-token' });
  assert.equal(beforeMigration.status, 200);
  assert.deepEqual((await beforeMigration.json()).envelope, envelope);
  const input = { username: 'Fresh_1', password: 'testPass1', email: 'Private@Fixture.EXAMPLE' };
  const unavailable = await call(db, 'POST', '/auth/register', { body: input });
  assert.equal(unavailable.status, 503);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1, 'failed registration rolls back the user insert');
  sqlite.exec(load('registration.sql'));
  sqlite.exec(load('registration.sql'));
  const legacy = await call(db, 'GET', '/auth/me', { token: 'old-token' });
  assert.deepEqual(await legacy.json(), { username: 'Aren', isGm: true, cardSaveProtocol:1 });
  const preserved = await call(db, 'GET', '/saves/3', { token: 'old-token' });
  assert.deepEqual((await preserved.json()).envelope, envelope);

  const register = await call(db, 'POST', '/auth/register', { body: input });
  assert.equal(register.status, 201);
  const { token, ...publicProfile } = await register.json();
  assert.deepEqual(publicProfile, { username: 'Fresh_1', isGm: false });
  assert.equal(sqlite.prepare('SELECT email FROM user_registration WHERE user_id=2').get().email, 'Private@fixture.example');
  assert.equal((await call(db, 'PUT', '/saves/2', { token, body: { envelope } })).status, 400);
  assert.equal((await call(db, 'PUT', '/saves/1', { token, body: { envelope } })).status, 200);
  assert.deepEqual(Object.keys((await (await call(db, 'GET', '/saves', { token })).json()).saves), ['1']);
});

test('lossless compact saves replace the existing slot and are readable after disabling writes', async () => {
  const db = memoryDb(), codec = 'gzip-v1', pilot = '1';
  const { token } = await (await call(db, 'POST', '/auth/register', {
    body: { username: 'Compact1', password: 'secret123', email: 'test@example.org' },
  })).json();
  assert.equal((await (await call(db, 'GET', '/auth/me', { token })).json()).saveCodec, undefined);
  assert.equal((await (await call(db, 'GET', '/auth/me', { token, codec, pilot })).json()).saveCodec, codec);

  const state = { player: { name: '愛 🌙' }, inventory: [{ id: 'potion', quantity: 100 }], maps: Array(300).fill({ mob: 'poring', x: 11, y: 20 }) };
  const first = { format: 'ragna-tactics', version: 1, savedAt: 100, state };
  assert.equal((await call(db, 'PUT', '/saves/1', { token, body: { envelope: first } })).status, 200);
  assert.deepEqual((await (await call(db, 'GET', '/saves/1', { token, codec, pilot })).json()).envelope, first);

  const next = { ...first, savedAt: 200, state: { ...state, inventory: [{ id: 'kite_shield', quantity: 1, refine: 7, cards: ['poring'] }] } };
  const packed = await encodeCloudEnvelope(next);
  assert.equal((await call(db, 'PUT', '/saves/1', { token, codec, pilot, body: packed })).status, 200);
  assert.equal(db._saves.size, 1);
  const saved = db._saves.get('1:1');
  assert.match(saved.envelope, /^rt-gzip-v1:/);
  assert.ok(saved.envelope.length < JSON.stringify(first).length / 2);
  assert.deepEqual(await (await call(db, 'GET', '/saves/1', { token })).json(), { envelope: next, savedAt: 200 });

  assert.equal((await call(db, 'PUT', '/saves/1', { token, body: packed })).status, 415);
  assert.equal(db._saves.get('1:1'), saved);
  assert.equal((await call(db, 'PUT', '/saves/1', { token, codec, pilot, body: { envelope: first } })).status, 200);
  assert.equal(db._saves.size, 1);
  assert.deepEqual((await (await call(db, 'GET', '/saves/1', { token })).json()).envelope, first);
});

test('Worker rejects invalid and oversized compressed saves without touching the last good save', async () => {
  const db = memoryDb(), codec = 'gzip-v1', pilot = '1';
  const { token } = await (await call(db, 'POST', '/auth/register', {
    body: { username: 'Compact2', password: 'secret123', email: 'test@example.org' },
  })).json();
  const envelope = { format: 'ragna-tactics', version: 1, savedAt: 300, state: { level: 42 } };
  assert.equal((await call(db, 'PUT', '/saves/1', { token, body: { envelope } })).status, 200);
  const saved = db._saves.get('1:1');
  const pack = data => ({ codec, data: gzipSync(data).toString('base64') });
  for (const [body, expected] of [
    [{ codec, data: 'not base64' }, 400],
    [{ codec, data: 'AAAAAAAAAAAA' }, 400],
    [pack(JSON.stringify({ state: {} })), 400],
    [pack(JSON.stringify({ ...envelope, state: { large: '好'.repeat(680000) } })), 413],
  ]) {
    assert.equal((await call(db, 'PUT', '/saves/1', { token, codec, pilot, body })).status, expected);
    assert.equal(db._saves.get('1:1'), saved);
  }
  assert.equal((await call(db, 'PUT', '/saves/1', { codec, pilot, body: pack(JSON.stringify(envelope)) })).status, 401);
});


test('compression requires the authenticated pilot ID on discovery and PUT, never the username or body', async () => {
  const db=memoryDb(), codec='gzip-v1';
  const register=async username=>(await call(db,'POST','/auth/register',{
    body:{username,password:'secret123',email:'canary@example.org'},
  })).json();
  const {token:pilotToken}=await register('Pilot100');
  const {token:otherToken}=await register('Pilot200');
  const discover=async (token,pilot)=>(await (await call(db,'GET','/auth/me',{token,codec,pilot})).json()).saveCodec;
  const envelope={format:'ragna-tactics',version:1,savedAt:500,state:{name:'Disposable',loot:Array(1200).fill('Poring')}};
  const packed=await encodeCloudEnvelope(envelope);
  assert.equal(packed.codec,codec);
  for(const bad of [undefined,'','Pilot100','01','0','-1','1,2',1,'9007199254740992']){
    assert.equal(await discover(pilotToken,bad),undefined);
    assert.equal((await call(db,'PUT','/saves/1',{token:pilotToken,codec,pilot:bad,body:packed})).status,415);
  }
  assert.equal(await discover(pilotToken,'1'),codec);
  assert.equal(await discover(otherToken,'1'),undefined);
  assert.equal((await call(db,'PUT','/saves/1',{token:otherToken,codec,pilot:'1',body:{...packed,userId:1,username:'Pilot100'}})).status,415);
  assert.equal(db._saves.size,0);
  assert.equal((await call(db,'PUT','/saves/1',{token:pilotToken,codec,pilot:'1',body:packed})).status,200);
  assert.match(db._saves.get('1:1').envelope,/^rt-gzip-v1:/);
  assert.equal((await call(db,'PUT','/saves/1',{token:otherToken,codec,pilot:'1',body:{envelope}})).status,200);
  assert.ok(db._saves.get('2:1').envelope.startsWith('{'));
  assert.deepEqual((await (await call(db,'GET','/saves/1',{token:pilotToken})).json()).envelope,envelope);
  assert.equal(await discover(pilotToken,'2'),undefined);
  assert.equal(await discover(otherToken,'2'),codec);
});


test('compression pilot round-trips the existing slot through real SQLite and supports explicit public promotion', async t => {
  let DatabaseSync;
  try { ({DatabaseSync}=await import('node:sqlite')); }
  catch { t.skip('node:sqlite is unavailable on this Node version'); return; }
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  for(const file of ['schema.sql','registration.sql','world-chat.sql'])
    sqlite.exec(readFileSync(new URL('../cloudflare/'+file,import.meta.url),'utf8'));
  for(const [id,username,token] of [[1,'Disposable','pilot-session'],[2,'Ordinary','normal-session']]){
    sqlite.prepare('INSERT INTO users (id,username,password_hash,salt,created_at) VALUES (?,?,?,?,0)').run(id,username,'test','test');
    sqlite.prepare('INSERT INTO sessions (token,user_id,created_at,expires_at) VALUES (?,?,0,?)').run(token,id,Date.now()+60000);
  }
  const db={prepare:sql=>({bind:(...args)=>({
    first:()=>sqlite.prepare(sql).get(...args),
    all:()=>({results:sqlite.prepare(sql).all(...args)}),
    run:()=>sqlite.prepare(sql).run(...args),
  })})};
  const codec='gzip-v1', policy={codec,pilot:'1',rollout:'pilot'};
  const envelope={format:'ragna-tactics',version:1,savedAt:600,state:{
    characters:[{name:'安倫 🌙',level:32,exp:2043,skills:{bash:3}}],
    inventory:{zeny:1234,gear:[{name:'Shield',refine:4,cards:['poring']}]},
    maps:{meadow:{monsters:Array.from({length:1200},(_,i)=>({kind:'poring',x:i%30,y:i%17,hp:36}))}},
  }};
  const row=id=>sqlite.prepare('SELECT envelope,saved_at FROM saves WHERE user_id=? AND slot=1').get(id);
  const original=JSON.stringify(envelope);
  for(const token of ['pilot-session','normal-session'])
    assert.equal((await call(db,'PUT','/saves/1',{token,body:{envelope}})).status,200);
  assert.equal(row(1).envelope,original);
  assert.equal(row(2).envelope,original);
  const next={...envelope,savedAt:700,state:{...envelope.state,inventory:{...envelope.state.inventory,zeny:9999}}};
  const packed=await encodeCloudEnvelope(next);
  assert.ok(packed?.data);
  assert.equal((await call(db,'PUT','/saves/1',{token:'pilot-session',codec,body:packed})).status,415,'codec alone is off');
  assert.equal((await call(db,'PUT','/saves/1',{token:'normal-session',...policy,body:packed})).status,415,'non-pilot remains plain');
  assert.equal(row(2).envelope,original);
  assert.equal((await call(db,'PUT','/saves/1',{token:'pilot-session',...policy,body:packed})).status,200);
  assert.equal(row(1).saved_at,700);
  assert.match(row(1).envelope,/^rt-gzip-v1:/);
  assert.ok(row(1).envelope.length<original.length);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM saves').get().count,2);
  assert.deepEqual(await (await call(db,'GET','/saves/1',{token:'pilot-session'})).json(),{envelope:next,savedAt:700});
  assert.equal((await (await call(db,'GET','/auth/me',{token:'pilot-session'})).json()).saveCodec,undefined);
  const token='normal-session';
  for(const settings of [{rollout:'public'},{codec,rollout:'Public'},{codec,rollout:'public',pilot:'1'},{codec,rollout:'unknown',pilot:'2'}]){
    assert.equal((await (await call(db,'GET','/auth/me',{token,...settings})).json()).saveCodec,undefined);
    assert.equal((await call(db,'PUT','/saves/1',{token,...settings,body:packed})).status,415);
  }
  assert.equal(row(2).envelope,original);
  assert.equal((await (await call(db,'GET','/auth/me',{token,codec,rollout:'public'})).json()).saveCodec,codec);
  assert.equal((await call(db,'PUT','/saves/1',{token,codec,rollout:'public',body:packed})).status,200);
  assert.deepEqual(await (await call(db,'GET','/saves/1',{token})).json(),{envelope:next,savedAt:700});
});


test('delayed cloud snapshot cannot override another device even with a later client time', async () => {
  const db=memoryDb(),guard='1';
  const {token}=await (await call(db,'POST','/auth/register',{body:{username:'ConflictTester',password:'secret123',email:'save@example.org'}})).json();
  const send=(savedAt,seed,expectedCheckpoint)=>call(db,'PUT','/saves/1',{token,guard,body:{envelope:{format:'ragna-tactics',version:1,savedAt,state:{seed}},expectedCheckpoint}});
  assert.equal((await (await call(db,'GET','/auth/me',{token,guard})).json()).saveConflictGuard,true);
  assert.equal((await send(100,1,undefined)).status,428);
  const initial=await (await send(100,1,null)).json();
  assert.ok(initial.checkpoint>0);
  assert.equal((await send(104,3,null)).status,409);
  const winning=await (await send(105,2,initial.checkpoint)).json();
  assert.ok(winning.checkpoint>initial.checkpoint);
  assert.equal((await send(999,3,initial.checkpoint)).status,409);
  const current=await (await call(db,'GET','/saves/1?checkpoint=1',{token,guard})).json();
  assert.equal(current.checkpoint,winning.checkpoint);
  assert.equal(current.envelope.state.seed,2);
  assert.equal((await send(106,4,current.checkpoint)).status,200);
});

test('ranked cloud checkpoints block stale clients atomically in real SQLite, even with the global guard disabled', async t => {
  let DatabaseSync;
  try { ({DatabaseSync}=await import('node:sqlite')); }
  catch { t.skip('node:sqlite is unavailable on this Node version'); return; }
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  for(const file of ['schema.sql','registration.sql'])
    sqlite.exec(readFileSync(new URL('../cloudflare/'+file,import.meta.url),'utf8'));
  sqlite.prepare('INSERT INTO users (id,username,password_hash,salt,created_at) VALUES (1,?,?,?,0)').run('RankTest','test','test');
  for(const token of ['tab-a','tab-b','tab-legacy','tab-old-cas'])
    sqlite.prepare('INSERT INTO sessions (token,user_id,created_at,expires_at) VALUES (?,1,0,?)').run(token,Date.now()+60000);

  const db={prepare:sql=>({bind:(...args)=>({
    first:()=>sqlite.prepare(sql).get(...args), all:()=>({results:sqlite.prepare(sql).all(...args)}),
    run:()=>sqlite.prepare(sql).run(...args),
  })})};
  const path='/saves/1', modern=path+'?checkpoint=1&cardSaveProtocol=1';
  const envelope=(savedAt,state)=>({format:'ragna-tactics',version:1,savedAt,state});
  const ordinary=envelope(100,{seed:1}), ranked=envelope(110,{
    seed:2, inventory:{rankedCards:{pupa:{2:1}},cardAlbum:{deposits:{fabre:0},decks:{meadow:{poring:0}}}},
    characters:[{card:'pupa',cardStars:3}], parties:[{cardDeck:'meadow'}],
    maps:{meadow:{monsters:Array(1200).fill({kind:'poring',hp:36})}},
  });
  const read=(token,url=modern,options={})=>call(db,'GET',url,{token,...options});
  const put=(token,body,options={})=>call(db,'PUT',path,{token,body,...options});
  const row=()=>sqlite.prepare('SELECT envelope,saved_at,updated_at FROM saves WHERE user_id=1 AND slot=1').get();
  const a='tab-a', b='tab-b', legacy='tab-legacy', oldCas='tab-old-cas';
  const oldPatch=envelope(999999,{seed:999});

  assert.equal((await (await read(a,'/auth/me')).json()).cardSaveProtocol,1);
  assert.equal((await put(legacy,{envelope:ordinary})).status,200);
  const pre=(await (await read(a)).json()).checkpoint;
  assert.equal((await put(legacy,{envelope:ordinary})).status,200);
  const base=(await (await read(a)).json()).checkpoint;
  assert.ok(base>pre,'the blind legacy upsert advances checkpoint even within one clock tick');
  assert.equal((await (await read(b)).json()).checkpoint,base);
  assert.equal((await put(legacy,{envelope:ranked,expectedCheckpoint:base})).status,428);
  assert.equal((await put(a,{envelope:ranked,cardSaveProtocol:'1',expectedCheckpoint:base})).status,428);
  assert.equal((await put(a,{envelope:ranked,cardSaveProtocol:1})).status,428);
  assert.equal((await put(b,{envelope:ranked,cardSaveProtocol:1,expectedCheckpoint:pre})).status,409);
  const commit=await put(a,{envelope:ranked,cardSaveProtocol:1,expectedCheckpoint:base});
  assert.equal(commit.status,200);
  const {checkpoint}=await commit.json();
  assert.match(row().envelope,/^rt-card-v1:\{/);
  const protectedRow=row();

  const rival=await Promise.all([
    put(b,{envelope:oldPatch,cardSaveProtocol:1,expectedCheckpoint:base}),
    put(legacy,{envelope:oldPatch}),
    put(oldCas,{envelope:oldPatch,expectedCheckpoint:checkpoint},{guard:'1'}),
    call(db,'DELETE',path,{token:legacy}),
    call(db,'DELETE',path,{token:oldCas,guard:'1'}),
  ]);
  assert.deepEqual(rival.map(r=>r.status),[409,428,409,428,428]);
  assert.deepEqual(row(),protectedRow,'none of the stale operations replaced protected progress');
  assert.equal((await read(legacy,path)).status,428);
  assert.equal((await read(oldCas,path+'?checkpoint=1',{guard:'1'})).status,428);
  assert.deepEqual(await (await read(b)).json(),{envelope:ranked,savedAt:ranked.savedAt,checkpoint});
  assert.equal((await call(db,'DELETE',path,{token:b,body:{cardSaveProtocol:1,expectedCheckpoint:base}})).status,409);

  const packed=await encodeCloudEnvelope(ranked);
  assert.equal(packed.codec,'gzip-v1');
  const gzipWrite=await put(a,{...packed,cardSaveProtocol:1,expectedCheckpoint:checkpoint},{codec:'gzip-v1',rollout:'public'});
  assert.equal(gzipWrite.status,200);
  const compact=(await gzipWrite.json()).checkpoint;
  assert.match(row().envelope,/^rt-card-v1:rt-gzip-v1:/);
  // Reading the newer format does not depend on compression still being enabled.
  assert.deepEqual((await (await read(a)).json()).envelope,ranked);

  const cleared=envelope(120,{seed:3,inventory:{cardAlbum:{deposits:{},decks:{}}}});
  const clean=await put(a,{envelope:cleared,cardSaveProtocol:1,expectedCheckpoint:compact});
  assert.equal(clean.status,200);
  const latest=(await clean.json()).checkpoint;
  assert.match(row().envelope,/^rt-card-v1:/,'the protection survives returning the last ranked copy/deposit');
  assert.deepEqual((await (await read(a)).json()).envelope,cleared);
  assert.equal((await put(legacy,{envelope:oldPatch})).status,428);
  assert.equal((await call(db,'DELETE',path,{token:a,body:{cardSaveProtocol:1,expectedCheckpoint:latest}})).status,200);
  assert.equal((await read(a)).status,404);
});
