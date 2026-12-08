// Recovery never repeats the paid request. The checkpoint saved before a
// mutation already includes all of this device's gameplay progress.
export function resolveForgeMutationIntent(meta,checkpoint){
  if(meta?.kind!=='gear-enchant'||!Number.isSafeInteger(meta.expectedCheckpoint)||meta.expectedCheckpoint<=0||
    !Number.isSafeInteger(checkpoint)||checkpoint<meta.expectedCheckpoint)return 'unresolved';
  return checkpoint===meta.expectedCheckpoint?'not-written':'committed';
}

export function validForgeMutationReadback(before,ack,read){
  return ack?.ok===true&&Number.isSafeInteger(ack.checkpoint)&&ack.checkpoint>before&&
    read?.checkpoint===ack.checkpoint&&
    Number.isSafeInteger(ack.envelope?.savedAt)&&read.envelope?.savedAt===ack.envelope.savedAt&&
    !!read.envelope?.state;
}
