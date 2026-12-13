import {JOB_CATCH_UP_READER} from './job-catch-up-protocol.js';
import {SKILL_REFUND_READER} from './skill-refund.js';
import {MIXED_ENCHANT_READER} from './gear-enchant-rules.js';
import {ARMORY_READER_PARAM} from './armory-save-admission.js';
// Accounts for Ragna Tactics.
//
// The game is fully cloud: every player registers a real account against
// the Cloudflare Worker in cloudflare/worker.js (D1-backed). Passwords
// are hashed server-side; the client only ever holds a bearer session
// token. There are no guest or device-local accounts — the login screen
// only offers cloud registration and login.
//
// `testSession()` is NOT a product path: it is the synthetic session the
// automated browser suites boot with when they bypass the login gate
// (see shouldSkipLogin). It keeps the legacy save keys so the existing
// game tests run unchanged.
//
// This module never touches the simulation. It only reads/writes the
// session record and talks to the auth API.

import { accountApiForHost } from './account-config.js';
import {encodeCloudEnvelope,GZIP_SAVE_CODEC} from './save-compression.js';

export const SESSION_KEY = 'ragna-tactics:session';
export const USERNAME_RE = /^[a-zA-Z0-9_-]{6,20}$/;
const LEGACY_USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/;

export function validateUsername(username, { legacy = false } = {}) {
  const name = typeof username === 'string' ? username.trim() : '';
  if (!name) return 'Enter a username.';
  if (name.toLowerCase() === 'guest') return '"guest" is reserved for the internal test profile.';
  if (!(legacy ? LEGACY_USERNAME_RE : USERNAME_RE).test(name)) {
    return `Username must be ${legacy ? 3 : 6}–20 characters: letters, numbers, _ or -.`;
  }
  return null;
}

export function validatePassword(password, { legacy = false } = {}) {
  const pw = typeof password === 'string' ? password : '';
  if (!pw) return 'Enter a password.';
  const min = legacy ? 4 : 8;
  if (pw.length < min) return `Password must be at least ${min} characters.`;
  if (pw.length > 64) return 'Password must be at most 64 characters.';
  return null;
}

export function validateEmail(email) {
  const address = typeof email === 'string' ? email.trim() : '';
  if (!address) return 'Enter an email address.';
  const [local, domain, extra] = address.split('@');
  const label = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
  if (address.length > 254 || extra !== undefined || !domain || !local
    || local.length > 64 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)
    || local.startsWith('.') || local.endsWith('.') || local.includes('..')
    || !domain.includes('.') || !domain.split('.').every(part => label.test(part))) {
    return 'Enter a valid email address.';
  }
  return null;
}

export function profileIdFor(username) {
  return String(username || 'guest').trim().toLowerCase();
}

function toHex(bytes) {
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

export function randomSalt() {
  const bytes = new Uint8Array(16);
  (globalThis.crypto || { getRandomValues: b => { for (let i = 0; i < b.length; i++) b[i] = Math.floor(Math.random() * 256); return b; } }).getRandomValues(bytes);
  return toHex(bytes);
}

// PBKDF2-HMAC-SHA256, 100k iterations — the same parameters the Worker
// uses, so a hash produced here can be verified there and vice versa.
export async function hashPassword(password, saltHex) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('Password hashing needs a secure context (localhost or HTTPS).');
  const key = await subtle.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits({ name: 'PBKDF2', salt: fromHex(saltHex), iterations: 100_000, hash: 'SHA-256' }, key, 256);
  return toHex(bits);
}

export async function verifyPassword(password, saltHex, expectedHex) {
  try {
    const actual = await hashPassword(password, saltHex);
    // Constant-time-ish compare for equal-length hex strings.
    if (actual.length !== String(expectedHex || '').length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ String(expectedHex).charCodeAt(i);
    return diff === 0;
  } catch { return false; }
}

// ---------------------------------------------------------------------------
// Session
// ---------------------------------------------------------------------------

export function getSession(storage) {
  try {
    const raw = storage?.getItem(SESSION_KEY);
    const session = raw ? JSON.parse(raw) : null;
    if (!session || typeof session !== 'object') return null;
    if (!['cloud', 'test'].includes(session.mode)) return null;
    if (typeof session.username !== 'string' || !session.username) return null;
    return {
      mode: session.mode,
      username: session.username,
      profileId: session.profileId || profileIdFor(session.username),
      token: session.token || null,
      ...(typeof session.accountRealm === 'string' ? {accountRealm: session.accountRealm} : {}),
      isGm: session.isGm === true,
      slot: Number.isInteger(session.slot) && session.slot >= 1 && session.slot <= 3 ? session.slot : 1,
    };
  } catch { return null; }
}

export function setSession(storage, session) {
  const {apiBase: _oldOverride, ...clean} = session;
  storage.setItem(SESSION_KEY, JSON.stringify(clean));
  return clean;
}

export function clearSession(storage) {
  try { storage.removeItem(SESSION_KEY); } catch { /* private mode */ }
}

// Browser authentication is scoped to one tab. Older builds stored bearer
// tokens in persistent storage; purge only that legacy auth key, with no
// token migration. Progress, backups and preferences stay in localStorage.
function browserStorage(name) {
  try { return globalThis[name]; } catch { return undefined; }
}
function browserSessionStores() {
  return {tab:browserStorage('sessionStorage'),persistent:browserStorage('localStorage')};
}
export function getBrowserSession({tab,persistent}=browserSessionStores()) {
  clearSession(persistent);
  return getSession(tab);
}
export function setBrowserSession(session,{tab,persistent}=browserSessionStores()) {
  clearSession(persistent);
  // If this browser blocks storage, the signed-in page can still play with
  // its in-memory auth state. A reload requires sign-in again.
  try { return setSession(tab,session); }
  catch {
    const {apiBase: _oldOverride, ...clean} = session;
    return clean;
  }
}
export function clearBrowserSession({tab,persistent}=browserSessionStores()) {
  clearSession(tab);
  clearSession(persistent);
}

// Synthetic session for the automated browser suites that bypass the login
// gate (shouldSkipLogin). Not a product path: no UI ever creates it, and it
// keeps the legacy save keys so existing game tests boot unchanged.
export function testSession() {
  return { mode: 'test', username: 'Test', profileId: 'guest', token: null, isGm: false, slot: 1 };
}

// Deployment/dev configuration only. Do not read a browser-saved endpoint:
// a session token or password must never follow a stale manual override.
export function getApiBase() {
  const configured = globalThis.__RAGNA_API__;
  if (typeof configured === 'string' && configured.trim()) return configured.trim().replace(/\/+$/, '');
  return accountApiForHost(globalThis.location?.hostname);
}

// ---------------------------------------------------------------------------
// Login gating
// ---------------------------------------------------------------------------
// Automated browser tests (Playwright sets navigator.webdriver) and explicit
// ?skip-login=1 / ?test=1 bypass the gate so the existing game suites keep
// booting straight into the world. ?login=1 forces the gate even there,
// which is how the login screen's own browser test exercises it.
export function shouldSkipLogin(search = '', nav = null) {
  const params = new URLSearchParams(String(search || ''));
  if (params.get('login') === '1') return false;
  if (params.get('skip-login') === '1' || params.get('test') === '1' || params.get('login') === '0') return true;
  try { if (nav?.webdriver === true) return true; } catch { /* ignore */ }
  try { if (globalThis.navigator?.webdriver === true) return true; } catch { /* ignore */ }
  return false;
}

// ---------------------------------------------------------------------------
// Cloud API client (Cloudflare Worker)
// ---------------------------------------------------------------------------

async function apiJson(apiBase, path, { method = 'GET', token = null, body = null, fetchImpl = null } = {}) {
  const doFetch = fetchImpl || globalThis.fetch;
  if (typeof doFetch !== 'function') throw new Error('This browser cannot reach the account server.');
  const base = String(apiBase || '/api').replace(/\/+$/, '');
  let response;
  try {
    const reader=token?(`${path.includes('?')?'&':'?'}${ARMORY_READER_PARAM}=1&${SKILL_REFUND_READER}=1&${JOB_CATCH_UP_READER}=1&tavernProtocol=1&${MIXED_ENCHANT_READER}=1`):'';
    response = await doFetch(`${base}${path}${reader}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === null ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the account server. Please try again.');
  }
  let data = null;
  try { data = await response.json(); } catch { /* non-JSON body */ }
  if (!response.ok) {
    const error = new Error(data?.error || `Account server error (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function cloudRegister(apiBase, username, password, email, fetchImpl) {
  const problem = validateUsername(username) || validatePassword(password) || validateEmail(email);
  if (problem) throw new Error(problem);
  return apiJson(apiBase, '/auth/register', {
    method: 'POST', body: { username: username.trim(), password, email: email.trim() }, fetchImpl,
  });
}

export function cloudLogin(apiBase, username, password, fetchImpl) {
  return apiJson(apiBase, '/auth/login', { method: 'POST', body: { username, password }, fetchImpl });
}

export function cloudMe(apiBase, token, fetchImpl, {cardSaveProtocol,potionCarryProtocol,skillRankSaveProtocol,travelPackProtocol,gearEnchantProtocol,fieldCardSaveProtocol}={}) {
  const query=new URLSearchParams();
  if(travelPackProtocol===1)query.set('travelPackProtocol','1');
  if([1,2].includes(cardSaveProtocol))query.set('cardSaveProtocol','1');
  if(potionCarryProtocol===1)query.set('potionCarryProtocol','1');
  if(potionCarryProtocol===1&&skillRankSaveProtocol===1)query.set('skillRankSaveProtocol','1');
  if(gearEnchantProtocol===1)query.set('gearEnchantProtocol','1');
  if(gearEnchantProtocol===1&&fieldCardSaveProtocol===1)query.set('fieldCardSaveProtocol','1');
  return apiJson(apiBase, '/auth/me'+(query.size?'?'+query:''), { token, fetchImpl });
}

export function cloudLogout(apiBase, token, fetchImpl) {
  return apiJson(apiBase, '/auth/logout', { method: 'POST', token, fetchImpl }).catch(() => null);
}

export function cloudListSaves(apiBase, token, fetchImpl) {
  return apiJson(apiBase, '/saves', { token, fetchImpl });
}

export function cloudWorldFeed(apiBase, token, after = 0, fetchImpl = null) {
  const query = Number.isSafeInteger(after) && after > 0 ? '?after=' + after : '';
  return apiJson(apiBase, '/world-chat' + query, {token, fetchImpl});
}

export function cloudWorldPost(apiBase, token, text, fetchImpl = null) {
  return apiJson(apiBase, '/world-chat', {method:'POST', token, body:{text}, fetchImpl});
}

export function cloudWorldRemove(apiBase, token, id, fetchImpl = null) {
  return apiJson(apiBase, '/world-chat?id=' + encodeURIComponent(id), {method:'DELETE', token, fetchImpl});
}

// Social transport uses the authenticated account API, not the character save.
export function cloudGuild(apiBase, token, fetchImpl = null) {
  return apiJson(apiBase, '/guild', {token, fetchImpl});
}

export function cloudGuildAction(apiBase, token, action, data = {}, fetchImpl = null) {
  return apiJson(apiBase, '/guild', {method:'POST', token, body:{...data,action}, fetchImpl});
}

export function cloudGuildChat(apiBase, token, fetchImpl = null) {
  return apiJson(apiBase, '/guild/chat', {token, fetchImpl});
}

export function cloudGuildPost(apiBase, token, text, fetchImpl = null) {
  return apiJson(apiBase, '/guild/chat', {method:'POST', token, body:{text}, fetchImpl});
}

export function cloudFriends(apiBase, token, fetchImpl = null) {
  return apiJson(apiBase, '/social/friends', {token, fetchImpl});
}

export function cloudFriendsBroadcastFeed(apiBase, token, fetchImpl = null) {
  return apiJson(apiBase, '/social/friends/chat', {token, fetchImpl});
}

export function cloudFriendsBroadcastPost(apiBase, token, text, fetchImpl = null) {
  return apiJson(apiBase, '/social/friends/chat', {method:'POST', token, body:{text}, fetchImpl});
}

export function cloudFriendAction(apiBase, token, action, username, fetchImpl = null) {
  return apiJson(apiBase, '/social/friends', {method:'POST', token, body:{action,username}, fetchImpl});
}

export function cloudWhispers(apiBase, token, username, before = null, fetchImpl = null) {
  const params = new URLSearchParams({username});
  if (Number.isSafeInteger(before) && before > 0) params.set('before', String(before));
  return apiJson(apiBase, '/social/whispers?' + params.toString(), {token, fetchImpl});
}

export function cloudWhisperPost(apiBase, token, username, text, fetchImpl = null) {
  return apiJson(apiBase, '/social/whispers', {method:'POST', token, body:{username,text}, fetchImpl});
}

const cloudSavePath=(slot,protocol,rank,enchant,field)=> ([1,2].includes(protocol)?'/save-protocol/v'+(field?5:enchant?4:protocol===2&&rank?3:protocol)+'/slots/':'/saves/')+slot;
const skillRankWire=(card,carry,rank)=>card===2&&carry===1&&rank===1;
const enchantWire=(rank,pack,enchant)=>rank&&pack===1&&enchant===1;
export function cloudGearEnchant(apiBase,token,slot,body,fetchImpl){
  const {action,uid,itemId,expectedSequence,expectedCheckpoint,accept,fieldCardSaveProtocol,mixedEnchantRoll}=body;
  const field=fieldCardSaveProtocol===1;
  return apiJson(apiBase,cloudSavePath(slot,2,true,true,field),{method:'POST',token,fetchImpl,
    body:{action,uid,itemId,expectedSequence,expectedCheckpoint,...(action==='settle'?{accept}:{}),...(action==='roll'&&mixedEnchantRoll===true?{mixedEnchantRoll:true}:{}),
      cardSaveProtocol:2,potionCarryProtocol:1,skillRankSaveProtocol:1,travelPackProtocol:1,gearEnchantProtocol:1,...(field?{fieldCardSaveProtocol}: {})}});
}
export function cloudSoloMvpAction(apiBase, token, kind, action, body, fetchImpl = null) {
  if(!/^[a-zA-Z]{1,32}$/.test(kind)||!['start','step','order','settle'].includes(action)) {
    throw new TypeError('Unknown solo MVP action.');
  }
  return apiJson(apiBase, '/solo-mvp/v1/'+kind+'/'+action, {method:'POST',token,body,fetchImpl});
}

// Keep no persisted session credential. A loaded or acknowledged compatible
// checkpoint advertises whether field/merchant acquisition may continue.
const armoryCheckpoints=new Map();
const armoryCheckpointKey=(apiBase,token,slot)=>JSON.stringify([apiBase,token,slot]);
export function hasCloudArmoryCheckpoint(apiBase,token,slot,checkpoint){
  return Number.isSafeInteger(checkpoint)&&checkpoint>0&&
    armoryCheckpoints.get(armoryCheckpointKey(apiBase,token,slot))===checkpoint;
}
function rememberArmoryCheckpoint(apiBase,token,slot,result){
  const key=armoryCheckpointKey(apiBase,token,slot);
  if(result?.armoryCheckpoint===true&&Number.isSafeInteger(result.checkpoint)&&result.checkpoint>0)
    armoryCheckpoints.set(key,result.checkpoint);
  else armoryCheckpoints.delete(key);
  return result;
}
export function cloudGetSave(apiBase, token, slot, fetchImpl, {checkpoint=false,cardSaveProtocol,potionCarryProtocol,skillRankSaveProtocol,travelPackProtocol,gearEnchantProtocol,fieldCardSaveProtocol}={}) {
  const query=new URLSearchParams();
  if(checkpoint)query.set('checkpoint','1');
  if(travelPackProtocol===1)query.set('travelPackProtocol','1');
  if([1,2].includes(cardSaveProtocol))query.set('cardSaveProtocol',String(cardSaveProtocol));
  if(cardSaveProtocol===2&&potionCarryProtocol===1)query.set('potionCarryProtocol','1');
  const rank=skillRankWire(cardSaveProtocol,potionCarryProtocol,skillRankSaveProtocol);
  if(rank)query.set('skillRankSaveProtocol','1');
  const enchant=enchantWire(rank,travelPackProtocol,gearEnchantProtocol);
  if(enchant)query.set('gearEnchantProtocol','1');
  const field=enchant&&fieldCardSaveProtocol===1;
  if(field)query.set('fieldCardSaveProtocol','1');
  return apiJson(apiBase, cloudSavePath(slot,cardSaveProtocol,rank,enchant,field)+(query.size?'?'+query:''), { token, fetchImpl })
    .then(result=>checkpoint?rememberArmoryCheckpoint(apiBase,token,slot,result):result);
}

export async function cloudPutSave(apiBase, token, slot, envelope, fetchImpl, {codec,expectedCheckpoint,cardSaveProtocol,potionCarryProtocol,skillRankSaveProtocol,travelPackProtocol,gearEnchantProtocol,fieldCardSaveProtocol,fieldClaimNonce,fieldClaimIssuedAt} = {}) {
  const rank=skillRankWire(cardSaveProtocol,potionCarryProtocol,skillRankSaveProtocol);
  const enchant=enchantWire(rank,travelPackProtocol,gearEnchantProtocol);
  const field=enchant&&fieldCardSaveProtocol===1;
  const put=body=>apiJson(apiBase,cloudSavePath(slot,cardSaveProtocol,rank,enchant,field),{method:'PUT',token,body:{...body,...(expectedCheckpoint===undefined?{}:{expectedCheckpoint}),...([1,2].includes(cardSaveProtocol)?{cardSaveProtocol}:{}),...(cardSaveProtocol===2&&potionCarryProtocol===1?{potionCarryProtocol}:{}),...(rank?{skillRankSaveProtocol}:{}),...(travelPackProtocol===1?{travelPackProtocol}:{}),...(enchant?{gearEnchantProtocol}: {}),...(field?{fieldCardSaveProtocol,...(fieldClaimNonce?{fieldClaimNonce,fieldClaimIssuedAt}:{})}: {})},fetchImpl}).then(result=>rememberArmoryCheckpoint(apiBase,token,slot,result));
  if(codec===GZIP_SAVE_CODEC){
    const encoded=await encodeCloudEnvelope(envelope);
    if(encoded){
      try{return await put(encoded);}
      catch(error){
        // Unsupported encoding is rejected before any write. Never retry a
        // timed-out or otherwise uncertain compressed write as a plain one.
        if(error.status!==415)throw error;
      }
    }
  }
  return put({envelope});
}

export function cloudDeleteSave(apiBase, token, slot, fetchImpl, {cardSaveProtocol,expectedCheckpoint,potionCarryProtocol,skillRankSaveProtocol,travelPackProtocol}={}) {
  const rank=skillRankWire(cardSaveProtocol,potionCarryProtocol,skillRankSaveProtocol);
  const body=[1,2].includes(cardSaveProtocol)?{cardSaveProtocol,expectedCheckpoint,...(cardSaveProtocol===2&&potionCarryProtocol===1?{potionCarryProtocol}:{}),...(rank?{skillRankSaveProtocol}:{}),...(travelPackProtocol===1?{travelPackProtocol}:{})}:undefined;
  return apiJson(apiBase, cloudSavePath(slot,cardSaveProtocol,rank), { method: 'DELETE', token, body, fetchImpl });
}

// Probe whether a Worker is actually deployed at apiBase.
export async function probeApi(apiBase, fetchImpl) {
  try {
    const data = await apiJson(apiBase, '/health', { fetchImpl });
    return data?.ok === true;
  } catch { return false; }
}
