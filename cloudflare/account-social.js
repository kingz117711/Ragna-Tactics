// All IDs below come from existing Worker auth and server-side exact username lookup.
const HISTORY_MS = 30 * 86_400_000;
const PAGE_SIZE = 30;
const MAX_BODY = 4096;
const CONNECTION_LIMIT = 100;
const BLOCK_LIMIT = 200;
const UNAVAILABLE = 'This account or conversation is unavailable.';
const USERNAME = /^[a-z0-9_-]{3,20}$/i;
const UNSAFE_TEXT = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u;
const ACTIONS = new Set(['request', 'accept', 'decline', 'cancel', 'remove', 'block', 'unblock']);

export function accountSocialAllowed(env, user) {
  if (!Number.isSafeInteger(user?.id) || user.id <= 0) return false;
  const mode = env?.ACCOUNT_SOCIAL_ROLLOUT;
  if (mode === 'public') return true;
  return mode === 'allowlist' && typeof env.ACCOUNT_SOCIAL_ALLOWLIST === 'string'
    && env.ACCOUNT_SOCIAL_ALLOWLIST.split(',').some(id => id.trim() === String(user.id));
}

export async function purgeExpiredWhispers(db, now = Date.now()) {
  return db.prepare('DELETE FROM account_whispers WHERE created_at <= ?').bind(now - HISTORY_MS).run();
}

async function jsonBody(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') ?? '')
      || Number(request.headers.get('Content-Length')) > MAX_BODY || !request.body) return null;
  const reader = request.body.getReader(), decoder = new TextDecoder('utf-8', {fatal:true});
  let raw = '', size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY) { await reader.cancel(); return null; }
      raw += decoder.decode(value,{stream:true});
    }
    return JSON.parse(raw + decoder.decode());
  } catch { return null; }
  finally { reader.releaseLock(); }
}

const noBlock = `NOT EXISTS (
  SELECT 1 FROM account_friend_blocks WHERE (blocker_id=?1 AND blocked_id=?2) OR (blocker_id=?2 AND blocked_id=?1)
)`;
const friendship = 'user_low_id=min(?1,?2) AND user_high_id=max(?1,?2)';
const isFriend = `EXISTS (SELECT 1 FROM account_friendships WHERE ${friendship})`;
const connections = id => `(SELECT count(*) FROM account_friendships WHERE user_low_id=${id} OR user_high_id=${id})`;
const sql = (db, q, ...args) => db.prepare(q).bind(...args);

async function takeRate(db,id,kind,now) {
  const span = kind === 'request' ? 300_000 : 60_000;
  const cap = kind === 'request' ? 10 : 20;
  const start = now - now % span;
  const row = await sql(db,`
    INSERT INTO account_social_rate(user_id,kind,window_start,count) VALUES (?1,?2,?3,1)
    ON CONFLICT(user_id,kind) DO UPDATE SET
      window_start=max(window_start,excluded.window_start),
      count=CASE WHEN window_start<excluded.window_start THEN 1 ELSE count+1 END
    WHERE window_start<excluded.window_start OR count<?4
    RETURNING count
  `,id,kind,start,cap).first();
  return row ? 0 : Math.max(1,Math.ceil((start+span-now)/1000));
}

async function lists(db,id) {
  const statements = [
    `SELECT u.username, f.created_at AS createdAt FROM account_friendships f
      JOIN users u ON u.id=CASE WHEN f.user_low_id=?1 THEN f.user_high_id ELSE f.user_low_id END
      WHERE (f.user_low_id=?1 OR f.user_high_id=?1) ORDER BY u.username COLLATE NOCASE LIMIT 100`,
    `SELECT u.username, r.created_at AS createdAt FROM account_friend_requests r
      JOIN users u ON u.id=r.requester_id WHERE r.recipient_id=?1
      ORDER BY r.created_at DESC,u.username COLLATE NOCASE LIMIT 100`,
    `SELECT u.username, r.created_at AS createdAt FROM account_friend_requests r
      JOIN users u ON u.id=r.recipient_id WHERE r.requester_id=?1
      ORDER BY r.created_at DESC,u.username COLLATE NOCASE LIMIT 100`,
    `SELECT u.username, b.created_at AS createdAt FROM account_friend_blocks b
      JOIN users u ON u.id=b.blocked_id WHERE b.blocker_id=?1
      ORDER BY u.username COLLATE NOCASE LIMIT 200`,
  ];
  const results = await db.batch(statements.map(q => sql(db,q,id)));
  return Object.fromEntries(['friends','incoming','outgoing','blocked'].map((key,i)=>[key,results[i].results??[]]));
}

const friendMutations = {
  request: `INSERT INTO account_friend_requests (requester_id,recipient_id,created_at)
    SELECT ?1,?2,?3 WHERE ${noBlock} AND NOT ${isFriend}
      AND ${connections('?1')} < ${CONNECTION_LIMIT} AND ${connections('?2')} < ${CONNECTION_LIMIT}
      AND (SELECT count(*) FROM account_friend_requests WHERE requester_id=?1) < 100
      AND (SELECT count(*) FROM account_friend_requests WHERE recipient_id=?2) < 100
    ON CONFLICT DO NOTHING RETURNING 1 AS changed`,
  accept: `INSERT INTO account_friendships (user_low_id,user_high_id,created_at)
    SELECT min(?1,?2),max(?1,?2),?3 WHERE ${noBlock}
      AND ${connections('?1')} < ${CONNECTION_LIMIT} AND ${connections('?2')} < ${CONNECTION_LIMIT}
      AND EXISTS (SELECT 1 FROM account_friend_requests WHERE requester_id=?2 AND recipient_id=?1)
    ON CONFLICT DO NOTHING RETURNING 1 AS changed`,
  decline: 'DELETE FROM account_friend_requests WHERE requester_id=?2 AND recipient_id=?1 RETURNING 1 AS changed',
  cancel: 'DELETE FROM account_friend_requests WHERE requester_id=?1 AND recipient_id=?2 RETURNING 1 AS changed',
  remove: `DELETE FROM account_friendships WHERE ${friendship} RETURNING 1 AS changed`,
  block: `INSERT INTO account_friend_blocks (blocker_id,blocked_id,created_at)
    SELECT ?1,?2,?3 WHERE (SELECT count(*) FROM account_friend_blocks WHERE blocker_id=?1) < ${BLOCK_LIMIT}
    ON CONFLICT DO NOTHING RETURNING 1 AS changed`,
  unblock: 'DELETE FROM account_friend_blocks WHERE blocker_id=?1 AND blocked_id=?2 RETURNING 1 AS changed',
};

function cursor(raw) {
  if (raw === null) return 0;
  return /^[1-9]\d{0,15}$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : null;
}

export async function accountSocialRoute({request,url,db,user,env,json,headers,now=Date.now()}) {
  const reply = (body,status=200,extra={}) => json(body,status,{...headers,'Cache-Control':'private, no-store',...extra});
  const unavailable = () => reply({error:UNAVAILABLE},404);
  if (!user) return reply({error:'Sign in to use Friends and Whisper.'},401);
  if (!accountSocialAllowed(env,user)) return unavailable();
  const friendRoute = url.pathname === '/social/friends';
  if (!friendRoute && url.pathname !== '/social/whispers') return unavailable();
  const reading = request.method === 'GET', writing = request.method === 'POST';
  if (!reading && !writing) return reply({error:'Method not allowed.'},405,{Allow:'GET, POST'});
  const body = writing ? await jsonBody(request) : null;
  const nameInput = reading ? url.searchParams.get('username') : body?.username;
  const username = typeof nameInput === 'string' ? nameInput.trim() : '';
  const id = user.id;
  try {
    if (friendRoute && reading) return reply(await lists(db,id));
    if (friendRoute && !ACTIONS.has(body?.action)) return reply({error:'Invalid Friends action.'},400);
    if (!USERNAME.test(username)) return reply({error:'Enter an exact account username.'},400);
    const before = reading ? cursor(url.searchParams.get('before')) : 0;
    if (before === null) return reply({error:'Invalid conversation cursor.'},400);
    const text = !friendRoute && writing && typeof body?.text === 'string' ? body.text.trim() : '';
    if (!friendRoute && writing && (!text || Array.from(text).length > 500 || UNSAFE_TEXT.test(text))) {
      return reply({error:'Enter a single-line message of 1–500 characters.'},400);
    }
    const limitKind = friendRoute ? body.action === 'request' ? 'request' : null : writing ? 'whisper' : null;
    if (limitKind) {
      const seconds = await takeRate(db,id,limitKind,now);
      if (seconds) return reply({error:'Too many attempts. Try again shortly.'},429,{'Retry-After':String(seconds)});
    }
    const target = await sql(db,'SELECT id FROM users WHERE username=? COLLATE NOCASE AND id<>?',username,id).first();
    if (!target || (limitKind === 'request' && !accountSocialAllowed(env,target))) return unavailable();
    const other = target.id;
    if (friendRoute) {
      const args = ['request','accept','block'].includes(body.action) ? [id,other,now] : [id,other];
      const row = await sql(db,friendMutations[body.action],...args).first();
      if (!row) return unavailable();
      return reply(await lists(db,id));
    }
    if (reading) {
      // A single statement authorizes and reads at the same snapshot; left join
      // distinguishes a permitted empty thread from a missing or blocked one.
      const result = await sql(db,`
        SELECT m.id,u.username AS "from",m.body AS text,m.created_at AS createdAt
        FROM account_friendships f LEFT JOIN account_whispers m
          ON m.user_low_id=f.user_low_id AND m.user_high_id=f.user_high_id
           AND (?3=0 OR m.id<?3) AND m.created_at>?4
        LEFT JOIN users u ON u.id=m.sender_id
        WHERE f.${friendship.replace('AND user_high_id','AND f.user_high_id')} AND ${noBlock}
        ORDER BY m.id DESC LIMIT ?5
      `,id,other,before,now-HISTORY_MS,PAGE_SIZE+1).all();
      if (!result.results?.length) return unavailable();
      const page = result.results.filter(m => m.id !== null);
      const nextBefore = page.length>PAGE_SIZE ? page[PAGE_SIZE-1].id : null;
      return reply({messages:page.slice(0,PAGE_SIZE).reverse(),nextBefore});
    }
    const row = await sql(db,`
      INSERT INTO account_whispers(user_low_id,user_high_id,sender_id,body,created_at)
       SELECT min(?1,?2),max(?1,?2),?1,?3,?4 WHERE ${isFriend} AND ${noBlock}
       RETURNING id
    `,id,other,text,now).first();
    return row ? reply({message:{id:row.id,from:user.username,text,createdAt:now}},201) : unavailable();
  } catch (error) {
    if (/no such table:\s*(?:main\.)?account_(?:friend_requests|friendships|friend_blocks|whispers|social_rate)\b/i.test(String(error?.message))) {
      return reply({error:'Friends and Whisper are not ready yet.'},503);
    }
    throw error;
  }
}
