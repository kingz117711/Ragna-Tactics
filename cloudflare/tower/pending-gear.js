// The browser may name an existing owned receipt and item index only.
// Gear definition/affixes and owner identity come from the server.
import {GEAR_ITEMS} from '../../src/data.js';
import {addGearToBag,refreshBagCapacity} from '../../src/sim.js';

const idxOk=n=>Number.isInteger(n)&&n>=0&&n<=19;
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);
const invalid=(reason='invalid-claim')=>({ok:false,status:400,reason});
const conflict=reason=>({ok:false,status:409,reason});
const found=r=>r.results?.length===1;

export function grantPendingTowerGear(state,item){
  if(item?.type!=='gear'||!Object.hasOwn(GEAR_ITEMS,item.itemId)||GEAR_ITEMS[item.itemId].gmOnly||
     !Array.isArray(item.affixes))return null;
  const next=structuredClone(state);
  if(!refreshBagCapacity(next))return null;
  const gear=addGearToBag(next,item.itemId,item.affixes);
  return gear?{state:next,gear}:null;
}

export async function claimTowerPendingGear(db,{owner,attemptId,floor,itemIndex,expectedCheckpoint,buildSave}={}){
  if(!Number.isSafeInteger(owner)||owner<1||!validId(attemptId)||!Number.isSafeInteger(floor)||floor<1||!idxOk(itemIndex)||
     !Number.isSafeInteger(expectedCheckpoint)||expectedCheckpoint<1||expectedCheckpoint>=Number.MAX_SAFE_INTEGER||
     typeof buildSave!=='function')return invalid();
  const args=[owner,attemptId,floor,itemIndex];
  const claimed=()=>db.prepare('SELECT receipt FROM tower_pending_gear_claims WHERE owner=? AND attempt_id=? AND floor=? AND item_index=?').bind(...args).first();
  const replay=async reason=>{const r=await claimed();return r?{ok:true,replayed:true,receipt:JSON.parse(r.receipt)}:conflict(reason);};
  const prior=await claimed();
  if(prior)return {ok:true,replayed:true,receipt:JSON.parse(prior.receipt)};
  const [clear,save]=await Promise.all([
    db.prepare('SELECT receipt FROM tower_payout_receipts WHERE owner=? AND attempt_id=? AND floor=?')
      .bind(owner,attemptId,floor).first(),
    db.prepare('SELECT envelope,saved_at,updated_at FROM saves WHERE user_id=? AND slot=1').bind(owner).first()
  ]);
  if(!clear)return conflict('no-owned-clear-receipt');
  const gear=JSON.parse(clear.receipt)?.pending?.[itemIndex];
  if(gear?.type!=='gear'||!Object.hasOwn(GEAR_ITEMS,gear.itemId)||!Array.isArray(gear.affixes))return conflict('no-pending-gear');
  if(!save||save.updated_at!==expectedCheckpoint)return replay('save-changed');
  const next=await buildSave({envelope:save.envelope,savedAt:save.saved_at,checkpoint:expectedCheckpoint},structuredClone(gear));
  if(!next)return replay('bag-full-or-save-incompatible');
  const {envelope,savedAt,uid}=next;
  if(typeof envelope!=='string'||!envelope||!Number.isSafeInteger(savedAt)||savedAt<=save.saved_at||!validId(uid))
    return conflict('invalid-save-result');
  const checkpoint=expectedCheckpoint+1;
  const receipt={attemptId,floor,itemIndex,itemId:gear.itemId,affixes:gear.affixes,uid,
    previousCheckpoint:expectedCheckpoint,checkpoint};
  const nonce=crypto.randomUUID();
  const result=await db.batch([
    db.prepare(`INSERT INTO tower_pending_gear_claims(owner,attempt_id,floor,item_index,nonce,receipt)
      SELECT r.owner,r.attempt_id,r.floor,?,?,? FROM tower_payout_receipts r
      JOIN saves s ON s.user_id=r.owner AND s.slot=1
      WHERE r.owner=? AND r.attempt_id=? AND r.floor=? AND r.receipt=?
        AND s.envelope=? AND s.saved_at=? AND s.updated_at=?
      ON CONFLICT(owner,attempt_id,floor,item_index) DO NOTHING RETURNING item_index`)
      .bind(itemIndex,nonce,JSON.stringify(receipt),owner,attemptId,floor,clear.receipt,save.envelope,save.saved_at,expectedCheckpoint),
    db.prepare(`UPDATE saves SET envelope=?,saved_at=?,updated_at=? WHERE user_id=? AND slot=1 AND updated_at=?
      AND EXISTS(SELECT 1 FROM tower_pending_gear_claims WHERE owner=? AND nonce=?) RETURNING updated_at`)
      .bind(envelope,savedAt,checkpoint,owner,expectedCheckpoint,owner,nonce)
  ]);
  if(result.every(found))return {ok:true,replayed:false,receipt};
  if(result.some(found))throw Error('Tower pending gear claim invariant');
  return replay('save-changed');
}
