// Older accounts may have several saved guilds. The new one-player flow
// resumes their latest cloud save (or latest local save when no cloud save
// exists) and leaves the other guilds untouched. Old records are not merged.
import { MAX_GUILD_SLOTS, saveKeysFor } from './persistence.js';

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
