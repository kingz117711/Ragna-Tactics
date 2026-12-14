// Coordinates verified account checkpoint handoff independently from the
// renderer. Plug in the same local readback + lineage check used by Solo MVP.
export function towerPilotFlow({client,flushField,readCloud,adoptSnapshot,ownerStillCurrent}){
  let pending=null,confirmedCheckpoint=null,confirmedReceipt=null,settleRequest=null,tail=Promise.resolve();
  const serialize=fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;};
  function checkOwner(){if(!ownerStillCurrent())throw Error('The Tower account changed.');}
  async function adopt(receipt){
    checkOwner();
    const cloud=await readCloud();
    checkOwner();
    if(cloud?.checkpoint!==receipt.checkpoint||!cloud.envelope)
      throw Error('The Tower receipt is recorded. Reload the cloud save before continuing.');
    await adoptSnapshot(cloud);
    checkOwner();
    confirmedCheckpoint=cloud.checkpoint;confirmedReceipt=receipt;
    pending=null;
    return receipt;
  }
  return Object.freeze({
    async start({mode,floor,party}){return serialize(async()=>{
      checkOwner();const expectedCheckpoint=await flushField('start');checkOwner();
      const out=await client.start({mode,floor,party,expectedCheckpoint});
      if(!out.ok)throw Error(out.reason??'Tower entry failed.');
      confirmedCheckpoint=null;confirmedReceipt=null;settleRequest=null;pending=null;
      return out.frame;
    });},
    settle(){return serialize(async()=>{
      checkOwner();
      if(pending?.type==='settle')return adopt(pending.receipt);
      if(pending)throw Error('Finish restoring the previous Tower save first.');
      if(confirmedReceipt)return confirmedReceipt; // Advance may be retried; never rewrite the settled save.
      const restored=client.getReceipt?.();
      if(restored){pending={type:'settle',receipt:restored};return adopt(restored);}
      if(settleRequest===null){
        settleRequest=await flushField('settle');
        checkOwner();
      }
      // Keep the previously confirmed revision if the response was lost.
      // A second field PUT could move past a receipt we have not read back.
      const out=await client.settle(settleRequest);
      if(!out.ok||!out.receipt){
        if(out.reason==='save-changed')settleRequest=null;
        throw Error(out.reason??'The Tower receipt was not confirmed.');
      }
      pending={type:'settle',receipt:out.receipt};return adopt(out.receipt);
    });},
    next(){return serialize(async()=>{
      checkOwner();
      if(pending||confirmedCheckpoint===null)throw Error('Confirm the Tower cloud save before continuing.');
      const out=await client.next(confirmedCheckpoint);
      if(!out.ok)throw Error(out.reason??'Could not open the next Tower floor.');
      confirmedCheckpoint=null;confirmedReceipt=null;settleRequest=null;return out.frame;
    });},
    leave(){return serialize(async()=>{
      checkOwner();
      if(pending?.type==='leave')return adopt(pending.receipt);
      if(pending)throw Error('Restore the confirmed Tower payout before leaving.');
      const expectedCheckpoint=await flushField();
      checkOwner();
      const out=await client.leave(expectedCheckpoint);
      if(!out.ok)throw Error(out.reason??'Could not save the Tower exit.');
      if(!out.receipt)return null; // No active battle cost or payout to reconcile.
      pending={type:'leave',receipt:out.receipt};return adopt(out.receipt);
    });},
    async claim({attemptId,floor,itemIndex}){return serialize(async()=>{
      checkOwner();
      if(pending?.type==='claim'){
        if(pending.receipt.attemptId!==attemptId||pending.receipt.floor!==floor||pending.receipt.itemIndex!==itemIndex)
          throw Error('Restore the earlier claimed Tower gear first.');
        return adopt(pending.receipt);
      }
      if(pending)throw Error('Restore the earlier Tower save first.');
      const expectedCheckpoint=await flushField();
      checkOwner();
      const out=await client.claim({attemptId,floor,itemIndex,expectedCheckpoint});
      if(!out.ok||!out.receipt)throw Error(out.reason??'Could not claim the Tower gear.');
      pending={type:'claim',receipt:out.receipt};return adopt(out.receipt);
    });}
  });
}
