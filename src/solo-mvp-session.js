// Foreground client for a single confirmed solo encounter. This is transport
// and readback only: the game shell owns rendering and save adoption.
const sleepOn425=e=>e?.status===425;
const requireCheckpoint=value=>{
 if(!Number.isSafeInteger(value)||value<1)throw Error('Cloud save was not confirmed.');
 return value;
};

export function createSoloMvpSession({request,readSave,getOwner,isForeground=()=>true}){
 let pending=Promise.resolve(),active=null,activeOwner=null,version=0;
 const publish=next=>(active=next,structuredClone(next));
 function serialize(work){
  const owner=getOwner(),sessionVersion=version;
  const guard=()=>{
   if(!owner||owner!==getOwner()||sessionVersion!==version)throw Error('Solo fight session changed.');
   if(!isForeground())throw Error('Solo fight is paused while the game is in the background.');
  };
  const job=pending.then(()=>{guard();if(activeOwner!==owner){active=null;activeOwner=owner;}return work(guard,owner);});
  pending=job.catch(()=>{});
  return job;
 }
 async function send(guard,owner,kind,action,body){
  guard();
  const value=await request(owner,kind,action,body);
  guard();
  return value;
 }
 const pins=()=>({id:active.id,epoch:active.epoch,rev:active.rev});
 return {
  close(){version++;active=null;},
  status:()=>active?structuredClone(active):null,
  start({kind,leader,restart=false,nextAfter,confirmSavedParty}){
   return serialize(async(guard,owner)=>{
    if(typeof confirmSavedParty!=='function')throw Error('Confirm the saved party before starting.');
    const saveRevision=requireCheckpoint(await confirmSavedParty(owner));
    const result=await send(guard,owner,kind,'start',{leader,saveRevision,...(restart?{restart:true}:{}),...(nextAfter?{nextAfter}:{})});
    return publish({...result,kind,phase:result.receipt?'receipt':'fighting'});
   });
  },
  order(order){
   return serialize(async(guard,owner)=>{
    if(active?.phase!=='fighting')return null;
    const result=await send(guard,owner,active.kind,'order',{...pins(),order});
    return publish({...active,...result});
   });
  },
  pulse(){
   return serialize(async(guard,owner)=>{
    if(active?.phase!=='fighting')return null;
    try{
     const result=await send(guard,owner,active.kind,'step',pins());
     return publish({...active,...result,phase:result.done?'finished':'fighting'});
    }catch(e){if(!sleepOn425(e))throw e;return null;}
   });
  },
  settle(){
   return serialize(async(guard,owner)=>{
    if(!active||!['finished','receipt'].includes(active.phase))return null;
    const kind=active.kind;
    // Read the latest checkpoint before claiming so another subsystem's
    // already-saved progress is retained. A lost response is safe to retry.
    const before=await readSave(owner);
    guard();
    const revision=requireCheckpoint(before?.checkpoint);
    const receipt=active.receipt??await send(guard,owner,kind,'settle',{...pins(),saveRevision:revision});
    if((receipt.legacy||!receipt.clear)&&receipt.checkpoint===undefined)return publish({...active,receipt,phase:'confirmed',save:null});
    const after=await readSave(owner);
    guard();
    const checkpoint=requireCheckpoint(receipt.checkpoint);
    if((checkpoint!==revision&&checkpoint!==revision+1)||after?.checkpoint!==checkpoint||
       after.envelope?.format!=='ragna-tactics'||![0,1].includes(receipt.won))
     throw Error('Cloud save changed. Reload before applying the fight result.');
    const count=save=>save.envelope?.state?.inventory?.cards?.[kind]??0;
    if(!receipt.legacy&&(receipt.won&&(after.catalogProtocol!==2||!Number.isSafeInteger(count(after))||count(after)<1)||
       count(after)!==count(before)+(checkpoint===revision?0:receipt.won)))
     throw Error('The confirmed cloud save does not match the fight result.');
    // Return verified cloud data, but never replace game state automatically.
    // The caller checks readiness and adopts through the usual save guard.
    return publish({...active,receipt,phase:'confirmed',save:after});
   });
  }
 };
}
