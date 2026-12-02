// Ragna Tactics account + cloud-save API (Cloudflare Worker + D1).
//
// Deploy with:  wrangler d1 create ragna-tactics-db   (once)
//               wrangler d1 execute ragna-tactics-db --file=schema.sql
//               wrangler deploy
// See docs/CLOUDFLARE.md for the full setup.
//
// Security notes:
//  - Passwords are PBKDF2-HMAC-SHA256 (100k iterations, 16-byte salt),
//    never stored or logged in plaintext.
//  - Sessions are random 32-byte bearer tokens with a 30-day expiry,
//    stored hashed-at-rest is NOT done here — tokens are opaque secrets
//    in D1; treat D1 access like a credential.
//  - Cloud saves are per-account storage, NOT authoritative anti-cheat.
//    A client can still edit its own save envelope. Do not trust cloud
//    saves for leaderboards, trading or multiplayer economy — that
//    needs server-side simulation (see docs/ARCHITECTURE.md).
//  - This Worker validates shape/size/ownership only. Game-rule
//    validation stays in the client's persistence layer.

export const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/;
export const MAX_SLOTS = 3;
export const MAX_ENVELOPE_BYTES = 2_000_000;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function validateUsername(username) {
  const name = String(username || '').trim();
  if (!name) return 'Enter a username.';
  if (!USERNAME_RE.test(name)) return 'Username must be 3–20 characters: letters, numbers, _ or -.';
  if (name.toLowerCase() === 'guest') return '"guest" is reserved for the internal test profile.';
  return null;
}

export function validatePassword(password) {
  const pw = String(password || '');
  if (!pw) return 'Enter a password.';
  if (pw.length < 4) return 'Password must be at least 4 characters.';
  if (pw.length > 64) return 'Password must be at most 64 characters.';
  return null;
}

export function parseSlot(raw) {
  const slot = Number(raw);
  return Number.isInteger(slot) && slot >= 1 && slot <= MAX_SLOTS ? slot : null;
}

function toHex(bytes) {
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

export function randomHex(byteLength = 16) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: fromHex(saltHex), iterations: 100_000, hash: 'SHA-256' }, key, 256);
  return toHex(bits);
}

export async function verifyPassword(password, saltHex, expectedHex) {
  try {
    const actual = await hashPassword(password, saltHex);
    if (actual.length !== String(expectedHex || '').length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ String(expectedHex).charCodeAt(i);
    return diff === 0;
  } catch { return false; }
}

export function corsHeaders(request, env) {
  const origin = request?.headers?.get('Origin') || '';
  const allowed = String(env?.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const allowOrigin = allowed.length === 0 ? '*' : (allowed.includes(origin) ? origin : allowed[0]);
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}

function bearerToken(request) {
  const header = request.headers.get('Authorization') || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
}

async function userForToken(db, token) {
  if (!token) return null;
  const now = Date.now();
  const row = await db.prepare(
    `SELECT u.id, u.username, u.is_gm AS isGm, s.expires_at AS expiresAt
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token = ?`
  ).bind(token).first();
  if (!row || row.expiresAt < now) return null;
  return row;
}

async function createSession(db, userId) {
  const token = randomHex(32);
  const now = Date.now();
  await db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(token, userId, now, now + SESSION_TTL_MS).run();
  return token;
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_ENVELOPE_BYTES + 4096) throw new Error('Request too large.');
  return text ? JSON.parse(text) : {};
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const db = env.DB;
    if (!db) return json({ error: 'Account database is not configured. See docs/CLOUDFLARE.md.' }, 503, headers);
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    try {
      if (path === '/health' && request.method === 'GET') return json({ ok: true }, 200, headers);

      if (path === '/auth/register' && request.method === 'POST') {
        const { username, password } = await readJson(request);
        const uErr = validateUsername(username);
        if (uErr) return json({ error: uErr }, 400, headers);
        const pErr = validatePassword(password);
        if (pErr) return json({ error: pErr }, 400, headers);
        const name = String(username).trim();
        const salt = randomHex(16);
        const hash = await hashPassword(password, salt);
        try {
          const result = await db.prepare('INSERT INTO users (username, password_hash, salt, created_at) VALUES (?, ?, ?, ?)')
            .bind(name, hash, salt, Date.now()).run();
          const token = await createSession(db, result.meta.last_row_id);
          return json({ username: name, token, isGm: false }, 201, headers);
        } catch {
          return json({ error: 'That username is already taken.' }, 409, headers);
        }
      }

      if (path === '/auth/login' && request.method === 'POST') {
        const { username, password } = await readJson(request);
        const user = await db.prepare('SELECT id, username, password_hash AS hash, salt, is_gm AS isGm FROM users WHERE username = ? COLLATE NOCASE')
          .bind(String(username || '').trim()).first();
        if (!user || !(await verifyPassword(password, user.salt, user.hash))) {
          return json({ error: 'Wrong username or password.' }, 401, headers);
        }
        const token = await createSession(db, user.id);
        return json({ username: user.username, token, isGm: user.isGm === 1 }, 200, headers);
      }

      if (path === '/auth/logout' && request.method === 'POST') {
        const token = bearerToken(request);
        if (token) await db.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
        return json({ ok: true }, 200, headers);
      }

      if (path === '/auth/me' && request.method === 'GET') {
        const user = await userForToken(db, bearerToken(request));
        if (!user) return json({ error: 'Not signed in.' }, 401, headers);
        return json({ username: user.username, isGm: user.isGm === 1 }, 200, headers);
      }

      if (path === '/saves' && request.method === 'GET') {
        const user = await userForToken(db, bearerToken(request));
        if (!user) return json({ error: 'Not signed in.' }, 401, headers);
        const rows = await db.prepare('SELECT slot, saved_at AS savedAt, updated_at AS updatedAt FROM saves WHERE user_id = ? ORDER BY slot')
          .bind(user.id).all();
        const saves = {};
        for (const row of rows.results || []) saves[row.slot] = { savedAt: row.savedAt, updatedAt: row.updatedAt };
        return json({ saves }, 200, headers);
      }

      const saveMatch = path.match(/^\/saves\/(\d+)$/);
      if (saveMatch) {
        const slot = parseSlot(saveMatch[1]);
        if (!slot) return json({ error: 'Slot must be 1–3.' }, 400, headers);
        const user = await userForToken(db, bearerToken(request));
        if (!user) return json({ error: 'Not signed in.' }, 401, headers);
        if (request.method === 'GET') {
          const row = await db.prepare('SELECT envelope, saved_at AS savedAt FROM saves WHERE user_id = ? AND slot = ?')
            .bind(user.id, slot).first();
          if (!row) return json({ error: 'No save in that slot.' }, 404, headers);
          return json({ envelope: JSON.parse(row.envelope), savedAt: row.savedAt }, 200, headers);
        }
        if (request.method === 'PUT') {
          const { envelope } = await readJson(request);
          if (!envelope || envelope.format !== 'ragna-tactics' || !envelope.state) {
            return json({ error: 'Invalid save envelope.' }, 400, headers);
          }
          const raw = JSON.stringify(envelope);
          if (raw.length > MAX_ENVELOPE_BYTES) return json({ error: 'Save is too large.' }, 413, headers);
          const now = Date.now();
          await db.prepare(
            `INSERT INTO saves (user_id, slot, envelope, saved_at, updated_at) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(user_id, slot) DO UPDATE SET envelope = excluded.envelope, saved_at = excluded.saved_at, updated_at = excluded.updated_at`
          ).bind(user.id, slot, raw, envelope.savedAt || now, now).run();
          return json({ ok: true, savedAt: envelope.savedAt || now }, 200, headers);
        }
        if (request.method === 'DELETE') {
          await db.prepare('DELETE FROM saves WHERE user_id = ? AND slot = ?').bind(user.id, slot).run();
          return json({ ok: true }, 200, headers);
        }
        return json({ error: 'Method not allowed.' }, 405, headers);
      }

      return json({ error: 'Not found.' }, 404, headers);
    } catch (err) {
      if (err instanceof SyntaxError) return json({ error: 'Invalid JSON.' }, 400, headers);
      return json({ error: err?.message || 'Server error.' }, 500, headers);
    }
  },
};
