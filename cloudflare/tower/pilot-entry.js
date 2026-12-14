// This is NOT the production account Worker entry point. The owner test may
// only run with a separately provisioned Tower sandbox database binding. The
// owner earns and keeps their items in the sandbox save, never production.
import accountWorker,{readStoredEnvelope} from '../worker.js';
import {createOwnerTowerRuntime} from './owner-runtime.js';
import {towerCloudSaveAdapter} from './save-adapter.js';
import {closeTowerReceiptAttempt} from './receipt.js';
import {claimTowerPendingGear,grantPendingTowerGear} from './pending-gear.js';
import {encodeSave} from '../../src/persistence.js';
import {encodeCloudEnvelope} from '../../src/save-compression.js';
import {unwrapTavernRow} from '../../src/tavern-save-protocol.js';

const ownerFor=env=>/^[1-9][0-9]{0,14}$/.test(String(env.TOWER_PILOT_OWNER_ID??''))?Number(env.TOWER_PILOT_OWNER_ID):null;
const reply=(message)=>Response.json(message,{status:message.status??(message.ok?200:409),headers:{'Cache-Control':'private, no-store'}});
const disabled=()=>reply({ok:false,status:503,reason:'Tower sandbox is not configured.'});

export default {
  fetch(request,env){
    if(!env.TOWER_SANDBOX_DB||env.TOWER_SANDBOX_ONLY!=='1'||env.DB)return disabled();
    const path=new URL(request.url).pathname.replace(/\/+$/,'');
    if(path==='/auth/register'&&request.method==='POST'&&(!env.TOWER_SANDBOX_BOOTSTRAP_SECRET||
       request.headers.get('X-Tower-Sandbox-Bootstrap')!==env.TOWER_SANDBOX_BOOTSTRAP_SECRET))
      return reply({ok:false,status:404,reason:'Test account registration is closed.'});
    return accountWorker.fetch(request,{...env,DB:env.TOWER_SANDBOX_DB});
  }
};

export class TowerSandboxOwner {
  constructor(ctx,env){
    this.ctx=ctx;this.env=env;this.runtime=null;
    this.chain=Promise.resolve();
  }
  fetch(request){
    const next=this.chain.then(()=>this.handle(request)); this.chain=next.catch(()=>{});return next;
  }
  async handle(request){
    const env=this.env,db=env.TOWER_SANDBOX_DB,owner=ownerFor(env);
    if(!db||env.DB||env.TOWER_SANDBOX_ONLY!=='1'||env.TOWER_OWNER_LIVE_TEST!=='1'||!owner||!env.TOWER_REWARD_SECRET)
      return disabled();
    if(request.method!=='POST'||new URL(request.url).hostname!=='tower.internal')return reply({ok:false,status:404});
    const {owner:inbound,action,payload,readers}=await request.json();
    if(inbound!==owner)return reply({ok:false,status:404});
    const adapter=towerCloudSaveAdapter({readEnvelope:readStoredEnvelope,capabilities:readers});
    if(!this.runtime){
      const saved=await this.ctx.storage.get('tower-checkpoint-v1');
      const dangling=await db.prepare('SELECT id, mode, admitted_checkpoint, next_floor FROM tower_payout_attempts WHERE owner=? AND closed=0').bind(owner).first();
      const checkpointMatches=row=>{
        const run=saved?.battle?.fight?.run;
        return !!(row&&run&&saved.version===1&&saved.owner===owner&&saved.attemptId===row.id&&
          saved.mode===row.mode&&saved.admittedRevision===row.admitted_checkpoint&&
          (row.next_floor===run.floor||(run.phase==='cleared'&&saved.battle.proof?.clearFloor===run.floor&&row.next_floor===run.floor+1)));
      };
      let resumeRow=checkpointMatches(dangling)?dangling:null;
      // Weekly Floor 100 closes its D1 attempt in the same transaction that
      // commits the receipt. Keep this terminal clear replayable after eviction.
      if(!resumeRow&&!dangling&&saved?.owner===owner&&saved?.battle?.proof?.clearFloor===100&&saved.mode==='regular'){
        const closed=await db.prepare('SELECT id,mode,admitted_checkpoint,next_floor FROM tower_payout_attempts WHERE owner=? AND id=? AND closed=1').bind(owner,saved.attemptId).first();
        if(checkpointMatches(closed))resumeRow=closed;
      }
      let restored=resumeRow?saved:null;
      const proof=restored?.battle?.proof;
      const cleared=restored?.battle?.fight?.run?.phase==='cleared';
      if(cleared&&proof?.ownerId===owner&&proof.attemptId===resumeRow.id&&resumeRow.next_floor===proof.clearFloor+1){
        // Resolve the split-write window without another account save or roll.
        const paid=await db.prepare(`SELECT receipt,clear_id,clear_time_ms FROM tower_payout_receipts
          WHERE owner=? AND attempt_id=? AND floor=?`).bind(owner,proof.attemptId,proof.clearFloor).first();
        const clearId='floor-'+proof.clearFloor;
        if(paid?.clear_id===clearId&&paid.clear_time_ms===proof.clearAt){
          const receipt=JSON.parse(paid.receipt);
          if(receipt.attemptId===proof.attemptId&&receipt.floor===proof.clearFloor&&receipt.clearId===clearId&&receipt.clearTimeMs===proof.clearAt)
            restored={...restored,receipt,settledFloor:proof.clearFloor};
        }
      }
      if(dangling&&!restored)await closeTowerReceiptAttempt(db,{owner,attemptId:dangling.id});
      if(saved&&!restored)await this.ctx.storage.delete('tower-checkpoint-v1');
      this.runtime=createOwnerTowerRuntime({db,owner,saveAdapter:adapter,rewardSecret:env.TOWER_REWARD_SECRET,restored,
        writeCheckpoint:record=>record?this.ctx.storage.put('tower-checkpoint-v1',record):this.ctx.storage.delete('tower-checkpoint-v1')});
    }
    if(action==='claim'){
      const out=await claimTowerPendingGear(db,{owner,...payload,buildSave:async(current,grant)=>{
        if((await this.runtime.call('progress')).frame)return null;
        const decoded=await adapter.readCompatibleSave(current);
        if(!decoded)return null;
        const granted=grantPendingTowerGear(decoded.state,grant);
        if(!granted)return null;
        const savedAt=Math.max(current.savedAt,decoded.original.savedAt)+1;
        const json=encodeSave(granted.state,savedAt);
        const raw=decoded.raw,inner=unwrapTavernRow(raw);
        const tavernPrefix=raw.slice(0,raw.length-inner.length);
        const generation=inner.match(/^rt-card-v[^:]+:/)?.[0]??'';
        const body=inner.slice(generation.length);
        const compressed=body.startsWith('rt-gzip-v1:')?await encodeCloudEnvelope(JSON.parse(json)):null;
        return {envelope:tavernPrefix+generation+(compressed?'rt-gzip-v1:'+compressed.data:json),uid:granted.gear.uid,savedAt};
      }});
      return reply(out);
    }
    return reply(await this.runtime.call(action,payload));
  }
}
