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
      // Since this actor can ONLY touch the test DB, an interrupted run can
      // be abandoned on cold start. Already committed receipts/gear survive.
      // Never use this shortcut in the production account Worker.
      const dangling=await db.prepare('SELECT id FROM tower_payout_attempts WHERE owner=? AND closed=0').bind(owner).first();
      if(dangling)await closeTowerReceiptAttempt(db,{owner,attemptId:dangling.id});
      this.runtime=createOwnerTowerRuntime({db,owner,saveAdapter:adapter,rewardSecret:env.TOWER_REWARD_SECRET});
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
