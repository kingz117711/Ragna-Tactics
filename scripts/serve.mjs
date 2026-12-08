import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';
import { rewriteTavernRoom, TAVERN_ROOM_URL } from './tavern-overflow.mjs';
import { validateUsername, validatePassword, validateEmail } from '../src/auth.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.env.PORT || 5173);
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors *";

// ---------------------------------------------------------------------------
// Dev account API (same-origin /api/*)
//
// The game is cloud-only: registration and login talk to the Cloudflare
// Worker in cloudflare/worker.js. For local development and the live preview
// (where no Worker is deployed yet), this server implements the same routes
// in memory so the login flow can be exercised end to end:
//   GET  /api/health
//   POST /api/auth/register | /api/auth/login | /api/auth/logout
//   GET  /api/auth/me
//   GET  /api/saves | GET|PUT|DELETE /api/saves/:slot
// Passwords use the same PBKDF2-HMAC-SHA256 (100k) scheme as the Worker.
// Data lives for the lifetime of this process — deploy cloudflare/ for real
// accounts and cross-device saves.
// ---------------------------------------------------------------------------

const MAX_SLOTS = 3;
const MAX_ENVELOPE_BYTES = 2_000_000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const toHex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
const fromHex = hex => { const bytes = new Uint8Array(hex.length / 2); for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16); return bytes; };
const randomHex = byteLength => toHex(webcrypto.getRandomValues(new Uint8Array(byteLength)));

async function hashPassword(password, saltHex) {
  const key = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await webcrypto.subtle.deriveBits({ name: 'PBKDF2', salt: fromHex(saltHex), iterations: 100_000, hash: 'SHA-256' }, key, 256);
  return toHex(bits);
}

async function verifyPassword(password, saltHex, expectedHex) {
  try {
    const actual = await hashPassword(password, saltHex);
    if (actual.length !== String(expectedHex || '').length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ String(expectedHex).charCodeAt(i);
    return diff === 0;
  } catch { return false; }
}

// In-memory store: users, sessions and cloud saves for this dev process.
const devUsers = new Map();      // id -> { id, username, hash, salt, isGm }
const devUsernames = new Map();  // username-lowercase -> id
const devSessions = new Map();   // token -> { userId, expiresAt }
const devSaves = new Map();      // `${userId}:${slot}` -> { envelope, savedAt, updatedAt }
let devNextUserId = 1;

// Dev-only convenience: a seeded GM account so the GM gating can be exercised
// in the local preview without a deployed Worker. The Cloudflare Worker has
// no such seeding — GM flags are set by an administrator in D1.
async function seedDevGm() {
  const name = 'gmtest';
  if (devUsernames.has(name)) return;
  const salt = randomHex(16);
  const hash = await hashPassword('gmtest123', salt);
  const user = { id: devNextUserId++, username: name, hash, salt, isGm: true };
  devUsers.set(user.id, user);
  devUsernames.set(name, user.id);
}
await seedDevGm();

function devUserForToken(token) {
  if (!token) return null;
  const entry = devSessions.get(token);
  if (!entry || entry.expiresAt < Date.now()) return null;
  return devUsers.get(entry.userId) || null;
}

function devUserByName(username) {
  const id = devUsernames.get(String(username || '').trim().toLowerCase());
  return id ? devUsers.get(id) || null : null;
}

async function devApi(req, res, url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const send = (data, status = 200) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': CSP });
    res.end(JSON.stringify(data));
  };
  const bearer = () => {
    const header = req.headers.authorization || '';
    return header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  };
  const readBody = async () => {
    const text = await new Promise(r => { let b = ''; req.on('data', c => { b += c; }); req.on('end', () => r(b)); });
    if (text.length > MAX_ENVELOPE_BYTES + 4096) throw new Error('Request too large.');
    return text ? JSON.parse(text) : {};
  };

  if (path === '/api/health' && req.method === 'GET') return send({ ok: true });

  if (path === '/api/auth/register' && req.method === 'POST') {
    const { username, password, email } = await readBody();
    const uErr = validateUsername(username);
    if (uErr) return send({ error: uErr }, 400);
    const pErr = validatePassword(password);
    if (pErr) return send({ error: pErr }, 400);
    const eErr = validateEmail(email);
    if (eErr) return send({ error: eErr }, 400);
    const name = String(username).trim();
    const key = name.toLowerCase();
    if (devUsernames.has(key)) return send({ error: 'That username is already taken.' }, 409);
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    const user = { id: devNextUserId++, username: name, hash, salt, isGm: false, singlePlayer: true };
    devUsers.set(user.id, user);
    devUsernames.set(key, user.id);
    const token = randomHex(32);
    devSessions.set(token, { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
    return send({ username: name, token, isGm: false }, 201);
  }

  if (path === '/api/auth/login' && req.method === 'POST') {
    const { username, password } = await readBody();
    const user = devUserByName(username);
    if (!user || !(await verifyPassword(password, user.salt, user.hash))) {
      return send({ error: 'Wrong username or password.' }, 401);
    }
    const token = randomHex(32);
    devSessions.set(token, { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
    return send({ username: user.username, token, isGm: user.isGm === true });
  }

  if (path === '/api/auth/logout' && req.method === 'POST') {
    const token = bearer();
    if (token) devSessions.delete(token);
    return send({ ok: true });
  }

  if (path === '/api/auth/me' && req.method === 'GET') {
    const user = devUserForToken(bearer());
    if (!user) return send({ error: 'Not signed in.' }, 401);
    return send({ username: user.username, isGm: user.isGm === true, singlePlayer: user.singlePlayer === true, ...(process.env.RT_TRAVEL_PACK_DEV==='1'?{travelPackProtocol:1}:{}) });
  }

  if (path === '/api/saves' && req.method === 'GET') {
    const user = devUserForToken(bearer());
    if (!user) return send({ error: 'Not signed in.' }, 401);
    const saves = {};
    for (const [key, value] of devSaves) {
      const [uid, slot] = key.split(':');
      if (Number(uid) === user.id) saves[slot] = { savedAt: value.savedAt, updatedAt: value.updatedAt };
    }
    return send({ saves });
  }

  const saveMatch = path.match(/^\/api\/saves\/(\d+)$/);
  if (saveMatch) {
    const slot = Number(saveMatch[1]);
    if (!Number.isInteger(slot) || slot < 1 || slot > MAX_SLOTS) return send({ error: 'Slot must be 1–3.' }, 400);
    const user = devUserForToken(bearer());
    if (!user) return send({ error: 'Not signed in.' }, 401);
    if (user.singlePlayer && slot !== 1) return send({ error: 'This account has one player save.' }, 404);
    const key = `${user.id}:${slot}`;
    if (req.method === 'GET') {
      const row = devSaves.get(key);
      if (!row) return send({ error: 'No save in that slot.' }, 404);
      return send({ envelope: row.envelope, savedAt: row.savedAt });
    }
    if (req.method === 'PUT') {
      const { envelope } = await readBody();
      if (!envelope || envelope.format !== 'ragna-tactics' || !envelope.state) {
        return send({ error: 'Invalid save envelope.' }, 400);
      }
      const raw = JSON.stringify(envelope);
      if (raw.length > MAX_ENVELOPE_BYTES) return send({ error: 'Save is too large.' }, 413);
      const now = Date.now();
      devSaves.set(key, { envelope, savedAt: envelope.savedAt || now, updatedAt: now });
      return send({ ok: true, savedAt: envelope.savedAt || now });
    }
    if (req.method === 'DELETE') {
      devSaves.delete(key);
      return send({ ok: true });
    }
    return send({ error: 'Method not allowed.' }, 405);
  }

  return send({ error: 'Not found.' }, 404);
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    // Dev account API (cloud-only login flow without a deployed Worker).
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      if (!['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'OPTIONS'].includes(req.method)) { res.writeHead(405); res.end(); return; }
      if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' });
        res.end(); return;
      }
      try {
        await devApi(req, res, url);
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: err?.message || 'Bad request.' }));
      }
      return;
    }
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); res.end(); return; }
    let path = decodeURIComponent(url.pathname);
    if (path.split('/').some(part => part.startsWith('.'))) { res.writeHead(403); res.end(); return; }
    if (path === '/') path = '/index.html';
    if (!['/index.html', '/map-music.json', '/src/', '/assets/'].some(prefix => path === prefix || (prefix.endsWith('/') && path.startsWith(prefix)))) { res.writeHead(404); res.end(); return; }
    const base = (path.startsWith('/assets/') || path==='/map-music.json') ? resolve(root, 'public') : root;
    const file = resolve(base, '.' + path);
    if (!file.startsWith(base + sep) || !(await stat(file)).isFile()) { res.writeHead(404); res.end(); return; }
    let body = await readFile(file);
    if (path === TAVERN_ROOM_URL) {
      try {
        body = rewriteTavernRoom(body.toString('utf8'));
      } catch (err) {
        console.error(err.message);
        res.writeHead(500, { 'Cache-Control': 'no-store' });
        res.end(req.method === 'HEAD' ? undefined : 'Tavern renderer could not be prepared.');
        return;
      }
    }
    // In dev, override the baked-in Worker URL with the same-origin /api dev
    // account server so local registration/login (and the dev-seeded GM
    // account) work without a deployed Worker.
    if (path==="/assets/cosmetic-wardrobe/atlas-773b75376a3b64c64dd3.png" || path==="/assets/cosmetic-wardrobe/atlas-645cb2dab701b6648511.png") res.setHeader('Access-Control-Allow-Origin', '*');
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': path==='/map-music.json'?'no-store':'no-cache',
      'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': CSP });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, '0.0.0.0', () => console.log(`Ragna Tactics → http://0.0.0.0:${port}`));
