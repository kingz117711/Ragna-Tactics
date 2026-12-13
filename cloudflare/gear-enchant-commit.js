import {needsMixedEnchantReader} from '../src/gear-enchant-rules.js';
import {hasJobCatchUp,CATCH_UP_GEAR_PREFIX,CATCH_UP_FIELD_PREFIX} from '../src/job-catch-up-protocol.js';
import {needsArmoryReader} from '../src/armory-save-admission.js';
import {retainFieldCardGeneration,hasFieldCardPrefix} from '../src/field-card-save-generation.js';
import {encodeCloudEnvelope} from '../src/save-compression.js';
import {claimFieldEnchantDust} from '../src/field-enchant-dust.js';
// Isolated D1 write path for a future authenticated Forge endpoint.
// Never route this through a client-supplied envelope or quote.
import { GEAR_ITEMS } from '../src/data.js';
import { transactGearEnchant } from '../src/gear-enchant-transaction.js';

import {GEAR_ENCHANT_ROW_PREFIX,hasGearEnchantPrefix,protectedGearEnchantState} from '../src/gear-enchant-save.js';
import {unwrapTavernRow,tavernRowMarker,hasTavernPrefix} from '../src/tavern-save-protocol.js';
export {GEAR_ENCHANT_ROW_PREFIX};
const MAX_BYTES=2_000_000;

export async function commitGearEnchant(db,{
  ownerId,slot,checkpoint,command,readEnvelope,quoteRoll,allowFieldClaim=false,fieldReader=false,armoryReader=false,catchUpReader=false,tavernReader=false,mixedEnchantReader=false,now=Date.now(),
}){
  if((!(typeof ownerId==='string'&&ownerId)&&!(Number.isSafeInteger(ownerId)&&ownerId>0))||!Number.isInteger(slot)||slot<1||slot>3||
    !Number.isSafeInteger(checkpoint)||checkpoint<=0||checkpoint>=Number.MAX_SAFE_INTEGER||
    !Number.isSafeInteger(now)||now<=0||typeof readEnvelope!=='function')
    return {ok:false,status:400};
  // Select only one authenticated slot and exactly the revision under review.
  const row=await db.prepare('SELECT envelope FROM saves WHERE user_id=? AND slot=? AND updated_at=?')
    .bind(ownerId,slot,checkpoint).first();
  if(!row)return {ok:false,status:409};
  if(hasTavernPrefix(row.envelope)&&!tavernReader)return {ok:false,status:428};
  if(hasFieldCardPrefix(row.envelope)!==fieldReader)return {ok:false,status:428};
  const envelope=await readEnvelope(row.envelope);
  if(!armoryReader&&needsArmoryReader(envelope?.state))return {ok:false,status:428};
  if(!catchUpReader&&hasJobCatchUp(envelope?.state))return {ok:false,status:428};
  if(!mixedEnchantReader&&needsMixedEnchantReader(envelope?.state,GEAR_ITEMS))return {ok:false,status:428};
  if(envelope?.format!=='ragna-tactics'||!Number.isSafeInteger(envelope.savedAt)||envelope.savedAt<=0||!envelope.state||!protectedGearEnchantState(envelope.state,GEAR_ITEMS))return {ok:false,status:422};
  const authority=command?.action==='roll'&&typeof quoteRoll==='function'?await quoteRoll(envelope.state,command.uid,command.itemId):undefined;
  const claim=allowFieldClaim&&command?.action==='claim-field'&&(hasGearEnchantPrefix(row.envelope)||hasFieldCardPrefix(row.envelope))
    ?claimFieldEnchantDust(envelope.state,serverDraw()):null;
  const state=claim?.state??transactGearEnchant(envelope.state,GEAR_ITEMS,command,authority??{});
  if(!state)return {ok:false,status:422};
  const updated={...envelope,state,savedAt:Math.max(now,envelope.savedAt)};
  const prefix=tavernRowMarker(row.envelope,state)+(hasJobCatchUp(state)?(fieldReader?CATCH_UP_FIELD_PREFIX:CATCH_UP_GEAR_PREFIX):retainFieldCardGeneration(row.envelope,GEAR_ENCHANT_ROW_PREFIX));
  const raw=prefix+JSON.stringify(updated);
  if(new TextEncoder().encode(raw).byteLength>MAX_BYTES)return {ok:false,status:413};
  const oldInner=unwrapTavernRow(row.envelope);
  const oldBody=oldInner.startsWith('rt-card-v')?oldInner.slice(oldInner.indexOf(':')+1):oldInner;
  const compressed=oldBody.startsWith('rt-gzip-v1:')?await encodeCloudEnvelope(updated):null;
  const storage=compressed?prefix+'rt-gzip-v1:'+compressed.data:raw;

  // Match body as well: an unrelated writer must never be overwritten even
  // if it mistakenly reuses the same checkpoint instead of incrementing it.
  const saved=await db.prepare(`UPDATE saves SET envelope=?,saved_at=?,updated_at=MAX(?,updated_at+1)
    WHERE user_id=? AND slot=? AND updated_at=? AND envelope=?
    RETURNING updated_at AS checkpoint`).bind(storage,updated.savedAt,now,ownerId,slot,checkpoint,row.envelope).first();
  if(!saved)return {ok:false,status:409};
  // A failed writer never returns its proposed roll. The winning return is
  // exactly the persisted envelope, allowing retries to reload that preview.
  return {ok:true,checkpoint:saved.checkpoint,envelope:updated,...(claim?{dust:claim.dust,processed:claim.processed}:{})};
}

// Pull cryptographic randomness in small batches once per claim, not per save
// or kill. The raw stream is kept server-side.
function serverDraw(){
  const batch=new Uint32Array(128);
  let at=batch.length;
  return ()=>{if(at===batch.length){crypto.getRandomValues(batch);at=0;}return batch[at++]/2**32;};
}
