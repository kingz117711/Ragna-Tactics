// Protected save paths are deliberately outside the legacy per-slot namespace.
// The browser writer lock remains keyed by the legacy saveKey in both versions.
import {CARD_SAVE_PROTOCOL} from './card-save-protocol.js';

export function protectedCardSaveKeys(legacy) {
  return {
    saveKey:`rt-card-local:v${CARD_SAVE_PROTOCOL}:${legacy.saveKey}`,
    backupKey:`rt-card-local:v${CARD_SAVE_PROTOCOL}:${legacy.backupKey}`,
    legacySaveKey:legacy.saveKey,
  };
}

export const writerSaveKey = keys => keys.legacySaveKey ?? keys.saveKey;
export const isProtectedCardSave = keys => Boolean(keys?.legacySaveKey);

export function effectiveCardSaveKeys(storage, legacy) {
  const keys=protectedCardSaveKeys(legacy);
  // Presence, not parseability: never fall back to an older legacy primary
  // if a protected primary exists but needs recovery.
  return storage.getItem(keys.saveKey)!==null || storage.getItem(keys.backupKey)!==null ? keys : legacy;
}

export function supportsCardSave(profile) {
  return profile?.cardSaveProtocol===CARD_SAVE_PROTOCOL && profile?.saveCheckpointProtocol===1 && profile?.cardSaveRouteProtocol===1;
}

export function cardCloudOptions(keys, capable, guarded, checkpoint) {
  if(isProtectedCardSave(keys)){
    if(!capable||!guarded||!(checkpoint===null||Number.isSafeInteger(checkpoint)&&checkpoint>0))return null;
    return {cardSaveProtocol:CARD_SAVE_PROTOCOL,expectedCheckpoint:checkpoint};
  }
  return {expectedCheckpoint:guarded?checkpoint:undefined};
}

// Called under the shared slot writer lock. The new primary is the commit
// point. No legacy bytes are changed, freed, renamed, or copied back. A
// full/unavailable localStorage disables activation instead of migrating.
export function seedCardSave(storage, legacy, raw, {validate, checkpoint, held=false}) {
  const target=protectedCardSaveKeys(legacy);
  if (effectiveCardSaveKeys(storage,legacy)!==legacy) return null;
  validate(raw);
  if(checkpoint!==null&&!(Number.isSafeInteger(checkpoint)&&checkpoint>0)) return null;
  const lineage=target.saveKey+':cloud-checkpoint', hold=target.saveKey+':local-exit-hold';
  try {
    if(checkpoint===null) storage.removeItem(lineage);
    else storage.setItem(lineage,String(checkpoint));
    if(held) storage.setItem(hold,'1');
    else storage.removeItem(hold);
    storage.setItem(target.saveKey,raw);
    return storage.getItem(target.saveKey)===raw ? target : null;
  } catch {
    // The evidence for activation is the primary, not these metadata keys.
    // Keep an already written primary for fail-closed recovery if verification
    // cannot read back. Never erase either namespace to recover from quota.
    return null;
  }
}

// A pending manual card action stores only a digest, expected version and
// opaque nonce in the same protected browser slot. No additional save body
// or session credentials are retained.
export const cardMutationMetaKey = keys => keys.saveKey+':card-mutation-pending';
export const cardMutationDigest = async raw => {
  const result=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
  return [...new Uint8Array(result)].map(v=>v.toString(16).padStart(2,'0')).join('');
};
export function resolveCardMutationIntent(meta, digest, checkpoint){
  if(!meta||typeof meta.nonce!=='string'||!meta.nonce||typeof meta.digest!=='string'||!/^[a-f0-9]{64}$/.test(meta.digest)
    ||!(meta.expectedCheckpoint===null||Number.isSafeInteger(meta.expectedCheckpoint)&&meta.expectedCheckpoint>0)
    ||!Number.isSafeInteger(checkpoint)||checkpoint<=0)return 'unresolved';
  if(checkpoint===meta.expectedCheckpoint)return 'not-written';
  if(checkpoint>Number(meta.expectedCheckpoint)&&digest===meta.digest)return 'committed';
  return 'unresolved';
}
