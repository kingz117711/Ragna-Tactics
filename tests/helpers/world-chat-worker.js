import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../../cloudflare/worker.js';

// Real SQLite queries behind D1's prepared-statement interface. Disposable
// accounts only; this helper never contacts any deployed Worker.
export function worldChatHarness({ enabled = true, migrated = true, extraMigrations = [], envOverrides = {} } = {}) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON;');
  const apply = path => sqlite.exec(readFileSync(new URL('../../cloudflare/'+path, import.meta.url),'utf8'));
  apply('schema.sql'); apply('registration.sql');
  if (migrated) apply('world-chat.sql');
  for (const path of extraMigrations) apply(path);
  function prepare(sql) {
    return {bind(...params) {
      const statement = sqlite.prepare(sql);
      return {first:async()=>statement.get(...params) ?? null, all:async()=>({results:statement.all(...params)}),
        run:async()=>/^\s*(SELECT|PRAGMA)\b/i.test(sql) ? {results:statement.all(...params)} : {meta:statement.run(...params)}};
    }};
  }
  const DB = {prepare, async batch(statements) {
    sqlite.exec('BEGIN');
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      sqlite.exec('COMMIT'); return results;
    } catch (error) {sqlite.exec('ROLLBACK'); throw error;}
  }};
  async function call(path, { method = 'GET', token, body, headers = {} } = {}) {
    const requestHeaders = new Headers(headers);
    if (!requestHeaders.has('Content-Type')) requestHeaders.set('Content-Type','application/json');
    if (token) requestHeaders.set('Authorization','Bearer '+token);
    return worker.fetch(new Request('https://world-chat-test.invalid'+path,
      {method, headers:requestHeaders,
       body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)}),
      {DB, WORLD_CHAT_ENABLED:enabled?'1':'', ALLOWED_ORIGINS:'', ...envOverrides});
  }
  async function register(username) {
    const res = await call('/auth/register',{method:'POST',body:{username,password:'disposable-only-28',email:username+'@test.invalid'}});
    if (res.status !== 201) throw new Error('Test registration failed: '+res.status+' '+await res.text());
    return res.json();
  }
  return {call,register,sqlite,apply,cleanup: () => worker.scheduled({}, {DB, WORLD_CHAT_RETENTION:'1'})};
}
