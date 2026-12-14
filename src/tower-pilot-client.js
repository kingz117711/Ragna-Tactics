// Game network adapter for the owner-only server pilot. All rewards, clocks
// and clear results come from the Worker, never a browser frame.
const READER_QUERY='checkpoint=1&gearEnchantProtocol=1&cardSaveProtocol=2&tavernProtocol=1&armoryReader=1&fieldCardSaveProtocol=1&mixedEnchantReader=1&jobCatchUpReader=1';
const ORDER_FIELDS=['type','ids','point','targetTowerId','skillId','allyId','individual'];
export function towerPilotClient({apiBase,token,fetchImpl=fetch,onFrame=()=>{},visible=()=>!globalThis.document?.hidden,requestTimeoutMs=8000}){
  if(typeof apiBase!=='string'||!apiBase||typeof token!=='string'||!token)throw TypeError('Missing Tower session');
  let frame=null,receipt=null,queue=[],lastOrder=0,tail=Promise.resolve();
  let clockProtocol=false,visibilityEpoch=1,confirmedVisibility=0;
  const serialize=fn=>{const p=tail.then(fn);tail=p.catch(()=>{});return p;};
  async function call(action,body={}){
    const response=await fetchImpl(apiBase.replace(/\/+$/,'')+'/tower-pilot/v1/'+action+'?'+READER_QUERY,{
      method:'POST',signal:AbortSignal.timeout(action==='frame'?Math.min(4500,requestTimeoutMs):requestTimeoutMs),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)
    });
    let data;
    try{data=await response.json();}catch{return {ok:false,status:response.status,reason:'invalid-pilot-response'};}
    return {...data,status:response.status};
  }
  function apply(remote){
    if(!remote)return;
    if(frame?.attemptId!==remote.attemptId){
      queue=[];lastOrder=remote.sequence;receipt=null;
    }
    frame=remote;
    queue=queue.filter(order=>order.seq>frame.sequence);
    lastOrder=Math.max(lastOrder,frame.sequence);
    onFrame(structuredClone(frame));
  }
  function reset(){frame=null;queue=[];lastOrder=0;receipt=null;onFrame(null);}
  const active=fn=>{
    if(!frame)return Promise.resolve({ok:false,reason:'no-active-tower'});
    return fn(frame);
  };
  return Object.freeze({
    getFrame:()=>frame&&structuredClone(frame),
    getReceipt:()=>receipt&&structuredClone(receipt),
    markVisibilityChange(){visibilityEpoch++;},
    async progress(){return serialize(async()=>{
      const r=await call('progress');
      if(r.ok){
        clockProtocol=r.clockProtocol===1;
        if(r.frame){
          apply(r.frame);
          const recovered=r.receipt;
          if(r.frame.phase==='cleared'&&recovered?.attemptId===r.frame.attemptId&&recovered.floor===r.frame.floor&&
             Number.isSafeInteger(recovered.checkpoint)&&recovered.checkpoint>0)receipt=recovered;
        }else if(frame)reset();
      }
      return r;
    });},
    async start({mode,floor,party,expectedCheckpoint}){return serialize(async()=>{
      const r=await call('start',{mode,floor,party:[...party],expectedCheckpoint});
      if(r.ok){if(r.clockProtocol===1)clockProtocol=true;apply(r.frame);}return r;
    });},
    ready(){return serialize(()=>active(async f=>{
      const epoch=visibilityEpoch;
      const r=await call('ready',{attemptId:f.attemptId});
      if(r.ok){
        apply(r.frame);
        if(!r.replayed&&visible()&&epoch===visibilityEpoch)confirmedVisibility=epoch;
      }
      return r;
    }));},
    order(order){
      if(frame?.phase!=='combat'||!order||typeof order!=='object'||queue.length>=24)return false;
      const clean=Object.fromEntries(ORDER_FIELDS.filter(key=>Object.hasOwn(order,key)).map(key=>[key,structuredClone(order[key])]));
      queue.push({...clean,seq:++lastOrder});return true;
    },
    pulse(){return serialize(()=>active(async f=>{
      if(!visible())return {ok:true,paused:true};
      const epoch=visibilityEpoch,rebasing=epoch!==confirmedVisibility;
      const r=await call('frame',{attemptId:f.attemptId,previousRev:f.revision,orders:queue.slice(0,8),
        ...(clockProtocol?{clockMode:rebasing?'resume':'visible'}:{})});
      // A conflict did not execute the clock change. Keep the resume marker
      // until an accepted pulse, including on a dropped HTTP response.
      if(r.ok&&visible()&&epoch===visibilityEpoch)confirmedVisibility=epoch;
      // A retry after a lost response will be a revision conflict with an
      // authoritative ack cursor; remove precisely the consumed prefix.
      if(r.ok||r.conflict)apply(r.frame);
      return r;
    }));},
    settle(expectedCheckpoint){return serialize(()=>active(async f=>{
      if(f.phase!=='cleared')return {ok:false,reason:'floor-not-cleared'};
      const r=await call('settle',{attemptId:f.attemptId,floor:f.floor,expectedCheckpoint});
      if(r.ok)receipt=r.receipt;
      return r;
    }));},
    next(confirmedCheckpoint){return serialize(()=>active(async f=>{
      if(!receipt||receipt.checkpoint!==confirmedCheckpoint||receipt.floor!==f.floor)
        return {ok:false,reason:'confirm-save-first'};
      const r=await call('next',{attemptId:f.attemptId,settledCheckpoint:confirmedCheckpoint});
      if(r.ok){const f=r.frame;receipt=null;queue=[];if(f?.phase==='complete')reset();else apply(f);}
      return r;
    }));},
    leave(expectedCheckpoint){return serialize(()=>active(async f=>{
      const r=await call('leave',{attemptId:f.attemptId,expectedCheckpoint});
      if(r.ok)reset();return r;
    }));},
    claim({attemptId,floor,itemIndex,expectedCheckpoint}){
      return serialize(()=>call('claim',{attemptId,floor,itemIndex,expectedCheckpoint}));
    }
  });
}
