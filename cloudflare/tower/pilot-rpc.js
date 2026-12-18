// Authentication seam for the owner-only pilot. This module does not mount a
// public route or bind a production Durable Object. The actual namespace must
// supply a durable, fully tested owner runtime and handle interrupted locks.
const actions=new Set(['progress','start','ready','frame','settle','next','leave','claim']);
const hasFields=(o,keys)=>Object.keys(o).every(k=>keys.includes(k));
const allowed={
  progress:[],start:['mode','floor','party','expectedCheckpoint'],ready:['attemptId'],
  frame:['attemptId','previousRev','orders','clockMode'],settle:['attemptId','floor','expectedCheckpoint'],
  next:['attemptId','settledCheckpoint'],leave:['attemptId','expectedCheckpoint'],
  claim:['attemptId','floor','itemIndex','expectedCheckpoint']
};
const json=(body,status)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
async function readBounded(request,maxBytes=8192){
  if(!request.body)return {};
  const chunks=[],reader=request.body.getReader();let size=0;
  try{
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>maxBytes){await reader.cancel();throw RangeError('request-too-large');}
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  return size?JSON.parse(await new Blob(chunks).text()):{};
}
export async function towerPilotRpc(request,env,authenticate){
  if(env.TOWER_OWNER_LIVE_TEST!=='1'||typeof env.TOWER_OWNER?.idFromName!=='function'||
     !/^[1-9][0-9]{0,14}$/.test(String(env.TOWER_PILOT_OWNER_ID??'')))return json({ok:false,reason:'not-found'},404);
  if(request.method!=='POST')return json({ok:false,reason:'method-not-allowed'},405);
  const found=new URL(request.url).pathname.match(/^\/tower-pilot\/v1\/([a-z]+)$/);
  if(!found||!actions.has(found[1]))return json({ok:false,reason:'not-found'},404);
  const user=await authenticate(request),owner=Number(env.TOWER_PILOT_OWNER_ID);
  if(!user||user.id!==owner)return json({ok:false,reason:'not-found'},404);
  let payload;
  try{payload=await readBounded(request);}
  catch(e){return e instanceof RangeError?json({ok:false,reason:'request-too-large'},413):json({ok:false,reason:'bad-input'},400);}
  const action=found[1];
  if(!payload||typeof payload!=='object'||Array.isArray(payload)||!hasFields(payload,allowed[action]))
    return json({ok:false,reason:'bad-input'},400);
  if(action==='frame'&&payload.clockMode!==undefined&&payload.clockMode!=='visible'&&payload.clockMode!=='resume')
    return json({ok:false,reason:'bad-clock-mode'},400);
  if(action==='frame'&&payload.orders!==undefined&&
     (!Array.isArray(payload.orders)||payload.orders.length>8||payload.orders.some(order=>
       !order||typeof order!=='object'||Array.isArray(order)||
       !hasFields(order,['seq','type','ids','point','targetTowerId','skillId','allyId','individual']))))
    return json({ok:false,reason:'bad-order-batch'},400);
  // All account identity and reader capability comes from the authenticated
  // request. Never copy a client owner ID, snapshot, timestamp, seed or proof.
  const query=new URL(request.url).searchParams;
  const readers={
    gearEnchant:query.get('gearEnchantProtocol')==='1',card:query.get('cardSaveProtocol')==='2',
    checkpoint:query.get('checkpoint')==='1',tavern:query.get('tavernProtocol')==='1',
    armory:query.get('armoryReader')==='1',mixedEnchant:query.get('mixedEnchantReader')==='1',
    fieldCard:query.get('fieldCardSaveProtocol')==='1',catchUp:query.get('jobCatchUpReader')==='1'
  };
  const stub=env.TOWER_OWNER.get(env.TOWER_OWNER.idFromName('tower-v1-owner:'+owner));
  return stub.fetch('https://tower.internal/v1',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({owner,action,payload,readers})});
}
