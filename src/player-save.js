// Older accounts may have several saved guilds. The new one-player flow
// resumes their latest cloud save (or latest local save when no cloud save
// exists) and leaves the other guilds untouched. Old records are not merged.
import {savedProgressKey} from './cloud-save-progress.js';
import { MAX_GUILD_SLOTS, saveKeysFor, decodeSave } from './persistence.js';

export function saveEnvelopeTime(raw) {
  try {
    const save = JSON.parse(raw);
    return save?.format === 'ragna-tactics' && save?.state && Number.isFinite(save.savedAt)
      ? save.savedAt : -1;
  } catch { return -1; }
}

export function pickPlayerSave(storage, profileId, cloudSaves, preferredSlot = 1, singlePlayer = false, accountRealm = null) {
  const cacheProfile = accountRealm ? `realm:${encodeURIComponent(accountRealm)}:${profileId}` : profileId;
  const entries = Array.from({length: singlePlayer ? 1 : MAX_GUILD_SLOTS}, (_,i)=>{
    const slot=i+1, keys=saveKeysFor(cacheProfile,slot);
    const stored=storage.getItem(keys.saveKey), backup=storage.getItem(keys.backupKey);
    const localTime=Math.max(saveEnvelopeTime(stored),saveEnvelopeTime(backup));
    const cloud=cloudSaves?.[slot];
    return {slot,keys,stored,backup,localTime,cloud};
  });
  const tie=(a,b)=>Number(b.slot===preferredSlot)-Number(a.slot===preferredSlot)||a.slot-b.slot;
  const eligible=entries.filter(e=>e.cloud);
  if(eligible.length){
    eligible.sort((a,b)=>(b.cloud.savedAt??0)-(a.cloud.savedAt??0)||tie(a,b));
    return eligible[0];
  }
  const local=entries.filter(e=>e.stored||e.backup);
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
    if (newest === primary && primary) storage.setItem(chosen.keys.backupKey, primary.raw);
    storage.setItem(chosen.keys.saveKey, raw);
  }
  return remote.state;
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
