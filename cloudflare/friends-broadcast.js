import {accountSocialAllowed} from './account-social.js';

const HISTORY_MS=30*86_400_000;
const COOLDOWN_MS=5000;
const PAGE_LIMIT=50;
const MAX_BODY_BYTES=4096;
const UNSAFE_TEXT=/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u;
const sql=(db,q,...params)=>db.prepare(q).bind(...params);

export function friendsBroadcastAllowed(env,user) {
  return env?.ACCOUNT_FRIENDS_BROADCAST_ENABLED==='1'&&accountSocialAllowed(env,user);
}
export async function purgeExpiredFriendsBroadcasts(db,now=Date.now()) {
  try {
    return await sql(db,'DELETE FROM account_friends_broadcasts WHERE created_at<=?',now-HISTORY_MS).run();
  } catch(error) {
    // An uninstalled additive migration must not stop other existing cleanup jobs.
    if(/no such table:\s*(?:main\.)?account_friends_broadcasts\b/i.test(String(error?.message)))return null;
    throw error;
  }
}

function audienceFilter(env) {
  if(env.ACCOUNT_SOCIAL_ROLLOUT==='public')return '';
  return ','+String(env.ACCOUNT_SOCIAL_ALLOWLIST??'').split(',').map(s=>s.trim())
    .filter(s=>/^[1-9]\d*$/.test(s)&&Number.isSafeInteger(Number(s))).join(',')+',';
}

async function readText(request) {
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'')
      || !request.body || Number(request.headers.get('Content-Length'))>MAX_BODY_BYTES)return null;
  const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let total=0,raw='';
  try {
    for(;;) {
      const chunk=await reader.read();
      if(chunk.done)break;
      total+=chunk.value.byteLength;
      if(total>MAX_BODY_BYTES){await reader.cancel();return null;}
      raw+=decoder.decode(chunk.value,{stream:true});
    }
    const body=JSON.parse(raw+decoder.decode());
    if(typeof body?.text!=='string'||Object.keys(body).length!==1||UNSAFE_TEXT.test(body.text))return null;
    const text=body.text.trim();
    return text&&Array.from(text).length<=200?text:null;
  }catch {return null;}
  finally {reader.releaseLock();}
}

// ?1 is a server-authenticated account id, ?2 is a normalized server rollout list.
// Friendship and block authorization are always evaluated in the data statement.
const eligible=`WITH peers(peer, since) AS (
  SELECT user_high_id,created_at FROM account_friendships WHERE user_low_id=?1
  UNION ALL SELECT user_low_id,created_at FROM account_friendships WHERE user_high_id=?1
), eligible(peer,since) AS (
  SELECT p.peer,p.since FROM peers p WHERE (?2='' OR instr(?2, ','||p.peer||',')>0)
    AND NOT EXISTS (SELECT 1 FROM account_friend_blocks WHERE
      (blocker_id=?1 AND blocked_id=p.peer) OR (blocker_id=p.peer AND blocked_id=?1))
)`;

async function latest(db,id,filter,now) {
  const result=await sql(db,`${eligible},
    sources(peer,since) AS (SELECT ?1,-1 UNION ALL SELECT peer,since FROM eligible)
    SELECT m.id,u.username,m.body AS text,m.created_at AS createdAt,m.sender_id=?1 AS own
    FROM sources JOIN account_friends_broadcasts m ON m.sender_id=sources.peer
    JOIN users u ON u.id=m.sender_id
    WHERE m.created_at>?3 AND (
      m.sender_id=?1 OR (sources.since<m.created_at AND
        EXISTS (SELECT 1 FROM json_each(m.audience) WHERE value=?1)))
    ORDER BY m.id DESC LIMIT ?4`,id,filter,now-HISTORY_MS,PAGE_LIMIT).all();
  return (result.results??[]).reverse().map(({own,...row})=>({...row,isSelf:Boolean(own)}));
}

export async function friendsBroadcastRoute({request,db,user,env,json,headers,now=Date.now()}) {
  const reply=(body,status=200,extra={})=>json(body,status,{...headers,'Cache-Control':'private, no-store',...extra});
  if(!user)return reply({error:'Sign in to use Friends Chat.'},401);
  if(!friendsBroadcastAllowed(env,user))return reply({error:'Friends Chat is unavailable.'},404);
  const filter=audienceFilter(env);
  try {
    if(request.method==='GET')return reply({messages:await latest(db,user.id,filter,now)});
    if(request.method!=='POST')return reply({error:'Method not allowed.'},405,{Allow:'GET, POST'});
    const text=await readText(request);
    if(!text)return reply({error:'Enter a single-line message of 1–200 characters.'},400);
    // A send stores a single bounded row, not a row per recipient. Joining a
    // friendship later never grants access to a prior broadcast. Strict
    // timestamps also keep removed-and-readded friendships from regaining it.
    const sent=await sql(db,`${eligible}, snapshot(audience) AS (
        SELECT json_group_array(peer) FROM (
          SELECT peer FROM eligible WHERE since<?4 ORDER BY peer LIMIT 100
        )
      )
      INSERT INTO account_friends_broadcasts(sender_id,body,created_at,audience)
      SELECT ?1,?3,?4,audience FROM snapshot
       WHERE json_array_length(audience)>0 AND NOT EXISTS (
         SELECT 1 FROM account_friends_broadcasts WHERE sender_id=?1 AND created_at>?5
       )
      RETURNING id`,user.id,filter,text,now,now-COOLDOWN_MS).first();
    if(!sent){
      const recent=await sql(db,'SELECT 1 AS yes FROM account_friends_broadcasts WHERE sender_id=? AND created_at>? LIMIT 1',
        user.id,now-COOLDOWN_MS).first();
      if(recent)return reply({error:'Wait a few seconds before sending another message.'},429,{'Retry-After':'5'});
      return reply({error:'Add an accepted friend before using Friends Chat.'},409);
    }
    return reply({messages:await latest(db,user.id,filter,now)},201);
  } catch(error) {
    if(/no such table:\s*(?:main\.)?account_(?:friends_broadcasts|friendships|friend_blocks)\b/i.test(String(error?.message))){
      return reply({error:'Friends Chat is not ready yet.'},503);
    }
    throw error;
  }
}
