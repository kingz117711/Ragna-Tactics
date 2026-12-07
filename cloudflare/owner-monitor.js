import {ownerLoginMetadataEnabled,readOwnerLoginMetadata} from './owner-login-metadata.js';
// Account monitoring is separate from gameplay GM tools. No monitoring writes.
export const OWNER_MONITOR_PATH = '/owner-monitor/registrations';
export const OWNER_DETAIL_PATH = '/owner-monitor/account';
const HOUR=3600000, DAY=24*HOUR, MYT=8*HOUR;
const malaysiaDay=ms=>new Date(ms+MYT).toISOString().slice(0,10);

function ownerId(env) {
  const value=env.GM_OWNER_MONITOR_ID;
  return env.GM_OWNER_MONITOR_ENABLED==='1'&&typeof value==='string'&&
    /^[1-9][0-9]{0,15}$/.test(value)&&Number.isSafeInteger(Number(value))?Number(value):null;
}
export function ownerMonitorAllowed(env,user) {
  const id=ownerId(env);
  return id!==null&&user?.id===id&&user.isGm===1&&user.expiresAt>Date.now();
}

const timestamp=value=>Number.isSafeInteger(value)&&value>=0&&value<=8.64e15;
const goodId=value=>typeof value==='string'&&/^[1-9][0-9]{0,15}$/.test(value)&&Number.isSafeInteger(Number(value));

async function accountDetail(db,url,send,decode,version,maxLevel,env) {
  const keys=[...url.searchParams.keys()];
  const id=url.searchParams.get('id'),slot=url.searchParams.get('slot');
  if(keys.length!==2||new Set(keys).size!==2||!goodId(id)||!/^[1-3]$/.test(slot??''))return send({error:'Invalid account query.'},400);
  const accountId=Number(id),saveSlot=Number(slot);
  const account=await db.prepare('SELECT created_at AS registeredAt FROM users WHERE id=?').bind(accountId).first();
  if(!account)return send({error:'Account not found.'},404);
  if(!timestamp(account.registeredAt))throw Error('Invalid registration time.');
  const result={accountId,registeredAt:account.registeredAt,slot:saveSlot,checkpointState:'none',checkpointAt:null,rosterSize:null,highestBaseLevel:null};
  if(saveSlot!==1){
    const single=await db.prepare('SELECT user_id FROM user_registration WHERE user_id=?').bind(accountId).first();
    if(single)return send({error:'Save slot unavailable.'},404);
  }
  if(ownerLoginMetadataEnabled(env))Object.assign(result,await readOwnerLoginMetadata(db,accountId));
  const row=await db.prepare('SELECT envelope, updated_at AS checkpointAt FROM saves WHERE user_id=? AND slot=?').bind(accountId,saveSlot).first();
  if(!row)return send(result,200);
  result.checkpointAt=timestamp(row.checkpointAt)?row.checkpointAt:null;
  result.checkpointState='unavailable';
  try{
    const envelope=await decode(row.envelope);
    const roster=envelope?.state?.characters;
    if(envelope?.format==='ragna-tactics'&&envelope.version===version&&Array.isArray(roster)&&roster.length>=2&&roster.length<=5&&
       roster.every(c=>Number.isInteger(c?.level)&&c.level>=1&&c.level<=maxLevel)){
      result.checkpointState='available';
      result.rosterSize=roster.length;result.highestBaseLevel=Math.max(...roster.map(c=>c.level));
    }
  }catch{/* An unreadable save is not missing, and its bytes never leave the Worker. */}
  return send(result,200);
}

export async function ownerMonitorRoute({request,url,env,db,resolveUser,json,detail=false,decode,saveVersion,maxLevel}) {
  const origin=request.headers.get('Origin');
  const allowed=String(env.GM_OWNER_ALLOWED_ORIGIN||env.ALLOWED_ORIGINS||'').split(',').map(value=>value.trim()).filter(Boolean);
  const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Origin, Authorization'};
  const send=(data,status)=>json(data,status,headers);
  if(origin&&!allowed.includes(origin))return send({error:'Origin not allowed.'},403);
  if(origin)headers['Access-Control-Allow-Origin']=origin;
  if(ownerId(env)===null||(detail&&env.GM_OWNER_DETAIL_ENABLED!=='1'))return send({error:'Monitoring unavailable.'},404);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{
    ...headers,'Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Allow-Headers':'Authorization',
  }});
  if(request.method!=='GET')return send({error:'Monitoring is read-only.'},405);
  if(!db)return send({error:'Monitoring unavailable.'},503);
  try{
    const user=await resolveUser();
    if(!user||user.expiresAt<=Date.now())return send({error:'Not signed in.'},401);
    if(!ownerMonitorAllowed(env,user))return send({error:'Monitoring unavailable.'},403);
    if(detail)return await accountDetail(db,url,send,decode,saveVersion,maxLevel,env);
    const keys=[...url.searchParams.keys()];
    const today=malaysiaDay(Date.now()),day=url.searchParams.get('day')??today;
    const start=/^\d{4}-\d{2}-\d{2}$/.test(day)?Date.parse(day+'T00:00:00+08:00'):NaN;
    const after=url.searchParams.get('after')??'0',limit=url.searchParams.get('limit')??'25';
    if(new Set(keys).size!==keys.length||keys.some(k=>!['day','after','limit'].includes(k))||
      !Number.isFinite(start)||malaysiaDay(start)!==day||day>today||
      !/^\d{1,16}$/.test(after)||!Number.isSafeInteger(Number(after))||
      !/^\d{1,2}$/.test(limit)||+limit<1||+limit>50)return send({error:'Invalid registration query.'},400);
    const end=start+DAY;
    // One transactional read snapshot per response; no session, profile, or save fields.
    const [metrics,page]=await db.batch([
      db.prepare('SELECT COUNT(*) AS total, COUNT(CASE WHEN created_at>=? AND created_at<? THEN 1 END) AS registered FROM users').bind(start,end),
      db.prepare('SELECT id AS accountId,created_at AS registeredAt FROM users WHERE id>? AND created_at>=? AND created_at<? ORDER BY id LIMIT ?').bind(+after,start,end,+limit+1),
    ]);
    const result=page.results,registrations=result.slice(0,+limit);
    return send({timezone:'Asia/Kuala_Lumpur',day,maxDay:today,totalRetainedAccounts:metrics.results[0].total,
      registeredOnDay:metrics.results[0].registered,loginHistory:ownerLoginMetadataEnabled(env)?'latest-password-only':'not-tracked',
      ...(env.GM_OWNER_DETAIL_ENABLED==='1'?{detailEnabled:true}:{}),
      registrations,nextAfter:result.length>+limit?registrations.at(-1).accountId:null},200);
  }catch{
    return send({error:'Monitoring unavailable. Try again.'},503);
  }
}
