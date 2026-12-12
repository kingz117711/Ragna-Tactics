import {effectiveCardSaveKeys} from './card-save-namespace.js';
// Older accounts may have several saved guilds. The new one-player flow
// resumes their latest cloud save (or latest local save when no cloud save
// exists) and leaves the other guilds untouched. Old records are not merged.
import {savedProgressKey} from './cloud-save-progress.js';
import { protectedBackup, MAX_GUILD_SLOTS, saveKeysFor, decodeSave, isSaveStorageQuotaError } from './persistence.js';

export function saveEnvelopeTime(raw) {
  try {
    const save = JSON.parse(raw);
    return save?.format === 'ragna-tactics' && save?.state && Number.isFinite(save.savedAt)
      ? save.savedAt : -1;
  } catch { return -1; }
}

export function pickPlayerSave(storage, profileId, cloudSaves, preferredSlot = 1, singlePlayer = false, accountRealm = null, protectedNamespace=false) {
  const cacheProfile = accountRealm ? `realm:${encodeURIComponent(accountRealm)}:${profileId}` : profileId;
  const entries = Array.from({length: singlePlayer ? 1 : MAX_GUILD_SLOTS}, (_,i)=>{
    const slot=i+1, legacyKeys=saveKeysFor(cacheProfile,slot);
    const keys=protectedNamespace?effectiveCardSaveKeys(storage,legacyKeys):legacyKeys;
    const stored=storage.getItem(keys.saveKey), backup=storage.getItem(keys.backupKey);
    const localTime=Math.max(saveEnvelopeTime(stored),saveEnvelopeTime(backup));
    const cloud=cloudSaves?.[slot];
    return {slot,keys,stored,backup,localTime,cloud};
  });
  const tie=(a,b)=>Number(b.slot===preferredSlot)-Number(a.slot===preferredSlot)||a.slot-b.slot;
  const held=entries.filter(e=>unconfirmedExitHeld(storage,e.keys)&&e.localTime>=0)
    .filter(e=>newestValidLocal(storage,e.keys));
  held.sort((a,b)=>b.localTime-a.localTime||tie(a,b));
  if (held.length) return held[0];
  const protectedLocal=entries.filter(e=>e.keys.legacySaveKey);
  const protectedPreferred=protectedLocal.find(e=>e.slot===preferredSlot);
  if(protectedPreferred&&!protectedPreferred.cloud)return protectedPreferred;
  const eligible=entries.filter(e=>e.cloud);
  if(eligible.length){
    eligible.sort((a,b)=>(b.cloud.savedAt??0)-(a.cloud.savedAt??0)||tie(a,b));
    return eligible[0];
  }
  const local=protectedLocal.length?protectedLocal:entries.filter(e=>e.stored||e.backup);
  local.sort((a,b)=>b.localTime-a.localTime||tie(a,b));
  return local[0]??entries[0];
}

// Reconcile only fully validated checkpoints. A plausible envelope timestamp
// alone is not enough to protect or supersede a valid local save.
export function acceptCloudCheckpoint(storage, chosen, raw, now = Date.now()) {
  const remote = decodeSave(raw, now);
  const valid = checkpoint => {
    if (checkpoint === null) return null;
    try { return {raw:checkpoint, savedAt:decodeSave(checkpoint, now).savedAt}; }
    catch { return null; }
  };
  // Read again under the acquired writer lock; another tab may have made
  // its last checkpoint during the network request.
  const primary = valid(storage.getItem(chosen.keys.saveKey));
  const backup = valid(storage.getItem(chosen.keys.backupKey));
  const newest = primary && (!backup || primary.savedAt >= backup.savedAt) ? primary : backup;
  if (newest && newest.savedAt >= remote.savedAt) {
    if (newest === backup && newest !== primary) storage.setItem(chosen.keys.saveKey, backup.raw);
  } else {
    if(newest){
      const fallback=protectedBackup(newest.raw,remote.state);
      if(newest===primary||fallback!==newest.raw)storage.setItem(chosen.keys.backupKey,fallback);
    }
    storage.setItem(chosen.keys.saveKey, raw);
  }
  return remote.state;
}

// Only invoked when the normal, fully validated cloud reconciliation could
// not store its result. It never removes or overwrites a browser checkpoint.
export function cloudLoadWithoutBrowserWrite(storage, keys, raw, error, now=Date.now()) {
  if (!isSaveStorageQuotaError(error)) throw error;
  const remote=decodeSave(raw,now);
  const local=newestValidLocal(storage,keys,now);
  const loaded=local&&local.savedAt>=remote.savedAt ? local : remote;
  return {
    state:loaded.state, elapsed:loaded.elapsed, savedAt:loaded.savedAt,
    remoteState:remote.state,
    divergent:loaded!==remote&&savedProgressKey(loaded.state)!==savedProgressKey(remote.state),
  };
}

export const checkpointLineageKey = keys => keys.saveKey+':cloud-checkpoint';
export function checkpointDiverged(storage,chosen,raw,checkpoint,now=Date.now()){
  if(storage.getItem(checkpointLineageKey(chosen.keys))===String(checkpoint))return false;
  const remote=decodeSave(raw,now);
  let recent=null;
  for(const key of [chosen.keys.saveKey,chosen.keys.backupKey]){
    const known=storage.getItem(key);
    if(!known||saveEnvelopeTime(known)<=remote.savedAt)continue;
    try{
      const value=decodeSave(known,now);
      if(!recent||value.savedAt>recent.savedAt)recent=value;
    }catch{/* Unreadable data is not a competing save. */}
  }
  return Boolean(recent&&savedProgressKey(recent.state)!==savedProgressKey(remote.state));
}
export function rememberCloudCheckpoint(storage,keys,checkpoint){
  if(Number.isSafeInteger(checkpoint)&&checkpoint>0){
    try{storage.setItem(checkpointLineageKey(keys),String(checkpoint));}catch{/* Optional lineage is fail-closed. */}
  }
}

// A player explicitly exited on a local checkpoint with no confirmed cloud
// acknowledgement. Retain both versions on re-entry, without auto-uploading
// the local copy or replacing it with a different remote checkpoint.
export const localExitHoldKey = keys => keys.saveKey+':local-exit-hold';
export function holdUnconfirmedExit(storage,keys) {
  try { storage.setItem(localExitHoldKey(keys),'1'); return true; }
  catch { return false; }
}
export function clearUnconfirmedExit(storage,keys) {
  try { storage.removeItem(localExitHoldKey(keys)); } catch {}
}
export function unconfirmedExitHeld(storage,keys) {
  try { return storage.getItem(localExitHoldKey(keys)) === '1'; }
  catch { return false; }
}
function newestValidLocal(storage,keys,now=Date.now()) {
  const decode=key=>{try {
    const raw=storage.getItem(key);
    return raw?{...decodeSave(raw,now),raw,key}:null;
  } catch { return null; }};
  const primary=decode(keys.saveKey), backup=decode(keys.backupKey);
  return primary&&(!backup||primary.savedAt>=backup.savedAt)?primary:backup;
}
export function retainUnconfirmedLocal(storage,keys,now=Date.now()) {
  const chosen=newestValidLocal(storage,keys,now);
  // If the latest valid copy was already the backup, preserve it while making
  // it the selected primary under the active browser writer lock.
  if(chosen&&chosen.key===keys.backupKey)storage.setItem(keys.saveKey,chosen.raw);
  return !!chosen;
}
export function reconcileUnconfirmedExit(storage,keys,remote,now=Date.now()) {
  if (!unconfirmedExitHeld(storage,keys)) return false;
  // Clearing is safe only when a validated cloud save contains the same
  // meaningful progress as the retained local checkpoint.
  try {
    const newest=newestValidLocal(storage,keys,now);
    if (newest && savedProgressKey(newest.state)===savedProgressKey(decodeSave(remote,now).state)) {
      storage.removeItem(localExitHoldKey(keys));
      return false;
    }
  } catch { /* Keep the hold on storage failure or unverified progress. */ }
  return true;
}


// A retry may inspect the cloud even when this browser cannot store a new
// checkpoint. Only the server's compare-and-write guard can authorize an
// update to an existing checkpoint after the normal cloud writer was paused.
export function planCloudSaveRetry(storage, keys, {remoteRaw, localRaw, guarded, checkpoint, sessionCheckpoint = null, now=Date.now()}) {
  const lineage=storage.getItem(checkpointLineageKey(keys));
  if(remoteRaw===null) {
    return guarded&&!lineage&&sessionCheckpoint===null&&!unconfirmedExitHeld(storage,keys)
      ? {kind:'write',checkpoint:null} : {kind:'paused'};
  }
  const remote=decodeSave(remoteRaw,now);
  if(guarded&&Number.isSafeInteger(checkpoint)&&checkpoint>0&&
    (lineage===String(checkpoint)||sessionCheckpoint===checkpoint)) {
    return {kind:'write',checkpoint};
  }
  let local;
  try { local=decodeSave(localRaw,now); } catch { return {kind:'paused'}; }
  if(savedProgressKey(local.state)!==savedProgressKey(remote.state)) return {kind:'conflict'};
  // No transfer is needed when the cloud already holds these game changes.
  // A separate held browser checkpoint is not cleared just because this
  // particular in-memory snapshot matches the server.
  const stored=newestValidLocal(storage,keys,now);
  return {kind:'already-saved',state:local.state,
    matchesBrowser:Boolean(stored&&savedProgressKey(stored.state)===savedProgressKey(remote.state))};
}
