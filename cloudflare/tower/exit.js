// Atomic forfeiture of a server-owned run. It can only settle costs, never a
// clear or reward. The runtime must obtain evidence from the authenticated,
// live server battle, not a request body.
const row=(db,owner)=>db.prepare('SELECT envelope,saved_at,updated_at FROM saves WHERE user_id=? AND slot=1').bind(owner).first();
const previous=(db,owner,attemptId)=>db.prepare('SELECT receipt FROM tower_payout_exits WHERE owner=? AND attempt_id=?').bind(owner,attemptId).first();
const fail=reason=>({ok:false,status:409,reason});
const replay=r=>({ok:true,replayed:true,receipt:JSON.parse(r.receipt)});

export async function settleTowerExit(db,{owner,attemptId,battle,expectedCheckpoint,at,saveAdapter}){
  if(!Number.isSafeInteger(owner)||owner<=0||typeof attemptId!=='string'||!attemptId||
     !Number.isSafeInteger(expectedCheckpoint)||expectedCheckpoint<1||expectedCheckpoint>=Number.MAX_SAFE_INTEGER)
    return fail('bad-exit-request');
  const old=await previous(db,owner,attemptId);
  if(old)return replay(old);
  const proof=battle.exitProof(at);
  if(!proof||proof.ownerId!==owner||proof.attemptId!==attemptId)return fail('not-an-owned-exit');
  const save=await row(db,owner);
  if(!save||save.updated_at!==expectedCheckpoint)return fail('save-changed');
  const current={envelope:save.envelope,savedAt:save.saved_at,checkpoint:expectedCheckpoint};
  const decoded=await saveAdapter.readCompatibleSave(current,proof);
  if(!decoded)return fail('save-incompatible');
  const next=await saveAdapter.buildCompatibleSave({current,proof,decoded,grants:[]});
  if(!next||next.delivered?.length||next.pending?.length)return fail('exit-save-rejected');
  const checkpoint=expectedCheckpoint+1,nonce=crypto.randomUUID();
  const receipt={attemptId,floor:proof.exitFloor,phase:proof.exitPhase,previousCheckpoint:expectedCheckpoint,checkpoint};
  const result=await db.batch([
    db.prepare(`INSERT INTO tower_payout_exits(owner,attempt_id,floor,nonce,receipt)
      SELECT a.owner,a.id,?,?,? FROM tower_payout_attempts a
      JOIN saves s ON s.user_id=a.owner AND s.slot=1
      WHERE a.owner=? AND a.id=? AND a.closed=0 AND a.next_floor=?
        AND s.envelope=? AND s.saved_at=? AND s.updated_at=?
      ON CONFLICT(owner,attempt_id) DO NOTHING RETURNING floor`)
      .bind(proof.exitFloor,nonce,JSON.stringify(receipt),owner,attemptId,proof.exitFloor,save.envelope,save.saved_at,expectedCheckpoint),
    db.prepare(`UPDATE saves SET envelope=?,saved_at=?,updated_at=? WHERE user_id=? AND slot=1 AND updated_at=?
      AND EXISTS(SELECT 1 FROM tower_payout_exits WHERE owner=? AND nonce=?) RETURNING updated_at`)
      .bind(next.envelope,next.savedAt,checkpoint,owner,expectedCheckpoint,owner,nonce),
    db.prepare(`UPDATE tower_payout_attempts SET closed=1 WHERE owner=? AND id=? AND closed=0
      AND EXISTS(SELECT 1 FROM tower_payout_exits WHERE owner=? AND nonce=?) RETURNING id`)
      .bind(owner,attemptId,owner,nonce)
  ]);
  const writes=result.map(x=>x.results?.length??0);
  if(writes.every(x=>x===1)){battle.leave(at);return {ok:true,replayed:false,receipt};}
  if(writes.some(Boolean))throw Error('Tower exit settlement invariant');
  const won=await previous(db,owner,attemptId);
  return won?replay(won):fail('save-changed');
}
