// Proof lives in the authoritative save, not in the network response.
export const FIELD_RECEIPT_HISTORY_LIMIT=32;
export const FIELD_CLAIM_WINDOW_MS=20_000;
export const FIELD_RECOVERY_GRACE_MS=22_000;
export const validFieldNonce=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const checkpoint=value=>Number.isSafeInteger(value)&&value>0;
const validReceipt=r=>r&&validFieldNonce(r.nonce)&&checkpoint(r.previousCheckpoint)&&checkpoint(r.checkpoint)&&r.checkpoint>r.previousCheckpoint;
export function fieldReceipts(inventory){
  const current=inventory?.stagedFieldReceipt, prior=inventory?.stagedFieldHistory;
  if((current!==undefined&&!validReceipt(current))||
     (prior!==undefined&&(!Array.isArray(prior)||prior.length>=FIELD_RECEIPT_HISTORY_LIMIT||!prior.every(validReceipt))))return null;
  const list=[...(prior??[]),...(current?[current]:[])];
  if(new Set(list.map(r=>r.nonce)).size!==list.length||
     list.some((r,i)=>i>0&&r.previousCheckpoint<list[i-1].checkpoint))return null;
  return list;
}
export function appendFieldReceipt(inventory,receipt){
  const prior=fieldReceipts(inventory);
  if(!prior||!validReceipt(receipt)||prior.some(r=>r.nonce===receipt.nonce)||prior.at(-1)?.checkpoint>receipt.previousCheckpoint)return false;
  inventory.stagedFieldHistory=prior.slice(-(FIELD_RECEIPT_HISTORY_LIMIT-1));
  inventory.stagedFieldReceipt=receipt;
  return true;
}
export function resolveFieldCardRecovery(intent,read,{reopen=false,now=Date.now()}={}) {
  const current=read?.checkpoint;
  if(intent?.kind!=='field-card-award'||!validFieldNonce(intent.nonce)||!checkpoint(intent.expectedCheckpoint)||!checkpoint(current))
    return 'unresolved';
  if(current===intent.expectedCheckpoint)return reopen&&(!checkpoint(intent.issuedAt)||now-intent.issuedAt<FIELD_RECOVERY_GRACE_MS)?'unresolved':'not-written';
  if(current<intent.expectedCheckpoint)return 'unresolved';
  const receipt=fieldReceipts(read.envelope?.state?.inventory)?.find(r=>r.nonce===intent.nonce&&r.previousCheckpoint===intent.expectedCheckpoint);
  if(!receipt||receipt.checkpoint>current)return 'unresolved';
  // A newer checkpoint can already include spending/socketing of this card.
  // Only login may adopt the full newer save; never patch its inventory into
  // an older live simulation.
  return receipt.checkpoint===current?'committed':'committed-advanced';
}
