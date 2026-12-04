const LIMIT = 50;
const COOLDOWN_MS = 4000;
const DAY_MS = 86_400_000;
const MAX_REQUEST_BYTES = 4096;

async function readBody(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') ?? '') ||
      Number(request.headers.get('Content-Length')) > MAX_REQUEST_BYTES || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', {fatal:true});
  let raw='', bytes=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if (done) break;
      bytes+=value.byteLength;
      if (bytes>MAX_REQUEST_BYTES) { await reader.cancel(); return null; }
      raw+=decoder.decode(value,{stream:true});
    }
    const data=JSON.parse(raw+decoder.decode());
    return data && typeof data==='object' && !Array.isArray(data) ? data : null;
  } catch { return null; }
  finally { reader.releaseLock(); }
}

export function purgeExpiredGuildMessages(db, now=Date.now()) {
  return db.prepare('DELETE FROM account_guild_chat_messages WHERE created_at <= ?').bind(now-DAY_MS).run();
}

// LEFT JOIN keeps one marker row for an empty guild. No membership check
// followed by an independent message read: the single statement scopes both.
async function recent(db, userId, now) {
  const result=await db.prepare(`
    SELECT m.id, u.username, m.body AS text, m.created_at AS createdAt, m.user_id=member.user_id AS own
      FROM account_guild_members member
      LEFT JOIN account_guild_chat_messages m ON m.id IN (
        SELECT recent.id FROM account_guild_chat_messages recent
         WHERE recent.guild_id=member.guild_id AND recent.created_at>?
           AND recent.created_at>=member.joined_at
         ORDER BY recent.id DESC LIMIT ?
      )
      LEFT JOIN users u ON u.id=m.user_id
      WHERE member.user_id=? ORDER BY m.id ASC`
  ).bind(now-DAY_MS,LIMIT,userId).all();
  if (!result.results?.length) return null;
  return result.results.filter(m=>m.id!==null).map(({own,...m})=>({...m,isSelf:Boolean(own)}));
}

export async function guildChatRoute({request, db, user, json, headers, now=Date.now()}) {
  const reply=(body,status=200,extra={})=>json(body,status,{...headers,'Cache-Control':'private, no-store',...extra});
  const notMember=()=>reply({error:'Join a guild to use Guild Chat.'},403);
  if (!user) return reply({error:'Sign in to use Guild Chat.'},401);
  try {
    if (request.method==='GET') {
      const messages=await recent(db,user.id,now);
      return messages===null ? notMember() : reply({messages});
    }
    if (request.method!=='POST') return reply({error:'Method not allowed.'},405,{Allow:'GET, POST'});
    const body=await readBody(request);
    const value=typeof body?.text==='string' ? body.text : '';
    const text=value.trim();
    if (!text || Array.from(text).length>200 || /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(value)) {
      return reply({error:'Enter a single-line message of 1–200 characters.'},400);
    }
    // A single write statement scopes the send and checks cooldown, including
    // simultaneous requests and membership changes between tabs.
    const sent=await db.prepare(`
      INSERT INTO account_guild_chat_messages (guild_id,user_id,body,created_at)
      SELECT member.guild_id,member.user_id,?,?
        FROM account_guild_members member
       WHERE member.user_id=? AND NOT EXISTS (
         SELECT 1 FROM account_guild_chat_messages prior WHERE prior.user_id=member.user_id AND prior.created_at>?
       ) RETURNING id`
    ).bind(text,now,user.id,now-COOLDOWN_MS).first();
    if (!sent) {
      const membership=await db.prepare('SELECT 1 AS ok FROM account_guild_members WHERE user_id=?').bind(user.id).first();
      return membership ? reply({error:'Wait a few seconds before sending another message.'},429,{'Retry-After':'4'}) : notMember();
    }
    const messages=await recent(db,user.id,now);
    return messages===null ? notMember() : reply({messages},201);
  } catch (error) {
    if (/no such table:\s*(?:main\.)?account_guild_(?:members|chat_messages)\b/i.test(String(error?.message))) {
      return reply({error:'Guild Chat is not ready yet.'},503);
    }
    throw error;
  }
}
