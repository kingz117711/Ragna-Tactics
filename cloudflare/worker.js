import {towerPilotRpc} from './tower/pilot-rpc.js';
import {CATCH_UP_RANK_PREFIX,CATCH_UP_GEAR_PREFIX,CATCH_UP_FIELD_PREFIX,CATCH_UP_ENVELOPE_VERSION,JOB_CATCH_UP_READER,JOB_CATCH_UP_RELOAD,hasJobCatchUp} from '../src/job-catch-up-protocol.js';
import {validJobCatchUpState} from '../src/job-catch-up.js';
import {SKILL_REFUND_READER,SKILL_REFUND_RELOAD,hasSkillRefund,validSkillRefund} from '../src/skill-refund.js';
import {hasArmoryCheckpointPermit,issueArmoryCheckpointPermit} from './armory-checkpoint.js';
import {ARMORY_READER_PARAM,ARMORY_RELOAD,armoryAcquisitionEnabled,needsArmoryReader,preservesPausedArmory,validArmoryIds} from '../src/armory-save-admission.js';
import {validFieldNonce,fieldReceipts,appendFieldReceipt,FIELD_CLAIM_WINDOW_MS} from '../src/field-card-recovery.js';
import {preservesStagedFieldLedger,claimStagedFieldCards} from '../src/field-card-earnings.js';
import {saveNeedsFieldCardReader,preservesStagedFieldSupply} from '../src/field-card-reader-guard.js';
import {FIELD_CARD_ROW_PREFIX,hasFieldCardPrefix} from '../src/field-card-save-generation.js';
import {fieldEnchantLedger,preservesFieldEnchantLedger} from '../src/field-enchant-dust.js';
import {GEAR_ITEMS} from '../src/data.js';
import {enchantOptions,forgeDraws,MIXED_ENCHANT_READER,MIXED_ENCHANT_RELOAD,needsMixedEnchantReader} from '../src/gear-enchant-rules.js';
import {needsForgeGearReader,forgeGearCatalogEnabled,forgePilotOwner,preservesPausedForgeGear} from '../src/forge-gear-catalog.js';
import {GEAR_ENCHANT_ROW_PREFIX,hasGearEnchantPrefix,protectedGearEnchantState,sameProtectedGearEnchantState} from '../src/gear-enchant-save.js';
import {commitGearEnchant} from './gear-enchant-commit.js';
import {SKILL_RANK_ROW_PREFIX,SKILL_RANK_SAVE_PROTOCOL,hasSkillRankPrefix,needsExpandedSkillReader,validExpandedSkillShape} from '../src/skill-rank-save-protocol.js';
import {POTION_CARRY_PREFIX,POTION_CARRY_PROTOCOL,hasPotionCarryPrefix,potionCarryShape} from '../src/potion-carry-protocol.js';
import {TRAVEL_PACK_PROTOCOL,validTravelPack} from '../src/travel-supplies.js';
import {TAVERN_ROW_PREFIX,TAVERN_SAVE_PROTOCOL,TAVERN_RELOAD,ownedRoster,unwrapTavernRow,tavernRowMarker,hasTavernPrefix,hasTavernState,validTavernSaveState} from '../src/tavern-save-protocol.js';
import {soloMvpAvailable,soloStartEnd} from './solo-mvp/encounter.js';
import { MVP_CATALOG_PROTOCOL, needsMvpCatalog, preservesReservedMvpSupply } from '../src/mvp-catalog-protocol.js';
import {ownerLoginMetadataEnabled,recordOwnerLoginMetadata} from './owner-login-metadata.js';
import {OWNER_MONITOR_PATH,OWNER_DETAIL_PATH,ownerMonitorAllowed,ownerMonitorRoute} from './owner-monitor.js';
import { friendsBroadcastAllowed, friendsBroadcastRoute, purgeExpiredFriendsBroadcasts } from './friends-broadcast.js';
import { CARD_SAVE_PROTOCOL, hasProtectedCardProgress } from '../src/card-save-protocol.js';
import { accountGuildRoute } from './account-guilds.js';
import { guildPilotAccess } from './guild-access.js';
import { guildChatRoute } from './guild-chat.js';
import { accountSocialAllowed, accountSocialRoute, purgeExpiredWhispers } from './account-social.js';
import { purgeExpiredWorldMessages, worldChatRoute } from './world-chat.js';
// Ragna Tactics account + cloud-save API (Cloudflare Worker + D1).
//
// Deploy with:  wrangler d1 create ragna-tactics-db   (once)
//               wrangler d1 execute ragna-tactics-db --file=schema.sql
//               wrangler d1 execute ragna-tactics-db --file=registration.sql
//               wrangler deploy
// See docs/CLOUDFLARE.md for the full setup.
//
// Security notes:
//  - Passwords are PBKDF2-HMAC-SHA256 (100k iterations, 16-byte salt),
//    never stored or logged in plaintext.
//  - Sessions are random 32-byte bearer tokens with a 30-day expiry,
//    stored hashed-at-rest is NOT done here — tokens are opaque secrets
//    in D1; treat D1 access like a credential.
//  - Registration addresses are unverified and private in D1. They never
//    appear in account/session responses and are not sent to an email service.
//  - Cloud saves are per-account storage, NOT authoritative anti-cheat.
//    A client can still edit its own save envelope. Do not trust cloud
//    saves for leaderboards, trading or multiplayer economy — that
//    needs server-side simulation (see docs/ARCHITECTURE.md).
//  - This Worker validates shape/size/ownership only. Game-rule
//    validation stays in the client's persistence layer.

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

export const MAX_SLOTS = 3; // Legacy account compatibility.
export const MAX_ENVELOPE_BYTES = 2_000_000;
const GZIP_SAVE_CODEC='gzip-v1';
const GZIP_ROW_PREFIX='rt-gzip-v1:';
const TAVERN_ROW_SQL=`substr(envelope,1,${TAVERN_ROW_PREFIX.length})='${TAVERN_ROW_PREFIX}'`;
const INNER_ROW_SQL=`(CASE WHEN ${TAVERN_ROW_SQL} THEN substr(envelope,${TAVERN_ROW_PREFIX.length+1}) ELSE envelope END)`;
const CARD_ROW_FAMILY='rt-card-v';
const CARD_ROW_PREFIX= CARD_ROW_FAMILY+CARD_SAVE_PROTOCOL+':';
// Every card-row generation is protected in the write statement. A v1
// client or Worker must not claim support for or overwrite a future prefix.
const CARD_ROW_SQL = `substr(envelope,1,${CARD_ROW_FAMILY.length})='${CARD_ROW_FAMILY}'`;
const CATALOG_PREFIX=CARD_ROW_FAMILY+MVP_CATALOG_PROTOCOL+':';
const CARRY_ROW_SQL=`substr(${INNER_ROW_SQL},1,${POTION_CARRY_PREFIX.length})='${POTION_CARRY_PREFIX}'`;
const SKILL_RANK_ROW_SQL=`substr(${INNER_ROW_SQL},1,${SKILL_RANK_ROW_PREFIX.length}) IN ('${SKILL_RANK_ROW_PREFIX}','${CATCH_UP_RANK_PREFIX}')`;
const CATCH_UP_PREFIXES=new Set([CATCH_UP_RANK_PREFIX,CATCH_UP_GEAR_PREFIX,CATCH_UP_FIELD_PREFIX]);
const rowUsesCatchUp=value=>typeof value==='string'&&CATCH_UP_PREFIXES.has(unwrapTavernRow(value).slice(0,CATCH_UP_RANK_PREFIX.length));
const CATCH_UP_ROW_SQL=`substr(${INNER_ROW_SQL},1,${CATCH_UP_RANK_PREFIX.length}) IN ('${CATCH_UP_RANK_PREFIX}','${CATCH_UP_GEAR_PREFIX}','${CATCH_UP_FIELD_PREFIX}')`;
const CATCH_UP_HELD='Earlier-job training is not available for new cloud saves yet.';
const SKILL_RANK_RELOAD='Reload with the latest game before syncing new skills or footwear rolls.';
const CARRY_RELOAD='Reload with the latest game before syncing expanded potion supplies.';
const ENCHANT_ROW_SQL=`substr(${INNER_ROW_SQL},1,${GEAR_ENCHANT_ROW_PREFIX.length}) IN ('${GEAR_ENCHANT_ROW_PREFIX}','${CATCH_UP_GEAR_PREFIX}')`;
const ENCHANT_RELOAD='Reload with the latest game before syncing Forge equipment and enchants.';
const enchantCost=(env,user)=>{
  const n=Number(env.GEAR_ENCHANT_DUST_COST);
  return env.GEAR_ENCHANT_PILOT==='1'&&forgePilotOwner(env,user)&&Number.isSafeInteger(n)&&n>0?n:0;
};
const fieldEnchantEnabled=(env,user)=>env.GEAR_ENCHANT_FIELD_DUST==='1'&&Boolean(enchantCost(env,user));
function forgeRoll(cost,itemId,mixed){
  if(!Object.hasOwn(GEAR_ITEMS,itemId))return null;
  const random=Array.from(crypto.getRandomValues(new Uint32Array(9)),n=>n/2**32);
  const item=GEAR_ITEMS[itemId];
  // A paused or legacy request still earns the old readable roll.
  const draws=mixed?forgeDraws(item,random):{
    normalIds:enchantOptions(item).map(o=>o.id),normalDraws:random.slice(3,6),
    gateDraw:random[6],pickDraw:random[7],rankDraw:random[8]
  };
  return draws?{cost,draws}:null;
}
const CATALOG_ROW_SQL=`substr(${INNER_ROW_SQL},1,${CATALOG_PREFIX.length})='${CATALOG_PREFIX}'`;
export const TRAVEL_PACK_PREFIX='rt-card-v5:';
const TRAVEL_ROW_SQL=`substr(${INNER_ROW_SQL},1,${TRAVEL_PACK_PREFIX.length})='${TRAVEL_PACK_PREFIX}'`;
const travelRow=raw=>unwrapTavernRow(raw).startsWith(TRAVEL_PACK_PREFIX);
const catalogRow=raw=>unwrapTavernRow(raw).startsWith(CATALOG_PREFIX);
const catalogAllowed=env=>env.MVP_CARD_CATALOG_V2==='1'; // Default off.
// Enable the reader first. Public awards use the normal cloud checkpoint
// cadence and cannot be activated by a client preference or user role.
const publicFieldAwardsEnabled=env=>env.FIELD_CARD_PUBLIC_DROPS==='1'&&env.FIELD_CARD_READER_V1==='1'&&
  catalogAllowed(env)&&env.POTION_CARRY_V1==='1'&&env.SKILL_RANK_SAVE_V1==='1'&&env.SOLO_MVP_CLIENT==='1';
const stagedAwardsAllowed=(env,user,slot)=>slot===1&&(publicFieldAwardsEnabled(env)||(
  env.FIELD_CARD_AWARD_PROOF==='1'&&/^[1-9]\d{0,14}$/.test(env.FIELD_CARD_AWARD_PROOF_ACCOUNT??'')&&
  Number(env.FIELD_CARD_AWARD_PROOF_ACCOUNT)===user.id));
const stagedFieldDraw=()=>{
  const draws=new Uint32Array(128);let cursor=draws.length;
  return ()=>{if(cursor===draws.length){crypto.getRandomValues(draws);cursor=0;}return draws[cursor++]/0x100000000;};
};

const catalogCapability=(env,url)=>catalogAllowed(env)&&url.searchParams.get('cardSaveProtocol')===String(MVP_CATALOG_PROTOCOL)?{cardSaveProtocol:MVP_CATALOG_PROTOCOL,cardSaveRouteProtocol:2}:{};
const CARD_V1_ROW_SQL = `substr(${INNER_ROW_SQL},1,${CARD_ROW_PREFIX.length})='${CARD_ROW_PREFIX}'`;
const cardRow = raw => unwrapTavernRow(raw).startsWith(CARD_ROW_FAMILY);
const currentCardRow = raw => unwrapTavernRow(raw).startsWith(CARD_ROW_PREFIX);
const unsupportedCardRequest = input => input!==null&&typeof input==='object'&&Object.hasOwn(input,'cardSaveProtocol')&&input.cardSaveProtocol!==CARD_SAVE_PROTOCOL;
const cardProtocolOn = input => input?.cardSaveProtocol === CARD_SAVE_PROTOCOL;
const cardProtocolRequested = url => url.searchParams.get('cardSaveProtocol')===String(CARD_SAVE_PROTOCOL);
const changedRows = result => result?.meta?.changes ?? result?.changes;
const CARD_RELOAD = 'Reload with the latest game before syncing ranked cards, deposits, or decks.';

// Codec opt-in is deliberately fail-closed and bound to the authenticated,
// non-reusable D1 account ID (not a name, token, header, or request body).
const allowsCompressedWrites=(env,user)=>{
  if (env.SAVE_COMPRESSION!==GZIP_SAVE_CODEC || typeof DecompressionStream!=='function') return false;
  const pilot=env.SAVE_COMPRESSION_PILOT_USER_ID, rollout=env.SAVE_COMPRESSION_ROLLOUT;
  // Promotion is a distinct, explicit choice. Contradictory configuration
  // must not expose the codec to everyone while a pilot is still configured.
  if (rollout==='public') return pilot===undefined || pilot==='';
  if (rollout!==undefined && rollout!=='' && rollout!=='pilot') return false;
  return typeof pilot==='string' && /^[1-9][0-9]*$/.test(pilot) && Number.isSafeInteger(user?.id) &&
    String(user.id)===pilot;
};

// Only consume bounded text from a versioned compressed row or request.
// The write endpoint still authenticates and validates the unpacked envelope.
async function decodeSaveData(data) {
  if(typeof data!=='string'||data.length<12||data.length%4!==0||
     data.length>Math.ceil(MAX_ENVELOPE_BYTES/3)*4||
     !/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw new TypeError('Invalid save encoding.');
  const binary=atob(data), bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const utf8=new TextDecoder('utf-8',{fatal:true});
  let length=0;const parts=[];
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      length+=value.byteLength;
      if(length>MAX_ENVELOPE_BYTES){await reader.cancel();throw new RangeError('Save is too large.');}
      parts.push(utf8.decode(value,{stream:true}));
    }
    return parts.join('')+utf8.decode();
  }finally{reader.releaseLock();}
}

export async function readStoredEnvelope(raw){
  raw=unwrapTavernRow(raw);
  if(hasFieldCardPrefix(raw))raw=raw.slice(FIELD_CARD_ROW_PREFIX.length);
  if(hasGearEnchantPrefix(raw))raw=raw.slice(GEAR_ENCHANT_ROW_PREFIX.length);
  else if(hasSkillRankPrefix(raw))raw=raw.slice(SKILL_RANK_ROW_PREFIX.length);
  else if(travelRow(raw))raw=raw.slice(TRAVEL_PACK_PREFIX.length);
  else if(hasPotionCarryPrefix(raw))raw=raw.slice(POTION_CARRY_PREFIX.length);
  if(catalogRow(raw))raw=raw.slice(CATALOG_PREFIX.length);
  if(currentCardRow(raw))raw=raw.slice(CARD_ROW_PREFIX.length);
  if(raw.startsWith(GZIP_ROW_PREFIX))return JSON.parse(await decodeSaveData(raw.slice(GZIP_ROW_PREFIX.length)));
  return JSON.parse(raw);
}

async function readStoredMonitorEnvelope(raw) {
  raw=unwrapTavernRow(raw);
  if(typeof raw!=='string'||raw.length>MAX_ENVELOPE_BYTES+CARD_ROW_PREFIX.length||
     (cardRow(raw)&&!currentCardRow(raw)&&!catalogRow(raw)&&!hasPotionCarryPrefix(raw)&&!hasSkillRankPrefix(raw)&&!travelRow(raw)&&!hasGearEnchantPrefix(raw)&&!hasFieldCardPrefix(raw)))throw new RangeError('Unsupported save.');
  const payload=hasFieldCardPrefix(raw)?raw.slice(FIELD_CARD_ROW_PREFIX.length):hasGearEnchantPrefix(raw)?raw.slice(GEAR_ENCHANT_ROW_PREFIX.length):hasSkillRankPrefix(raw)?raw.slice(SKILL_RANK_ROW_PREFIX.length):travelRow(raw)?raw.slice(TRAVEL_PACK_PREFIX.length):hasPotionCarryPrefix(raw)?raw.slice(POTION_CARRY_PREFIX.length):catalogRow(raw)?raw.slice(CATALOG_PREFIX.length):currentCardRow(raw)?raw.slice(CARD_ROW_PREFIX.length):raw;
  if(!payload.startsWith(GZIP_ROW_PREFIX)&&new TextEncoder().encode(payload).byteLength>MAX_ENVELOPE_BYTES)
    throw new RangeError('Unsupported save.');
  return readStoredEnvelope(hasFieldCardPrefix(raw)?raw.slice(FIELD_CARD_ROW_PREFIX.length):raw);
}

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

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

function isMissingRegistrationSchema(error) {
  return /no such table:\s*(?:main\.)?user_registration\b/i.test(String(error?.message || error));
}

async function isSingleSaveAccount(db, userId) {
  try {
    const row = await db.prepare('SELECT user_id FROM user_registration WHERE user_id = ?').bind(userId).first();
    return Boolean(row);
  } catch (error) {
    // A Worker deployed against the old schema still serves legacy accounts.
    // Register fails closed until the additive table exists.
    if (isMissingRegistrationSchema(error)) return false;
    throw error;
  }
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_ENVELOPE_BYTES + 4096) throw new Error('Request too large.');
  return text ? JSON.parse(text) : {};
}

export default {
  async scheduled(_event, env) {
    if (!env.DB) return;
    const cleanups = [];
    if (env.WORLD_CHAT_RETENTION === '1') cleanups.push(purgeExpiredWorldMessages(env.DB));
    if (env.ACCOUNT_SOCIAL_RETENTION === '1') {
      cleanups.push(purgeExpiredWhispers(env.DB));
      if(env.ACCOUNT_FRIENDS_BROADCAST_ENABLED==='1')cleanups.push(purgeExpiredFriendsBroadcasts(env.DB));
    }
    await Promise.all(cleanups);
  },
  async fetch(request, env) {
    const monitorUrl = new URL(request.url);
    const monitorPath=monitorUrl.pathname.replace(/\/+$/, '');
    if(monitorPath===OWNER_MONITOR_PATH||monitorPath===OWNER_DETAIL_PATH)
      return await ownerMonitorRoute({request,url:monitorUrl,env,db:env.DB,json,detail:monitorPath===OWNER_DETAIL_PATH,
        decode:readStoredMonitorEnvelope,saveVersion:1,maxLevel:150,
        resolveUser:()=>userForToken(env.DB,bearerToken(request)),
      });
    const headers = corsHeaders(request, env);
    const armoryReader=new URL(request.url).searchParams.get(ARMORY_READER_PARAM)==='1';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const db = env.DB;
    if (!db) return json({ error: 'Account database is not configured. See docs/CLOUDFLARE.md.' }, 503, headers);
    const url = new URL(request.url);
    const skillRefundReader=url.searchParams.get(SKILL_REFUND_READER)==='1';
    const catchUpReader=url.searchParams.get(JOB_CATCH_UP_READER)==='1';
    const admitNewCatchUp=env.JOB_CATCH_UP_V1==='1';
    const mixedEnchantReader=url.searchParams.get(MIXED_ENCHANT_READER)==='1';
    const mixedEnchantRolls=mixedEnchantReader&&env.GEAR_ENCHANT_MIXED_V1==='1';
    const path = url.pathname.replace(/\/+$/, '') || '/';

    try {
      if (path.startsWith('/tower-pilot/')) {
        const response=await towerPilotRpc(request,env,r=>userForToken(db,bearerToken(r)));
        const routedHeaders=new Headers(response.headers);
        for(const [key,value] of Object.entries(headers))routedHeaders.set(key,value);
        return new Response(response.body,{status:response.status,headers:routedHeaders});
      }
      if (path.startsWith('/solo-mvp/')) {
        const response=await soloStartEnd(request,env,r=>userForToken(db,bearerToken(r)));
        const routedHeaders=new Headers(response.headers);
        for(const [key,value] of Object.entries(headers))routedHeaders.set(key,value);
        return new Response(response.body,{status:response.status,headers:routedHeaders});
      }
      if (path === '/health' && request.method === 'GET') {
        return json({ok:true,saveCheckpointProtocol:1,...(catalogAllowed(env)&&url.searchParams.get('travelPackProtocol')===String(TRAVEL_PACK_PROTOCOL)?{travelPackProtocol:TRAVEL_PACK_PROTOCOL}:{}),...(soloMvpAvailable(env)?{soloMvpProtocol:1}:{}),...catalogCapability(env,url),...(cardProtocolRequested(url)?{cardSaveProtocol:CARD_SAVE_PROTOCOL,cardSaveRouteProtocol:1}:{})},200,{...headers,'Cache-Control':'no-store'});
      }

      if (path === '/world-chat' && env.WORLD_CHAT_ENABLED === '1') {
        const user = await userForToken(db, bearerToken(request));
        return await worldChatRoute({request, url, db, user, json, headers});
      }

      if (path === '/guild' || path === '/guild/chat') {
        const user = await userForToken(db, bearerToken(request));
        const {allowed,pilotUserIds} = guildPilotAccess(env,user);
        if (user && !allowed) return json({error:'Account guilds are not available.'},404,{...headers,'Cache-Control':'private, no-store'});
        return path === '/guild/chat'
          ? await guildChatRoute({request,db,user,json,headers})
          : await accountGuildRoute(request,db,user,json,headers,{pilotUserIds});
      }

      if (path === '/social/friends/chat') {
        const user=await userForToken(db,bearerToken(request));
        return await friendsBroadcastRoute({request,db,user,env,json,headers});
      }

      if (path === '/social/friends' || path === '/social/whispers') {
        const user = await userForToken(db, bearerToken(request));
        return await accountSocialRoute({request,url,db,user,json,headers,env});
      }

      if (path === '/auth/register' && request.method === 'POST') {
        const { username, password, email } = await readJson(request);
        const issue = validateUsername(username) || validatePassword(password) || validateEmail(email);
        if (issue) return json({ error: issue }, 400, headers);
        const name = username.trim();
        const [local, domain] = email.trim().split('@');
        const address = `${local}@${domain.toLowerCase()}`;
        const salt = randomHex(16);
        const hash = await hashPassword(password, salt);
        const token = randomHex(32);
        const now = Date.now();
        try {
          // D1 batches are transactional. Never leave behind an account without
          // its registration marker or expose an account until the write succeeds.
          await db.batch([
            db.prepare('INSERT INTO users (username, password_hash, salt, created_at) VALUES (?, ?, ?, ?)')
              .bind(name, hash, salt, now),
            db.prepare('INSERT INTO user_registration (user_id, email) SELECT id, ? FROM users WHERE username = ? COLLATE NOCASE')
              .bind(address, name),
            db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) SELECT ?, id, ?, ? FROM users WHERE username = ? COLLATE NOCASE')
              .bind(token, now, now + SESSION_TTL_MS, name),
          ]);
          return json({ username: name, token, isGm: false }, 201, headers);
        } catch (error) {
          if (/UNIQUE constraint failed:\s*(?:main\.)?users\.username\b/i.test(String(error?.message || error))) {
            return json({ error: 'That username is already taken.' }, 409, headers);
          }
          // Do not disclose SQL messages or a submitted address.
          return json({ error: 'Registration is temporarily unavailable. Please try again later.' }, 503, headers);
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
        if(ownerLoginMetadataEnabled(env))await recordOwnerLoginMetadata(db,user.id,Date.now());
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
        const singlePlayer = await isSingleSaveAccount(db, user.id);
        // Stop admitting new combats without taking away the reader needed
        // by an existing account whose slot has already been upgraded.
        const fieldRowSql=` OR substr(${INNER_ROW_SQL},1,${FIELD_CARD_ROW_PREFIX.length}) IN ('${FIELD_CARD_ROW_PREFIX}','${CATCH_UP_FIELD_PREFIX}')`;
        const catalogOn=catalogAllowed(env);
        const priorGenerations=catalogOn?`${CATALOG_ROW_SQL} OR ${CARRY_ROW_SQL} OR ${SKILL_RANK_ROW_SQL} OR ${TRAVEL_ROW_SQL} OR ${ENCHANT_ROW_SQL}`:'0';
        const upgraded = await db.prepare(
          `SELECT substr(${INNER_ROW_SQL},1,${SKILL_RANK_ROW_PREFIX.length}) AS generation FROM saves
           WHERE user_id=? AND slot=1 AND (${priorGenerations}${fieldRowSql})`
        ).bind(user.id).first();
        const fieldRow=hasFieldCardPrefix(upgraded?.generation);
        const v2Reader = fieldRow||catalogOn&&(env.SOLO_MVP_CLIENT==='1'||Boolean(upgraded));
        const enchantRow=hasGearEnchantPrefix(upgraded?.generation)||fieldRow;
        const rankRow=hasSkillRankPrefix(upgraded?.generation)||enchantRow;
        // Legacy slots still use the cumulative save reader, even though the
        // authoritative Solo MVP control surface remains tied to slot 1.
        const secondary=armoryReader&&catalogOn&&!singlePlayer?await db.prepare(
          `SELECT MAX(CASE WHEN ${CARRY_ROW_SQL} OR ${SKILL_RANK_ROW_SQL} OR ${ENCHANT_ROW_SQL} THEN 1 ELSE 0 END) AS carry,
             MAX(CASE WHEN ${SKILL_RANK_ROW_SQL} OR ${ENCHANT_ROW_SQL} THEN 1 ELSE 0 END) AS rank,
             MAX(CASE WHEN ${ENCHANT_ROW_SQL} THEN 1 ELSE 0 END) AS enchant,
             MAX(CASE WHEN ${CATCH_UP_ROW_SQL} THEN 1 ELSE 0 END) AS catchUp
           FROM saves WHERE user_id=? AND slot IN (2,3)`
        ).bind(user.id).first():null;
        const armoryTransport=armoryReader&&catalogOn&&(armoryAcquisitionEnabled(env)||Boolean(secondary?.carry));
        const carryRequested=url.searchParams.get('potionCarryProtocol')===String(POTION_CARRY_PROTOCOL);
        const carryReady=(v2Reader||armoryTransport)&&carryRequested&&(env.POTION_CARRY_V1==='1'||hasPotionCarryPrefix(upgraded?.generation)||rankRow||Boolean(secondary?.carry));
        const packReady=(catalogOn||fieldRow)&&url.searchParams.get('travelPackProtocol')===String(TRAVEL_PACK_PROTOCOL);
        const rankReady=carryReady&&packReady&&url.searchParams.get('skillRankSaveProtocol')===String(SKILL_RANK_SAVE_PROTOCOL)&&
          (env.SKILL_RANK_SAVE_V1==='1'||rankRow||Boolean(secondary?.rank));
        return json({ ...(skillRefundReader&&rankReady?{skillRefundReader:1}:{}), ...(catchUpReader&&rankReady&&(admitNewCatchUp||rowUsesCatchUp(upgraded?.generation)||Boolean(secondary?.catchUp))?{jobCatchUpReader:1}:{}), ...(rankReady&&stagedAwardsAllowed(env,user,1)&&url.searchParams.get('fieldCardSaveProtocol')==='1'?{fieldCardAwardsProof:true}:{}), ...(fieldRow&&rankReady&&url.searchParams.get('gearEnchantProtocol')==='1'&&url.searchParams.get('fieldCardSaveProtocol')==='1'?{fieldCardSaveProtocol:1}:{}), ...(rankReady&&url.searchParams.get('gearEnchantProtocol')==='1'&&(enchantRow||secondary?.enchant||stagedAwardsAllowed(env,user,1)||enchantCost(env,user)||forgeGearCatalogEnabled(env,user)||armoryReader&&armoryAcquisitionEnabled(env))?{gearEnchantProtocol:1,armoryGearCatalog:armoryReader&&armoryAcquisitionEnabled(env),forgeGearCatalog:forgeGearCatalogEnabled(env,user),gearEnchantCost:enchantCost(env,user)||null,fieldEnchantDust:fieldEnchantEnabled(env,user),gearEnchantPlainDrops:fieldEnchantEnabled(env,user)&&env.GEAR_ENCHANT_PLAIN_DROPS==='1'}:{}), ...(armoryTransport?{armorySaveTransport:1}:{}), ...(packReady?{travelPackProtocol:TRAVEL_PACK_PROTOCOL}:{}), ...(rankReady?{skillRankSaveProtocol:SKILL_RANK_SAVE_PROTOCOL}:{}), ...(carryReady?{potionCarryProtocol:POTION_CARRY_PROTOCOL}:{}), username: user.username, isGm: user.isGm === 1, saveCheckpointProtocol:1, ...(url.searchParams.get('tavernProtocol')==='1'?{tavernProtocol:TAVERN_SAVE_PROTOCOL}:{}), ...catalogCapability(env,url), ...(cardProtocolRequested(url)?{cardSaveProtocol:CARD_SAVE_PROTOCOL,cardSaveRouteProtocol:1}:{}), ...(v2Reader?{soloMvpSaveProtocol:2,...(env.SOLO_MVP_CLIENT==='1'&&soloMvpAvailable(env)?{soloMvpProtocol:1}:{})}:{}), ...(singlePlayer ? { singlePlayer } : {}), ...(allowsCompressedWrites(env,user) ? { saveCodec:GZIP_SAVE_CODEC } : {}), ...(env.WORLD_CHAT_ENABLED === '1' ? {worldChat:true} : {}), ...(env.SAVE_CONFLICT_GUARD === '1' ? {saveConflictGuard:true} : {}),
          ...(mixedEnchantRolls&&rankReady&&url.searchParams.get('gearEnchantProtocol')==='1'?{mixedEnchantRolls:true}:{}),
          ...(guildPilotAccess(env,user).allowed ? {accountGuilds:true} : {}),
          ...(accountSocialAllowed(env,user) ? {accountSocial:true} : {}),
          ...(ownerMonitorAllowed(env,user) ? {ownerMonitor:true} : {}),
          ...(friendsBroadcastAllowed(env,user) ? {friendsBroadcast:true} : {}),
        }, 200, {...headers,'Cache-Control':'private, no-store'});
      }

      // Reading marked saves stays available when award admission is paused.
      const fieldCardReadMatch=path.match(/^\/save-protocol\/v5\/slots\/(\d+)$/);
      if(fieldCardReadMatch&&request.method==='GET'){
        const slot=parseSlot(fieldCardReadMatch[1]);
        const user=await userForToken(db,bearerToken(request));
        if(!user)return json({error:'Not signed in.'},401,headers);
        if(!slot||(slot!==1&&await isSingleSaveAccount(db,user.id)))return json({error:'Invalid slot.'},400,headers);
        const protocols={cardSaveProtocol:'2',potionCarryProtocol:'1',travelPackProtocol:'1',skillRankSaveProtocol:'1',gearEnchantProtocol:'1',fieldCardSaveProtocol:'1'};
        if(!Object.entries(protocols).every(([k,v])=>url.searchParams.get(k)===v))
          return json({error:'Reload the game to use this save reader.'},428,headers);
        const row=await db.prepare('SELECT envelope,saved_at AS savedAt,updated_at AS checkpoint FROM saves WHERE user_id=? AND slot=?').bind(user.id,slot).first();
        if(!row)return json({error:'No save in that slot.'},404,headers);
        const raw=row.envelope;
        if(!hasFieldCardPrefix(raw)&&!stagedAwardsAllowed(env,user,slot)&&(!catalogAllowed(env)||env.FIELD_CARD_READER_V1!=='1'))return json({error:'Field card reader is not enabled for new saves.'},428,headers);
        if(cardRow(raw)&&!hasFieldCardPrefix(raw)&&!hasGearEnchantPrefix(raw)&&!hasSkillRankPrefix(raw)&&!travelRow(raw)&&!hasPotionCarryPrefix(raw)&&!catalogRow(raw)&&!currentCardRow(raw))
          return json({error:'Unsupported save.'},428,headers);
        try{
          if(hasTavernPrefix(raw)&&url.searchParams.get('tavernProtocol')!=='1')
            return json({error:TAVERN_RELOAD},428,headers);
          const envelope=await readStoredEnvelope(raw);
          if(!armoryReader&&needsArmoryReader(envelope.state))return json({error:ARMORY_RELOAD},428,headers);
          if(!mixedEnchantReader&&needsMixedEnchantReader(envelope.state,GEAR_ITEMS))return json({error:MIXED_ENCHANT_RELOAD},428,headers);
          if(!skillRefundReader&&hasSkillRefund(envelope.state))return json({error:SKILL_REFUND_RELOAD},428,headers);
          if(!catchUpReader&&hasJobCatchUp(envelope.state))return json({error:JOB_CATCH_UP_RELOAD},428,headers);
          const armoryCheckpoint=armoryReader&&url.searchParams.get('checkpoint')==='1'?{armoryCheckpoint:await issueArmoryCheckpointPermit(env,user.id,slot,row.checkpoint,true)}:{};
          return json({envelope,savedAt:row.savedAt,checkpoint:row.checkpoint,catalogProtocol:2,...armoryCheckpoint},200,{...headers,'Cache-Control':'private, no-store'});
        }catch{return json({error:'Could not read this saved game. Your save has not been overwritten.'},500,headers);}
      }

      if (path === '/saves' && request.method === 'GET') {
        const user = await userForToken(db, bearerToken(request));
        if (!user) return json({ error: 'Not signed in.' }, 401, headers);
        const rows = await db.prepare('SELECT slot, saved_at AS savedAt, updated_at AS updatedAt FROM saves WHERE user_id = ? ORDER BY slot')
          .bind(user.id).all();
        const saves = {};
        const single = await isSingleSaveAccount(db, user.id);
        for (const row of rows.results || []) {
          if (!single || row.slot === 1) saves[row.slot] = { savedAt: row.savedAt, updatedAt: row.updatedAt };
        }
        return json({ saves }, 200, headers);
      }

      // A missing/rolled-back Worker must return 404 for protected requests,
      // not accept them as legacy writes with an ignored JSON capability.
      const cardSaveMatch=path.match(/^\/save-protocol\/v1\/slots\/(\d+)$/);
      const fieldCardWriteMatch=fieldCardReadMatch&&['PUT','POST'].includes(request.method)?fieldCardReadMatch:null;
      const enchantMatch=fieldCardWriteMatch||(catalogAllowed(env)?path.match(/^\/save-protocol\/v4\/slots\/(\d+)$/):null);
      const rankMatch=enchantMatch||(catalogAllowed(env)?path.match(/^\/save-protocol\/v3\/slots\/(\d+)$/):null);
      const catalogMatch=rankMatch||(catalogAllowed(env)?path.match(/^\/save-protocol\/v2\/slots\/(\d+)$/):null);
      const versionOkay=input=>catalogMatch?input?.cardSaveProtocol===MVP_CATALOG_PROTOCOL:!unsupportedCardRequest(input)&&Boolean(cardSaveMatch)===cardProtocolOn(input);
      const carryRequest=input=>Boolean(catalogMatch)&&input?.potionCarryProtocol===POTION_CARRY_PROTOCOL;
      const packRequest=input=>Boolean(catalogMatch)&&input?.travelPackProtocol===TRAVEL_PACK_PROTOCOL;
      const rankRequest=input=>Boolean(rankMatch)&&carryRequest(input)&&packRequest(input)&&input?.skillRankSaveProtocol===SKILL_RANK_SAVE_PROTOCOL;
      const enchantRequest=input=>Boolean(enchantMatch)&&rankRequest(input)&&input?.gearEnchantProtocol===1;
      const currentForRoute=(raw,carry,rank,pack)=>currentCardRow(raw)||Boolean(catalogMatch)&&(catalogRow(raw)||carry&&hasPotionCarryPrefix(raw)||rank&&hasSkillRankPrefix(raw)||pack&&travelRow(raw));
      const writableInnerSql=(carry,rank,pack)=>`(substr(${INNER_ROW_SQL},1,${CARD_ROW_FAMILY.length})!='${CARD_ROW_FAMILY}' OR ${CARD_V1_ROW_SQL}${catalogMatch?` OR ${CATALOG_ROW_SQL}${carry?' OR '+CARRY_ROW_SQL:''}${rank?' OR '+SKILL_RANK_ROW_SQL:''}${pack?' OR '+TRAVEL_ROW_SQL:''}`:''})`;
      const writeableRowSql=(carry,rank,pack,tavern)=>`(${writableInnerSql(carry,rank,pack)} AND (${tavern?'1':'NOT ('+TAVERN_ROW_SQL+')'}))`;
      const saveMatch=catalogMatch || cardSaveMatch || path.match(/^\/saves\/(\d+)$/);
      if (saveMatch) {
        const slot = parseSlot(saveMatch[1]);
        if (!slot) return json({ error: 'Slot must be 1–3.' }, 400, headers);
        const user = await userForToken(db, bearerToken(request));
        if (!user) return json({ error: 'Not signed in.' }, 401, headers);
        if (slot !== 1 && await isSingleSaveAccount(db, user.id)) {
          return json({ error: 'New accounts have one guild save.' }, 400, headers);
        }
        if(enchantMatch&&request.method==='POST'){
          if(slot!==1)return json({error:'Enchanting is only enabled for the main save.'},404,headers);
          const cost=enchantCost(env,user);
          const input=await readJson(request);
          const fieldReader=Boolean(fieldCardWriteMatch);
          if(fieldReader&&input?.fieldCardSaveProtocol!==1)return json({error:CARD_RELOAD},428,headers);
          const fields=['action','uid','itemId','expectedSequence','accept','expectedCheckpoint','cardSaveProtocol','potionCarryProtocol','travelPackProtocol','skillRankSaveProtocol','gearEnchantProtocol','mixedEnchantRoll'];
          if(fieldReader)fields.push('fieldCardSaveProtocol');
          const claim=input?.action==='claim-field';
          if(Object.hasOwn(input??{},'mixedEnchantRoll')&&(input.action!=='roll'||input.mixedEnchantRoll!==true||!mixedEnchantRolls))return json({error:MIXED_ENCHANT_RELOAD},428,headers);
          if(!enchantRequest(input)||Object.keys(input).some(k=>!fields.includes(k))||
            (!claim&&(!['roll','settle'].includes(input.action)||!Number.isSafeInteger(input.expectedSequence)))||
            (claim&&['uid','itemId','expectedSequence'].some(k=>Object.hasOwn(input,k)))||
            (input.action==='settle'?typeof input.accept!=='boolean':Object.hasOwn(input,'accept')))
            return json({error:'Invalid Forge request.'},400,headers);
          if((input.action==='roll'&&!cost)||(claim&&!fieldEnchantEnabled(env,user)))return json({error:'Paid enchanting is not enabled.'},404,headers);
          const result=await commitGearEnchant(db,{ownerId:user.id,slot,checkpoint:input.expectedCheckpoint,
            command:input,armoryReader,catchUpReader,mixedEnchantReader,readEnvelope:readStoredEnvelope,tavernReader:url.searchParams.get('tavernProtocol')==='1',fieldReader,allowFieldClaim:claim,quoteRoll:(_state,_uid,itemId)=>forgeRoll(cost,itemId,input.mixedEnchantRoll===true&&mixedEnchantRolls)});
          if(!result.ok)return json({error:result.status===409?'Cloud save changed. Reload the Forge before trying again.':'Enchant could not be saved. Dust was not spent.'},result.status,headers);
          return json(result,200,{...headers,'Cache-Control':'private, no-store'});
        }
        if (request.method === 'GET') {
          const row = await db.prepare('SELECT envelope, saved_at AS savedAt, updated_at AS checkpoint FROM saves WHERE user_id = ? AND slot = ?')
            .bind(user.id, slot).first();
          if (!row) return json({ error: 'No save in that slot.', ...(catalogMatch&&url.searchParams.get('cardSaveProtocol')===String(MVP_CATALOG_PROTOCOL)?{code:'CATALOG_EMPTY_SLOT'}:{}) }, 404, headers);
          const capable=catalogMatch?url.searchParams.get('cardSaveProtocol')===String(MVP_CATALOG_PROTOCOL):Boolean(cardSaveMatch)&&cardProtocolRequested(url);
          const carry=Boolean(catalogMatch)&&url.searchParams.get('potionCarryProtocol')===String(POTION_CARRY_PROTOCOL);
          const pack=Boolean(catalogMatch)&&capable&&url.searchParams.get('travelPackProtocol')===String(TRAVEL_PACK_PROTOCOL);
          const rank=Boolean(rankMatch)&&carry&&pack&&url.searchParams.get('skillRankSaveProtocol')===String(SKILL_RANK_SAVE_PROTOCOL);
          const enchant=Boolean(enchantMatch)&&rank&&capable&&url.searchParams.get('gearEnchantProtocol')==='1';
          if(hasTavernPrefix(row.envelope)&&url.searchParams.get('tavernProtocol')!=='1')
            return json({error:TAVERN_RELOAD},428,{...headers,'Cache-Control':'private, no-store'});
          if((enchantMatch||hasGearEnchantPrefix(row.envelope))&&!enchant)
            return json({error:ENCHANT_RELOAD},428,headers);
          if(hasSkillRankPrefix(row.envelope)&&!rank)return json({error:SKILL_RANK_RELOAD},428,{...headers,'Cache-Control':'private, no-store'});
          if(hasPotionCarryPrefix(row.envelope)&&!carry)return json({error:CARRY_RELOAD},428,{...headers,'Cache-Control':'private, no-store'});
          if((rankMatch&&!rank)||((catalogMatch||cardSaveMatch||url.searchParams.has('cardSaveProtocol'))&&!capable)||(cardRow(row.envelope)&&(!capable||!currentForRoute(row.envelope,carry,rank,pack)&&!(enchant&&hasGearEnchantPrefix(row.envelope)))))
            return json({error:CARD_RELOAD},428,{...headers,'Cache-Control':'private, no-store'});
          try{
            const envelope=await readStoredEnvelope(row.envelope);
            if(!armoryReader&&needsArmoryReader(envelope.state))return json({error:ARMORY_RELOAD},428,headers);
            if(!mixedEnchantReader&&needsMixedEnchantReader(envelope.state,GEAR_ITEMS))return json({error:MIXED_ENCHANT_RELOAD},428,headers);
          if(!skillRefundReader&&hasSkillRefund(envelope.state))return json({error:SKILL_REFUND_RELOAD},428,headers);
          if(!catchUpReader&&hasJobCatchUp(envelope.state))return json({error:JOB_CATCH_UP_RELOAD},428,headers);
            const armoryCheckpoint=armoryReader&&enchant&&url.searchParams.get('checkpoint')==='1'?{armoryCheckpoint:await issueArmoryCheckpointPermit(env,user.id,slot,row.checkpoint,true)}:{};
            return json({ envelope, savedAt: row.savedAt, ...armoryCheckpoint, ...(catalogMatch?{catalogProtocol:catalogRow(row.envelope)||hasPotionCarryPrefix(row.envelope)||hasSkillRankPrefix(row.envelope)||travelRow(row.envelope)||hasGearEnchantPrefix(row.envelope)?2:1}:{}), ...(url.searchParams.get('checkpoint')==='1' ? {checkpoint:row.checkpoint} : {}) }, 200, {...headers,'Cache-Control':'private, no-store'});}
          catch{return json({error:'Could not read this saved game. Your save has not been overwritten.'},500,headers);}
        }
        if (request.method === 'PUT') {
          const input = await readJson(request);
          if(fieldCardWriteMatch&&input?.fieldCardSaveProtocol!==1)return json({error:CARD_RELOAD},428,headers);
          if(!versionOkay(input)||rankMatch&&!rankRequest(input)||enchantMatch&&!enchantRequest(input))return json({error:CARD_RELOAD},428,headers);
          let envelope=input?.envelope, encoded=null;
          if(input?.codec!==undefined){
            if(!allowsCompressedWrites(env,user)||input.codec!==GZIP_SAVE_CODEC){
              return json({error:'Save encoding is not enabled.'},415,headers);
            }
            try{
              envelope=JSON.parse(await decodeSaveData(input.data));
              encoded=GZIP_ROW_PREFIX+input.data;
            }catch(error){
              return error instanceof RangeError
                ? json({error:'Save is too large.'},413,headers)
                : json({error:'Invalid compressed save.'},400,headers);
            }
          }
          if (!envelope || envelope.format !== 'ragna-tactics' || !envelope.state) {
            return json({ error: 'Invalid save envelope.' }, 400, headers);
          }
          if((saveNeedsFieldCardReader(envelope.state)||Object.hasOwn(envelope.state.milestones??{},'stagedFieldKills')||Object.hasOwn(envelope.state.inventory??{},'stagedFieldClaimed')||Object.hasOwn(envelope.state.inventory??{},'stagedFieldReceipt')||Object.hasOwn(envelope.state.inventory??{},'stagedFieldHistory'))&&!fieldCardWriteMatch)return json({error:CARD_RELOAD},428,headers);
          const catchUp=hasJobCatchUp(envelope.state);
          if(catchUp&&(!catchUpReader||!rankRequest(input)))return json({error:JOB_CATCH_UP_RELOAD},428,headers);
          if(catchUp&&!validJobCatchUpState({...envelope.state,characters:ownedRoster(envelope.state)}))return json({error:'Invalid earlier-job training.'},422,headers);
          const tavernReader=url.searchParams.get('tavernProtocol')==='1';
          const tavernState=hasTavernState(envelope.state);
          if(tavernState&&!tavernReader)return json({error:TAVERN_RELOAD},428,headers);
          if(!validTavernSaveState(envelope.state))return json({error:'Invalid Tavern roster.'},422,headers);
          // Reading a protected generation remains allowed. Opening one
          // while paused requires an explicit flag; with the flag off only
          // the exact existing CAS-marked slot may continue writing v2.
          if(!admitNewCatchUp&&(catchUp||envelope.version===CATCH_UP_ENVELOPE_VERSION)){
            if(!catchUp||!Number.isSafeInteger(input.expectedCheckpoint))
              return json({error:CATCH_UP_HELD},428,headers);
            const marked=await db.prepare(`SELECT 1 AS known FROM saves
              WHERE user_id=? AND slot=? AND updated_at=? AND (${CATCH_UP_ROW_SQL})`)
              .bind(user.id,slot,input.expectedCheckpoint).first();
            if(!marked)return json({error:CATCH_UP_HELD},428,headers);
          }
          const refunded=hasSkillRefund(envelope.state);
          if(refunded&&(!skillRefundReader||!rankRequest(input)))return json({error:SKILL_REFUND_RELOAD},428,headers);
          if(refunded&&!ownedRoster(envelope.state).every(validSkillRefund))return json({error:'Invalid refunded skill points.'},422,headers);
          // The row is marked, so legacy blind writes cannot overwrite it. A
          // cumulative but older reader also cannot replace an affected row.
          if((!skillRefundReader||!catchUpReader)&&rankRequest(input)&&Number.isSafeInteger(input.expectedCheckpoint)){
            const existing=await db.prepare('SELECT envelope FROM saves WHERE user_id=? AND slot=? AND updated_at=?')
              .bind(user.id,slot,input.expectedCheckpoint).first();
            if(existing){
              const saved=(await readStoredMonitorEnvelope(existing.envelope)).state;
              if(!skillRefundReader&&hasSkillRefund(saved))return json({error:SKILL_REFUND_RELOAD},428,headers);
              if(!catchUpReader&&hasJobCatchUp(saved))return json({error:JOB_CATCH_UP_RELOAD},428,headers);
            }
          }
          if(!mixedEnchantReader&&needsMixedEnchantReader(envelope.state,GEAR_ITEMS))return json({error:MIXED_ENCHANT_RELOAD},428,headers);
          const newArmory=needsArmoryReader(envelope.state);
          if(newArmory&&(!armoryReader||!enchantRequest(input)))return json({error:ARMORY_RELOAD},428,headers);
          if(newArmory&&!validArmoryIds(envelope.state,GEAR_ITEMS))return json({error:'Unknown Armory equipment.'},422,headers);
          const newGear=needsForgeGearReader(envelope.state);
          if(newGear&&!enchantRequest(input))return json({error:ENCHANT_RELOAD},428,headers);
          const nextEnchant=protectedGearEnchantState(envelope.state,GEAR_ITEMS);
          const fieldLedger=fieldEnchantLedger(envelope.state);
          const fieldData=Object.hasOwn(envelope.state.milestones??{},'fieldEnchantKills')||Object.hasOwn(envelope.state.inventory??{},'fieldEnchantClaimed');
          if(!fieldLedger)return json({error:'Invalid field Dust tally.'},422,headers);
          if(fieldData&&!enchantRequest(input))return json({error:ENCHANT_RELOAD},428,headers);

          if(!nextEnchant)return json({error:'Invalid Forge data.'},422,headers);
          if(nextEnchant.protected&&!enchantRequest(input))return json({error:ENCHANT_RELOAD},428,headers);
          const cardClient=Boolean(catalogMatch)||cardProtocolOn(input),carry=carryRequest(input),rank=rankRequest(input),pack=packRequest(input);
          const hasPack=ownedRoster(envelope.state).some(c=>c?.travelPack!==undefined);
          if(hasPack&&!pack)return json({error:'Reload with the latest game before syncing travel packs.'},428,headers);
          if(hasPack&&!ownedRoster(envelope.state).every(validTravelPack))return json({error:'A travel pack exceeds its item limit.'},422,headers);
          if(!validExpandedSkillShape(envelope.state))return json({error:'Invalid expanded skill rank or footwear roll.'},422,headers);
          const extraRanks=catchUp||refunded||needsExpandedSkillReader(envelope.state);
          if(extraRanks&&!rank)return json({error:SKILL_RANK_RELOAD},428,headers);
          const potionShape=potionCarryShape(envelope.state);
          if(carry&&!potionShape.valid)return json({error:'Invalid carried potion quantity.'},422,headers);
          const expanded=potionShape.valid&&(potionShape.needsUpgrade||carry&&potionShape.exceedsCombined);
          if(potionShape.valid&&potionShape.needsUpgrade&&!carry)return json({error:CARRY_RELOAD},428,headers);
          const future=needsMvpCatalog(envelope.state),hasCardProgress=hasProtectedCardProgress(envelope.state)||future;
          if(future&&!catalogMatch)return json({error:CARD_RELOAD},428,headers);
          if(hasCardProgress&&!cardClient)return json({error:CARD_RELOAD},428,headers);
          const raw=JSON.stringify(envelope);
          const bytes=new TextEncoder().encode(raw).byteLength;
          const fitsMarked=bytes+POTION_CARRY_PREFIX.length<=MAX_ENVELOPE_BYTES;
          if(bytes>MAX_ENVELOPE_BYTES||((hasCardProgress||expanded||extraRanks||hasPack)&&!fitsMarked))
            return json({error:'Save is too large.'},413,headers);
          const plain=encoded&&encoded.length<bytes ? encoded : raw;
          const protectedStorage=CARD_ROW_PREFIX+plain;

          const futureStorage=CATALOG_PREFIX+plain;
          const carryStorage=POTION_CARRY_PREFIX+plain;
          const rankStorage=(catchUp?CATCH_UP_RANK_PREFIX:SKILL_RANK_ROW_PREFIX)+plain;
          const packStorage=TRAVEL_PACK_PREFIX+plain;
          // A single marker advertises every capability the row needs.
          // Combining an expanded legacy-carry row with a travel pack also
          // requires the cumulative reader, even if no skill was changed.
          const needsCombined=extraRanks||(hasPack&&expanded);
          if(needsCombined&&!rank)return json({error:SKILL_RANK_RELOAD},428,headers);
          const stored=needsCombined?rankStorage:hasPack?packStorage:expanded?carryStorage:future?futureStorage:hasCardProgress?protectedStorage:plain;
          const fitsTavern=bytes+TAVERN_ROW_PREFIX.length+POTION_CARRY_PREFIX.length<=MAX_ENVELOPE_BYTES;
          if(tavernState&&!fitsTavern)return json({error:'Save is too large.'},413,headers);
          const now=Date.now();
          const needsRankAdmission=needsCombined&&env.SKILL_RANK_SAVE_V1!=='1';
          const needsCarryAdmission=expanded&&env.POTION_CARRY_V1!=='1';
          if(needsRankAdmission||needsCarryAdmission){
            const old=await db.prepare(`SELECT substr(${INNER_ROW_SQL},1,${SKILL_RANK_ROW_PREFIX.length}) AS generation
              FROM saves WHERE user_id=? AND slot=? AND updated_at=?`).bind(user.id,slot,input.expectedCheckpoint??0).first();
            if(needsRankAdmission&&!hasSkillRankPrefix(old?.generation)&&!hasGearEnchantPrefix(old?.generation)&&!(fieldCardWriteMatch&&hasFieldCardPrefix(old?.generation)))
              return json({error:'Expanded skill training is not enabled yet.'},428,headers);
            if(needsCarryAdmission&&!hasPotionCarryPrefix(old?.generation)&&!hasSkillRankPrefix(old?.generation)&&!hasGearEnchantPrefix(old?.generation)&&!(fieldCardWriteMatch&&hasFieldCardPrefix(old?.generation)))
              return json({error:'Expanded potion carry is not enabled yet.'},428,headers);
          }
          // Never remove explicit CAS or unconditional checkpoint reads from
          // the existing save protocol, even when the account flag is off.
          if(tavernState||cardClient||env.SAVE_CONFLICT_GUARD==='1'||Object.hasOwn(input,'expectedCheckpoint')){
            if(!Object.hasOwn(input,'expectedCheckpoint'))
              return json({error:'Reload the game before syncing your cloud save.'},428,headers);
            const expected=input.expectedCheckpoint;
            if(expected!==null&&(!Number.isSafeInteger(expected)||expected<=0))return json({error:'Invalid cloud checkpoint.'},400,headers);
            if(!Number.isSafeInteger(envelope.savedAt)||envelope.savedAt<=0)return json({error:'Invalid save timestamp.'},400,headers);
            // The cumulative reader allows ordinary saves to move enchanted
            // gear, but never to rewrite paid rolls, pity or the Dust balance.
            const armoryAck=async checkpoint=>armoryReader&&enchantMatch?{armoryCheckpoint:await issueArmoryCheckpointPermit(env,user.id,slot,checkpoint,true)}:{};
            if(enchantMatch){
              const source=expected===null?null:await db.prepare(
                'SELECT envelope FROM saves WHERE user_id=? AND slot=? AND updated_at=?'
              ).bind(user.id,slot,expected).first();
              if(expected!==null&&!source)return json({error:'Cloud checkpoint changed.'},409,headers);
              const fieldMarked=Boolean(fieldCardWriteMatch)&&hasFieldCardPrefix(source?.envelope);
              const fieldPilot=Boolean(fieldCardWriteMatch&&source)&&stagedAwardsAllowed(env,user,slot);
              const nonce=input.fieldClaimNonce;
              const issuedAt=input.fieldClaimIssuedAt;
              const claimDeadline=Number.isSafeInteger(issuedAt) ? issuedAt+FIELD_CLAIM_WINDOW_MS : 0;
              if(nonce!==undefined&&(!fieldPilot||!validFieldNonce(nonce)||!Number.isSafeInteger(claimDeadline)||
                claimDeadline<=now||issuedAt>now+5000))
                return json({error:'Invalid field card claim.'},422,headers);
              if(fieldCardWriteMatch&&!fieldMarked&&!fieldPilot)return json({error:'Field card rewards are not enabled.'},428,headers);
              const marked=hasGearEnchantPrefix(source?.envelope)||fieldMarked;
              // A stored-Tavern row may only be rewritten by a reader that
              // advertises the protocol; older clients would drop its guests.
              if(!tavernReader&&hasTavernPrefix(source?.envelope))return json({error:TAVERN_RELOAD},428,headers);
              if(nextEnchant.protected&&!marked)return json({error:'Forge progress requires a Forge transaction.'},422,headers);
              if(newGear&&!marked&&!forgeGearCatalogEnabled(env,user))return json({error:ENCHANT_RELOAD},428,headers);
              if(marked||fieldData||newGear||newArmory||fieldPilot){
                if(!source)return json({error:'Confirm a regular cloud checkpoint before collecting field Dust.'},428,headers);
                const prior=await readStoredEnvelope(source.envelope);
                if(!armoryReader&&needsArmoryReader(prior.state))return json({error:ARMORY_RELOAD},428,headers);
                if(!mixedEnchantReader&&needsMixedEnchantReader(prior.state,GEAR_ITEMS))return json({error:MIXED_ENCHANT_RELOAD},428,headers);
                if(newArmory&&!armoryAcquisitionEnabled(env)&&!preservesPausedArmory(prior.state,envelope.state)&&!await hasArmoryCheckpointPermit(db,user.id,slot,expected))return json({error:'Armory acquisition is paused. Reload the game.'},428,headers);
                if((fieldMarked||fieldPilot)&&(!fieldReceipts(envelope.state.inventory)||
                   JSON.stringify(fieldReceipts(prior.state.inventory))!==JSON.stringify(fieldReceipts(envelope.state.inventory))||
                   !preservesStagedFieldSupply(prior.state,envelope.state)||
                   !preservesStagedFieldLedger(prior.state,envelope.state,{allowProgress:fieldPilot&&validFieldNonce(nonce),observedSeconds:Math.max(0,(now-expected)/1000)})))
                  return json({error:'Field card rewards are not enabled.'},422,headers);
                if(newGear&&!forgeGearCatalogEnabled(env,user)&&!preservesPausedForgeGear(prior.state,envelope.state))
                  return json({error:'New Forge equipment is paused. Reload the game to continue.'},428,headers);
                if(!preservesFieldEnchantLedger(prior.state,envelope.state,{allowProgress:marked||fieldEnchantEnabled(env,user)}))
                  return json({error:'Field Dust progress did not match the previous checkpoint.'},422,headers);
                if(!sameProtectedGearEnchantState(protectedGearEnchantState(prior.state,GEAR_ITEMS),nextEnchant)||
                  !preservesReservedMvpSupply(prior.state,envelope.state))
                  return json({error:'A protected item or material changed. Reload the game before saving.'},422,headers);
                const claim=fieldPilot&&validFieldNonce(nonce)?claimStagedFieldCards(envelope.state,stagedFieldDraw()):null;
                if(fieldPilot&&!fieldMarked&&!claim)return json({error:"No new field card progress."},428,headers);
                const rowPrefix=tavernRowMarker(source?.envelope,envelope.state)+(fieldMarked||claim
                    ?(catchUp?CATCH_UP_FIELD_PREFIX:FIELD_CARD_ROW_PREFIX)
                    :(catchUp?CATCH_UP_GEAR_PREFIX:GEAR_ENCHANT_ROW_PREFIX));
                if(nonce!==undefined&&!claim)return json({error:'No pending field card claim.'},422,headers);
                if(claim&&!appendFieldReceipt(claim.state.inventory,{nonce,previousCheckpoint:expected,checkpoint:Math.max(now,expected+1)}))
                  return json({error:'Field card checkpoint could not be verified.'},422,headers);
                const output=claim?JSON.stringify({...envelope,state:claim.state}):plain;
                if(Math.max(bytes,new TextEncoder().encode(output).byteLength)+rowPrefix.length>MAX_ENVELOPE_BYTES)
                  return json({error:'Save is too large.'},413,headers);
                const written=await db.prepare(`UPDATE saves SET envelope=?,saved_at=?,updated_at=MAX(?,updated_at+1)
                  WHERE user_id=? AND slot=? AND updated_at=? AND envelope=?
                  AND (?=0 OR CAST(strftime('%s','now') AS INTEGER)*1000+1000<=?)
                  RETURNING updated_at AS checkpoint`)
                  .bind(rowPrefix+output,envelope.savedAt,now,user.id,slot,expected,source.envelope,claim?1:0,claimDeadline).first();
                if(!written)return json({error:'Cloud checkpoint changed.'},409,headers);
                return json({ok:true,savedAt:envelope.savedAt,checkpoint:written.checkpoint,...await armoryAck(written.checkpoint),...(claim?{fieldAwards:claim.awards,fieldKillsProcessed:claim.processed}:{})},200,headers);
              }
            }
            if(future){
              const source=expected===null?null:await db.prepare(
                'SELECT envelope FROM saves WHERE user_id=? AND slot=? AND updated_at=?'
              ).bind(user.id,slot,expected).first();
              if(expected!==null&&!source)return json({error:'Cloud checkpoint changed.'},409,headers);
              const prior=source?await readStoredEnvelope(source.envelope):null;
              if(!preservesReservedMvpSupply(prior?.state,envelope.state))
                return json({error:'Reserved MVP cards can only be earned through a verified encounter.'},422,headers);
            }
            let written;
            if(expected===null){
              written=await db.prepare(`INSERT INTO saves (user_id, slot, envelope, saved_at, updated_at) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(user_id, slot) DO NOTHING RETURNING updated_at AS checkpoint`).bind(user.id,slot,tavernRowMarker(null,envelope.state)+stored,envelope.savedAt,now).first();
            } else if(cardClient||tavernReader){
              // An unmarked save may use its full existing limit. Replacing a
              // marked row must leave room for the marker, checked atomically.
              written=await db.prepare(`UPDATE saves SET envelope=(CASE WHEN ${TAVERN_ROW_SQL} OR ?=1 THEN '${TAVERN_ROW_PREFIX}' ELSE '' END)||CASE WHEN ${SKILL_RANK_ROW_SQL} OR ?=1 OR (?=1 AND ${TRAVEL_ROW_SQL}) OR (?=1 AND ${CARRY_ROW_SQL}) THEN ? WHEN ${TRAVEL_ROW_SQL} OR ?=1 THEN ? WHEN ${CARRY_ROW_SQL} OR ?=1 THEN ? WHEN ${CATALOG_ROW_SQL} OR ?=1 THEN ? WHEN ${CARD_V1_ROW_SQL} THEN ? ELSE ? END, saved_at=?, updated_at=MAX(?,updated_at+1)
                WHERE user_id=? AND slot=? AND updated_at=? AND ${writeableRowSql(carry,rank,pack,tavernReader)} AND (?=1 OR NOT (${TAVERN_ROW_SQL})) AND (?=1 OR NOT ((?=1 AND ${TRAVEL_ROW_SQL}) OR (?=1 AND ${CARRY_ROW_SQL}))) AND (?=1 OR NOT (${CARD_ROW_SQL})) RETURNING updated_at AS checkpoint`)
                .bind(Number(tavernState),Number(needsCombined),Number(expanded),Number(hasPack),rankStorage,Number(hasPack),packStorage,Number(expanded),carryStorage,Number(future),futureStorage,protectedStorage,stored,envelope.savedAt,now,user.id,slot,expected,Number(fitsTavern),Number(rank&&env.SKILL_RANK_SAVE_V1==='1'),Number(expanded),Number(hasPack),Number(fitsMarked)).first();
              if(!written){
                const row=await db.prepare(`SELECT envelope FROM saves WHERE user_id=? AND slot=? AND updated_at=? AND (${CARD_ROW_SQL})`)
                  .bind(user.id,slot,expected).first();
                if(row&&hasTavernPrefix(row.envelope)&&!tavernReader)return json({error:TAVERN_RELOAD},428,headers);
                if(row&&cardRow(row.envelope)&&!currentForRoute(row.envelope,carry,rank,pack))return json({error:CARD_RELOAD},428,headers);
                if(row&&(expanded&&travelRow(row.envelope)||hasPack&&hasPotionCarryPrefix(row.envelope))&&(!rank||env.SKILL_RANK_SAVE_V1!=='1'))
                  return json({error:SKILL_RANK_RELOAD},428,headers);
                if(row&&(!fitsMarked||hasTavernPrefix(row.envelope)&&!fitsTavern))return json({error:'Save is too large.'},413,headers);
              }
            } else {
              written=await db.prepare(`UPDATE saves SET envelope=?, saved_at=?, updated_at=MAX(?,updated_at+1)
                WHERE user_id=? AND slot=? AND updated_at=? AND NOT (${CARD_ROW_SQL}) RETURNING updated_at AS checkpoint`)
                .bind(stored,envelope.savedAt,now,user.id,slot,expected).first();
            }
            if(!written&&!tavernReader&&expected!==null){
              const existing=await db.prepare('SELECT envelope FROM saves WHERE user_id=? AND slot=? AND updated_at=?')
                .bind(user.id,slot,expected).first();
              if(hasTavernPrefix(existing?.envelope))return json({error:TAVERN_RELOAD},428,headers);
            }
            if(!written)return json({error:'Cloud save changed on another device or needs the latest game. Your local save is untouched.'},409,headers);
            return json({ok:true,savedAt:envelope.savedAt,checkpoint:written.checkpoint,...await armoryAck(written.checkpoint)},200,headers);
          }
          // Legacy blind writes continue only until the slot becomes marked.
          const savedAt=envelope.savedAt || now;
          const written=await db.prepare(`INSERT INTO saves (user_id, slot, envelope, saved_at, updated_at) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(user_id, slot) DO UPDATE SET envelope=excluded.envelope, saved_at=excluded.saved_at, updated_at=MAX(excluded.updated_at,saves.updated_at+1)
            WHERE NOT (${CARD_ROW_SQL})`).bind(user.id,slot,stored,savedAt,now).run();
          const changes=changedRows(written);
          if(changes===0)return json({error:CARD_RELOAD},428,headers);
          if(changes===undefined) {
            // An adapter without change metadata cannot claim success unless
            // the exact unmarked body was stored.
            const row=await db.prepare('SELECT envelope FROM saves WHERE user_id=? AND slot=?').bind(user.id,slot).first();
            if(row?.envelope!==stored)return json({error:CARD_RELOAD},428,headers);
          }
          return json({ok:true,savedAt},200,headers);
        }
        if (request.method === 'DELETE') {
          const input=await readJson(request);
          if(!versionOkay(input)||rankMatch&&!rankRequest(input)||enchantMatch&&!enchantRequest(input))return json({error:CARD_RELOAD},428,headers);
          if(catalogMatch||cardProtocolOn(input)||url.searchParams.get('tavernProtocol')==='1'){
            const carry=carryRequest(input),rank=rankRequest(input),pack=packRequest(input);
            const tavernReader=url.searchParams.get('tavernProtocol')==='1';
            const expected=input.expectedCheckpoint;
            if(!Number.isSafeInteger(expected)||expected<=0)return json({error:'Invalid cloud checkpoint.'},400,headers);
            if(!tavernReader){
              const existing=await db.prepare('SELECT envelope FROM saves WHERE user_id=? AND slot=? AND updated_at=?').bind(user.id,slot,expected).first();
              if(existing&&hasTavernPrefix(existing.envelope))return json({error:TAVERN_RELOAD},428,headers);
            }
            if(!mixedEnchantReader||(!skillRefundReader||!catchUpReader)&&rank){
              const existing=await db.prepare('SELECT envelope FROM saves WHERE user_id=? AND slot=? AND updated_at=?')
                .bind(user.id,slot,expected).first();
              if(existing){
                const saved=(await readStoredMonitorEnvelope(existing.envelope)).state;
                if(!mixedEnchantReader&&needsMixedEnchantReader(saved,GEAR_ITEMS))return json({error:MIXED_ENCHANT_RELOAD},428,headers);
                if(rank&&!skillRefundReader&&hasSkillRefund(saved))return json({error:SKILL_REFUND_RELOAD},428,headers);
                if(rank&&!catchUpReader&&hasJobCatchUp(saved))return json({error:JOB_CATCH_UP_RELOAD},428,headers);
              }
            }
            const deleted=await db.prepare(`DELETE FROM saves WHERE user_id=? AND slot=? AND updated_at=? AND ${writeableRowSql(carry,rank,pack,tavernReader)} RETURNING slot`)
              .bind(user.id,slot,expected).first();
            if(!deleted){
              const row=await db.prepare(`SELECT envelope FROM saves WHERE user_id=? AND slot=? AND updated_at=? AND (${CARD_ROW_SQL})`)
                .bind(user.id,slot,expected).first();
              if(row&&hasTavernPrefix(row.envelope)&&!tavernReader)return json({error:TAVERN_RELOAD},428,headers);
                if(row&&cardRow(row.envelope)&&!currentForRoute(row.envelope,carry,rank,pack))return json({error:CARD_RELOAD},428,headers);
              return json({error:'Cloud save changed on another device. No save was removed.'},409,headers);
            }
          } else {
            const deleted=await db.prepare(`DELETE FROM saves WHERE user_id=? AND slot=? AND NOT (${CARD_ROW_SQL})`)
              .bind(user.id,slot).run();
            if(!changedRows(deleted)&&await db.prepare('SELECT slot FROM saves WHERE user_id=? AND slot=?').bind(user.id,slot).first())
              return json({error:CARD_RELOAD},428,headers);
          }
          return json({ok:true},200,headers);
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

