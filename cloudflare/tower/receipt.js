// Worker-internal draft boundary. The authenticated server must verify the
// combat clear and construct the validated, versioned save. Do not expose
// these inputs (especially clearId, clearTimeMs or buildSave) as HTTP claims.
import {towerWeek} from '../../src/challenger-tower/plan.js';

const MAX_FLOOR=Number.MAX_SAFE_INTEGER-1;
const int=(n,min=1,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const id=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(s);
const conflict=reason=>({ok:false,status:409,reason});
const invalid=()=>({ok:false,status:400,reason:'invalid-arguments'});
const selectSave=(db,owner)=>db.prepare('SELECT envelope, saved_at, updated_at FROM saves WHERE user_id=? AND slot=1').bind(owner);
const findSave=(db,owner)=>selectSave(db,owner).first();
const findAttempt=(db,owner,attemptId)=>db.prepare(
  'SELECT * FROM tower_payout_attempts WHERE owner=? AND id=?').bind(owner,attemptId).first();
const selectProgress=(db,owner)=>db.prepare('SELECT * FROM tower_payout_progress WHERE owner=?').bind(owner);
const findProgress=(db,owner)=>selectProgress(db,owner).first();
const findReceipt=(db,owner,attemptId,floor)=>db.prepare(
  'SELECT clear_id,clear_time_ms,receipt FROM tower_payout_receipts WHERE owner=? AND attempt_id=? AND floor=?'
).bind(owner,attemptId,floor).first();
const replay=(row,clearId,clearTimeMs)=>row.clear_id===clearId&&row.clear_time_ms===clearTimeMs
  ? {ok:true,replayed:true,receipt:JSON.parse(row.receipt)} : conflict('receipt-mismatch');
const resultsCount=r=>r.results?.length??0;

export async function getTowerReceiptProgress(db,owner){
  if(!int(owner))throw TypeError('Invalid Tower owner.');
  return progressView(await findProgress(db,owner));
}
function progressView(p){
  return { regularBest:p?.regular_best??0,endlessBest:p?.endless_best??0,
    endlessSegmentStart:p?.endless_segment_start??null,endlessNextPayable:p?.endless_next_payable??null };
}

// One round trip brings back the admission checkpoint and unlocked floors.
// The caller must still compare the exact saved bytes again at the INSERT.
export async function readTowerAdmissionSnapshot(db,owner){
  if(!int(owner))throw TypeError('Invalid Tower owner.');
  const [s,p]=await db.batch([selectSave(db,owner),selectProgress(db,owner)]);
  return {save:s.results?.[0]??null,progress:progressView(p.results?.[0])};
}

export async function admitTowerReceiptAttempt(db,{owner,attemptId,mode,runWeek,startFloor,expectedCheckpoint}={},validatedSave){
  if(!int(owner)||!id(attemptId)||!['regular','endless'].includes(mode)||!int(runWeek,0)||
     !int(startFloor,1,mode==='regular'?96:MAX_FLOOR)||(startFloor-1)%5!==0||!int(expectedCheckpoint))
    return invalid();
  const replayAdmission=p=>!p.closed&&p.mode===mode&&p.run_week===runWeek&&p.start_floor===startFloor&&
    p.admitted_checkpoint===expectedCheckpoint
    ? {ok:true,replayed:true,nextFloor:p.next_floor} : conflict('attempt-id-in-use');
  const prior=await findAttempt(db,owner,attemptId);
  if(prior)return replayAdmission(prior);
  // Only the already-authenticated runtime can supply this internal snapshot.
  // A matching revision with changed envelope still fails against the D1 row.
  const save=validatedSave??await findSave(db,owner);
  if(!save||save.updated_at!==expectedCheckpoint||typeof save.envelope!=='string')return conflict('save-changed');
  const [_,insert]=await db.batch([
    db.prepare(`INSERT INTO tower_payout_progress(owner)
      SELECT user_id FROM saves WHERE user_id=? AND slot=1 AND updated_at=? AND envelope=?
      ON CONFLICT(owner) DO NOTHING`).bind(owner,expectedCheckpoint,save.envelope),
    db.prepare(`INSERT INTO tower_payout_attempts(owner,id,mode,run_week,start_floor,next_floor,admitted_checkpoint)
      SELECT p.owner,?,?,?,?,?,? FROM tower_payout_progress p
      WHERE p.owner=? AND EXISTS(SELECT 1 FROM saves WHERE user_id=p.owner AND slot=1 AND updated_at=? AND envelope=?)
       AND NOT EXISTS(SELECT 1 FROM tower_payout_attempts a WHERE a.owner=p.owner AND a.closed=0)
       AND ? <= 1 + 5 * ((CASE WHEN ?='regular' THEN p.regular_best ELSE p.endless_best END) / 5)
      ON CONFLICT(owner,id) DO NOTHING RETURNING next_floor`)
      .bind(attemptId,mode,runWeek,startFloor,startFloor,expectedCheckpoint,owner,expectedCheckpoint,save.envelope,startFloor,mode)
  ]);
  if(resultsCount(insert))return {ok:true,replayed:false,nextFloor:startFloor};
  const raced=await findAttempt(db,owner,attemptId);
  if(raced)return replayAdmission(raced);
  const currentSave=await findSave(db,owner);
  if(currentSave?.updated_at!==expectedCheckpoint||currentSave.envelope!==save.envelope)return conflict('save-changed');
  const active=await db.prepare('SELECT id FROM tower_payout_attempts WHERE owner=? AND closed=0').bind(owner).first();
  return conflict(active?'attempt-active':'checkpoint-locked');
}

// Forfeit/leave does not reset the account's payout cursor or erase receipts.
// Resource settlement for the forfeited combat is a separate caller concern.
export async function closeTowerReceiptAttempt(db,{owner,attemptId}={}){
  if(!int(owner)||!id(attemptId))return invalid();
  const row=await db.prepare('UPDATE tower_payout_attempts SET closed=1 WHERE owner=? AND id=? RETURNING id')
    .bind(owner,attemptId).first();
  return row?{ok:true}:conflict('attempt-not-found');
}

function advanceProgress(p,mode,floor,entitled){
  const result={regularBest:p.regular_best,endlessBest:p.endless_best,
    endlessSegmentStart:p.endless_segment_start,endlessNextPayable:p.endless_next_payable};
  const best=mode==='regular'?'regularBest':'endlessBest';
  if(floor===result[best]+1)result[best]=floor;
  if(mode==='endless'&&entitled){
    if(floor%10===0){
      result.endlessSegmentStart=null;
      result.endlessNextPayable=null;
    }else{
      result.endlessSegmentStart??=floor;
      result.endlessNextPayable=floor+1;
    }
  }
  return result;
}

const boundedGrants=g=>Array.isArray(g)&&g.length<=20&&JSON.stringify(g).length<=16_384;

// buildSave receives {envelope,savedAt,checkpoint,entitled,mode,runWeek,payoutWeek,floor,progress}.
// It MUST be a side-effect-free, trusted mutator over exactly that save, and
// preserve its protected readers and no-reward rule when entitled=false.
// Return {envelope,savedAt,delivered?:[],pending?:[]} or null (refuse).
// Pending contents are recorded exactly once; their eventual claim is not
// part of this API and must itself be a checked cloud transaction.
export async function settleTowerClear(db,{owner,attemptId,floor,clearId,clearTimeMs,expectedCheckpoint,buildSave}={}){
  if(!int(owner)||!id(attemptId)||!id(clearId)||!int(floor,1,MAX_FLOOR)||!int(clearTimeMs)||
     !int(expectedCheckpoint,1,MAX_FLOOR)||typeof buildSave!=='function')return invalid();
  const prior=await findReceipt(db,owner,attemptId,floor);
  if(prior)return replay(prior,clearId,clearTimeMs);
  const [attempt,p,save]=await Promise.all([findAttempt(db,owner,attemptId),findProgress(db,owner),findSave(db,owner)]);
  const otherwiseReplay=async reason=>{
    const existing=await findReceipt(db,owner,attemptId,floor);
    return existing?replay(existing,clearId,clearTimeMs):conflict(reason);
  };
  if(!attempt||!p)return otherwiseReplay('attempt-not-found');
  if(attempt.closed)return otherwiseReplay('attempt-closed');
  if(attempt.next_floor!==floor)return otherwiseReplay('floor-out-of-order');
  if(!save||save.updated_at!==expectedCheckpoint)return otherwiseReplay('save-changed');
  const mode=attempt.mode;
  const payoutWeek=mode==='regular'?towerWeek(clearTimeMs):null;
  let entitled;
  if(mode==='regular'){
    entitled=!(await db.prepare(`SELECT 1 AS paid FROM tower_payout_receipts
      WHERE owner=? AND mode='regular' AND payout_week=? AND floor=? AND entitled=1`)
      .bind(owner,payoutWeek,floor).first());
  }else{
    // Start a repeatable 10-floor segment only at its first floor. The
    // account, not attempt/crew, owns the pending position across wipes.
    entitled=p.endless_next_payable===null?(floor-1)%10===0:p.endless_next_payable===floor;
  }
  const progress=advanceProgress(p,mode,floor,entitled);
  const next=await buildSave({envelope:save.envelope,savedAt:save.saved_at,checkpoint:save.updated_at,
    entitled,mode,runWeek:attempt.run_week,payoutWeek,floor,progress:{...progress}});
  if(!next)return otherwiseReplay('save-rejected');
  const {envelope,savedAt,delivered=[],pending=[]}=next;
  if(typeof envelope!=='string'||!envelope||!int(savedAt,save.saved_at+1)||
     !boundedGrants(delivered)||!boundedGrants(pending)||(!entitled&&(delivered.length||pending.length)))
    return conflict('invalid-save-result');
  const checkpoint=expectedCheckpoint+1;
  const receipt={attemptId,clearId,floor,mode,runWeek:attempt.run_week,payoutWeek,clearTimeMs,entitled,
    previousCheckpoint:expectedCheckpoint,checkpoint,progress,delivered,pending};
  const nonce=crypto.randomUUID();
  const published=JSON.stringify(receipt);
  const witness='EXISTS(SELECT 1 FROM tower_payout_receipts WHERE owner=? AND nonce=?)';
  // One D1 transaction. The receipt insert is the only gate; its random
  // nonce predicates every subsequent write. Exact original bytes plus
  // revision ensure no simultaneous PUT/settlement can be overwritten.
  const out=await db.batch([
    db.prepare(`INSERT INTO tower_payout_receipts
     (owner,attempt_id,floor,clear_id,clear_time_ms,mode,payout_week,entitled,nonce,receipt)
     SELECT a.owner,a.id,?,?,?,a.mode,?,?,?,? FROM tower_payout_attempts a
     JOIN tower_payout_progress p ON p.owner=a.owner
     JOIN saves s ON s.user_id=a.owner AND s.slot=1
     WHERE a.owner=? AND a.id=? AND a.closed=0 AND a.next_floor=? AND a.mode=?
       AND p.generation=? AND s.updated_at=? AND s.envelope=? AND s.saved_at=?
     ON CONFLICT(owner,attempt_id,floor) DO NOTHING RETURNING floor`)
      .bind(floor,clearId,clearTimeMs,payoutWeek,Number(entitled),nonce,published,owner,attemptId,floor,mode,
        p.generation,expectedCheckpoint,save.envelope,save.saved_at),
    db.prepare(`UPDATE saves SET envelope=?,saved_at=?,updated_at=?
      WHERE user_id=? AND slot=1 AND updated_at=? AND ${witness} RETURNING updated_at`)
      .bind(envelope,savedAt,checkpoint,owner,expectedCheckpoint,owner,nonce),
    db.prepare(`UPDATE tower_payout_attempts SET next_floor=?,closed=?
      WHERE owner=? AND id=? AND next_floor=? AND closed=0 AND ${witness} RETURNING next_floor`)
      .bind(floor+1,Number(mode==='regular'&&floor===100||floor===MAX_FLOOR),owner,attemptId,floor,owner,nonce),
    db.prepare(`UPDATE tower_payout_progress SET generation=generation+1,regular_best=?,endless_best=?,
      endless_segment_start=?,endless_next_payable=?
      WHERE owner=? AND generation=? AND ${witness} RETURNING generation`)
      .bind(progress.regularBest,progress.endlessBest,progress.endlessSegmentStart,progress.endlessNextPayable,
        owner,p.generation,owner,nonce)
  ]);
  const writes=out.map(resultsCount);
  if(writes.every(n=>n===1))return {ok:true,replayed:false,receipt:JSON.parse(published)};
  if(writes.some(Boolean))throw Error('Tower settlement invariant');
  const existing=await findReceipt(db,owner,attemptId,floor);
  if(existing)return replay(existing,clearId,clearTimeMs);
  const currentSave=await findSave(db,owner);
  if(currentSave?.updated_at!==expectedCheckpoint||currentSave.envelope!==save.envelope||currentSave.saved_at!==save.saved_at)
    return conflict('save-changed');
  const latest=await findAttempt(db,owner,attemptId);
  if(latest?.closed)return conflict('attempt-closed');
  return conflict(latest?.next_floor===floor?'checkpoint-conflict':'floor-out-of-order');
}
