import {armoryAcquisitionEnabled} from '../src/armory-save-admission.js';

const missingTable=error=>/no such table:\s*(?:main\.)?armory_checkpoint_permits\b/i.test(String(error?.message??error));
const goodCheckpoint=value=>Number.isSafeInteger(value)&&value>0;

// The transaction that writes the checkpoint uses compare-and-swap. The
// permit belongs only to its previous revision, not to the whole account.
export async function hasArmoryCheckpointPermit(db,owner,slot,checkpoint){
 if(!goodCheckpoint(checkpoint))return false;
 try{
  return Boolean(await db.prepare('SELECT checkpoint FROM armory_checkpoint_permits WHERE user_id=? AND slot=? AND checkpoint=?')
   .bind(owner,slot,checkpoint).first());
 }catch(error){if(missingTable(error))return false;throw error;}
}
export async function issueArmoryCheckpointPermit(env,owner,slot,checkpoint,compatible){
 if(!compatible||!armoryAcquisitionEnabled(env)||!goodCheckpoint(checkpoint))return false;
 try{
  const permit=await env.DB.prepare(`INSERT INTO armory_checkpoint_permits (user_id,slot,checkpoint)
   SELECT user_id,slot,updated_at FROM saves WHERE user_id=? AND slot=? AND updated_at=?
   ON CONFLICT(user_id,slot) DO UPDATE SET checkpoint=excluded.checkpoint
   WHERE excluded.checkpoint>armory_checkpoint_permits.checkpoint RETURNING checkpoint`).bind(owner,slot,checkpoint).first();
  return permit?.checkpoint===checkpoint||await hasArmoryCheckpointPermit(env.DB,owner,slot,checkpoint);
 }catch(error){
  // Reporting a permit is optional after a successful save. Never turn an
  // acknowledged write into a retry solely because the grant could not issue.
  return false;
 }
}
