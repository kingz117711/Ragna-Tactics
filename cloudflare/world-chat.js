const LIMIT = 50;
const COOLDOWN_MS = 4000;
const DAY_MS = 86_400_000;
const MAX_REQUEST_BYTES = 4096;

function numberParam(raw, fallback) {
  if (raw === null) return fallback;
  if (!/^\d{1,15}$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : null;
}

async function readBody(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') ?? '')) return null;
  if (Number(request.headers.get('Content-Length')) > MAX_REQUEST_BYTES || !request.body) return null;
  const reader = request.body.getReader();
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0, raw = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_REQUEST_BYTES) { await reader.cancel(); return null; }
      raw += utf8.decode(value, { stream: true });
    }
    return JSON.parse(raw + utf8.decode());
  } catch { return null; }
  finally { reader.releaseLock(); }
}

export async function purgeExpiredWorldMessages(db, now = Date.now()) {
  return db.prepare('DELETE FROM world_chat_messages WHERE created_at <= ?').bind(now - DAY_MS).run();
}

export async function worldChatRoute({request, url, db, user, json, headers, now = Date.now()}) {
  const reply = (body, status = 200, extra = {}) => json(body, status, {...headers, 'Cache-Control': 'private, no-store', ...extra});
  if (!user) return reply({error:'Sign in to use World Chat.'}, 401);
  try {
    if (request.method === 'GET') {
      const after = numberParam(url.searchParams.get('after'), 0);
      if (after === null) return reply({error:'Invalid message cursor.'}, 400);
      // Cursor polling avoids repeatedly reading the backlog. Fetch the newest
      // page when opening the panel or periodically reconciling moderator removals.
      const result = await db.prepare(
        `SELECT m.id, u.username AS sender, u.is_gm AS gmFlag, m.body AS text, m.created_at AS sentAt
           FROM world_chat_messages m JOIN users u ON u.id = m.user_id
          WHERE m.id > ? AND m.created_at > ? ORDER BY m.id DESC LIMIT ?`
      ).bind(after, now - DAY_MS, LIMIT).all();
      return reply({messages:(result.results ?? []).reverse().map(({gmFlag,...message})=>({...message,gm:gmFlag===1}))});
    }
    if (request.method === 'POST') {
      const body = await readBody(request);
      const text = typeof body?.text === 'string' ? body.text.trim() : '';
      if (!text || Array.from(text).length > 200 || /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(text)) {
        return reply({error:'Enter a single-line message of 1–200 characters.'}, 400);
      }
      // Atomically enforce the rate limit even with two tabs or two requests.
      const row = await db.prepare(
        `INSERT INTO world_chat_messages (user_id, body, created_at)
         SELECT ?, ?, ? WHERE NOT EXISTS (
           SELECT 1 FROM world_chat_messages WHERE user_id = ? AND created_at > ?
         ) RETURNING id`
      ).bind(user.id, text, now, user.id, now - COOLDOWN_MS).first();
      if (!row) return reply({error:'Wait a few seconds before sending another message.'}, 429, {'Retry-After':'4'});
      return reply({message:{id:row.id, sender:user.username, text, sentAt:now, gm:user.isGm===1}}, 201);
    }
    if (request.method === 'DELETE') {
      if (user.isGm !== 1) return reply({error:'Only GMs can remove World messages.'}, 403);
      const id = numberParam(url.searchParams.get('id'), 0);
      if (!id) return reply({error:'Invalid message ID.'}, 400);
      const deleted = await db.prepare('DELETE FROM world_chat_messages WHERE id = ? RETURNING id').bind(id).first();
      return deleted ? reply({removed:id}) : reply({error:'Message not found.'}, 404);
    }
    return reply({error:'Method not allowed.'}, 405, {Allow:'GET, POST, DELETE'});
  } catch (error) {
    if (/no such table:\s*(?:main\.)?world_chat_messages\b/i.test(String(error?.message))) {
      return reply({error:'World Chat is not ready yet.'}, 503);
    }
    throw error;
  }
}
