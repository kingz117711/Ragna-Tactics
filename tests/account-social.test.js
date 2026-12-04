import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {accountSocialAllowed,accountSocialRoute,purgeExpiredWhispers} from '../cloudflare/account-social.js';

const users=['AlphaOne','BetaTwo','GammaThree'];
const publicEnv={ACCOUNT_SOCIAL_ROLLOUT:'public'};
const bodyOf = response => response.json();
const baseTime=86_400_000*100;
const create=(migrate=true)=>{
  const db=new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../cloudflare/schema.sql',import.meta.url),'utf8'));
  const migration=readFileSync(new URL('../cloudflare/account-social.sql',import.meta.url),'utf8');
  if(migrate)db.exec(migration);
  users.forEach((username,i)=>db.prepare("INSERT INTO users VALUES (?,?,'PRIVATE','PRIVATE',0,?)").run(i+1,username,1));
  const d1 = {prepare(query){
    return {bind:(...args)=>{
      const stmt=db.prepare(query);
      // D1 binds positional indexes, node:sqlite binds explicitly numbered placeholders by key.
      const params=query.includes('?1')?[Object.fromEntries(args.map((arg,i)=>['?'+(i+1),arg]))]:args;
      return {first:async()=>stmt.get(...params)??null,all:async()=>({results:stmt.all(...params)}),run:async()=>stmt.run(...params)};
    }};
  },batch: list=>Promise.all(list.map(statement=>statement.all()))};
  const call=(path,{id=1,body,now=baseTime,env=publicEnv,method=body===undefined?'GET':'POST',headers}={})=>{
    const url=new URL(path,'https://api.example.test');
    const request=new Request(url,{method,body:body===undefined?undefined:JSON.stringify(body),headers:headers??{'Content-Type':'application/json'}});
    const user=id===null?null:{id,username:users[id-1],email:'private@example.test',token:'PRIVATE'};
    return accountSocialRoute({request,url,db:d1,user,env,now,headers:{},json:(value,status,headers)=>Response.json(value,{status,headers})});
  };
  const friends = (id,action,username,now) => call('/social/friends',{id,body:{action,username},now});
  const whisper = (id,username,text,now) => call('/social/whispers',{id,body:{username,text},now});
  const read = (id,username,before) => call('/social/whispers?username='+username+(before?'&before='+before:''),{id});
  const connect = async()=>{assert.equal((await friends(1,'request',users[1])).status,200);assert.equal((await friends(2,'accept',users[0])).status,200);};
  return {db,d1,call,friends,whisper,read,connect,migration};
};

test('rollout requires explicit mode and authenticated allowlisted identity; missing migration fails closed',async()=>{
  const {call}=create(false);
  assert.equal(accountSocialAllowed(publicEnv,null),false);
  assert.equal(accountSocialAllowed({}, {id:1}),false);
  assert.equal(accountSocialAllowed({ACCOUNT_SOCIAL_ROLLOUT:'allowlist',ACCOUNT_SOCIAL_ALLOWLIST:'11, 2'}, {id:1}),false);
  assert.equal(accountSocialAllowed({ACCOUNT_SOCIAL_ROLLOUT:'allowlist',ACCOUNT_SOCIAL_ALLOWLIST:'11, 2'}, {id:2}),true);
  assert.equal((await call('/social/friends',{env:{}})).status,404);
  assert.equal((await call('/social/friends',{id:null})).status,401);
  const migrated=create();
  const pilot={ACCOUNT_SOCIAL_ROLLOUT:'allowlist',ACCOUNT_SOCIAL_ALLOWLIST:'1, 2'};
  assert.equal((await migrated.call('/social/friends',{env:pilot,body:{action:'request',username:users[2]}})).status,404);
  assert.equal((await migrated.call('/social/friends',{env:pilot,body:{action:'request',username:users[1]}})).status,200);
  assert.equal((await migrated.call('/social/friends',{env:pilot,id:3})).status,404);
  const unavailable=await call('/social/friends');
  assert.equal(unavailable.status,503);
  assert.equal(unavailable.headers.get('Cache-Control'),'private, no-store');
});

test('accept and decline are recipient-only, the pair is unique, and returns only visible name and timestamp',async()=>{
  const {call,friends,db,migration}=create();
  assert.equal((await friends(1,'request','aLpHaOnE')).status,404);
  assert.equal((await friends(1,'request','beTAtWo')).status,200);
  assert.equal((await friends(2,'request',users[0])).status,404);
  assert.equal((await friends(1,'decline',users[1])).status,404);
  assert.equal((await friends(1,'accept',users[1])).status,404);
  assert.equal((await friends(2,'decline',users[0])).status,200);
  assert.equal((await friends(2,'accept',users[0])).status,404);
  assert.equal((await friends(1,'request',users[1])).status,200);
  assert.equal((await friends(2,'cancel',users[0])).status,404);
  assert.equal((await friends(1,'cancel',users[1])).status,200);
  assert.equal((await friends(1,'request',users[1])).status,200);
  db.exec(migration);
  const response=await friends(2,'accept',users[0]);
  assert.equal(response.status,200);
  const result=await bodyOf(response);
  assert.deepEqual(result,{friends:[{username:users[0],createdAt:baseTime}],incoming:[],outgoing:[],blocked:[]});
  assert.deepEqual((await bodyOf(await call('/social/friends',{id:3}))).friends,[]);
  assert.equal((await friends(1,'cancel',users[1])).status,404);
  assert.equal((await bodyOf(await call('/social/friends',{id:1}))).friends[0].username,users[1]);
  assert.equal((await friends(1,'remove',users[1])).status,200);
  assert.equal((await call('/social/friends',{method:'DELETE'})).status,405);
});

test('whispers are friends-only, are private both directions, and blocking purges messages and requests',async()=>{
  const {connect,call,friends,whisper,read,db}=create();
  const hidden=await bodyOf(await read(1,'NoSuchPlayer'));
  assert.deepEqual(await bodyOf(await read(1,users[1])),hidden);
  await connect();
  assert.deepEqual(await bodyOf(await read(1,users[1])),{messages:[],nextBefore:null});
  const posted=await whisper(1,users[1],'  Private hello  ');
  assert.equal(posted.status,201);
  const {message}=await bodyOf(posted);
  assert.deepEqual(message,{id:1,from:users[0],text:'Private hello',createdAt:baseTime});
  assert.deepEqual((await bodyOf(await read(2,users[0]))).messages,[message]);
  assert.deepEqual(await bodyOf(await read(3,users[0])),hidden);
  const blocked=await friends(2,'block',users[0]);
  assert.deepEqual((await bodyOf(blocked)).blocked,[{username:users[0],createdAt:baseTime}]);
  assert.deepEqual((await bodyOf(await call('/social/friends',{id:1}))).blocked,[]);
  for(const [id,other] of [[1,users[1]],[2,users[0]]]){
    assert.deepEqual(await bodyOf(await read(id,other)),hidden);
    assert.deepEqual(await bodyOf(await whisper(id,other,'inaccessible')),hidden);
    assert.deepEqual(await bodyOf(await friends(id,'request',other)),hidden);
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM account_whispers').get().n,0);
  assert.equal((await friends(2,'unblock',users[0])).status,200);
  assert.deepEqual(await bodyOf(await read(1,users[1])),hidden);
  await connect();
  assert.deepEqual((await bodyOf(await read(2,users[0]))).messages,[]);
  assert.equal((await friends(1,'request',users[2])).status,200);
  assert.equal((await friends(3,'block',users[0])).status,200);
  assert.deepEqual((await bodyOf(await call('/social/friends',{id:1}))).outgoing,[]);
});

test('validates content and cursor, rates per account even with concurrent and unavailable attempts',async()=>{
  const {connect,call,whisper,friends}=create();
  await connect();
  for(const text of ['', 'x'.repeat(501),'line\nbreak','a\u202eb']) assert.equal((await whisper(1,users[1],text)).status,400);
  assert.equal((await call('/social/whispers?username=BetaTwo&before=-1')).status,400);
  assert.equal((await call('/social/whispers',{body:{username:users[1],text:'x'.repeat(5000)}})).status,400);
  const parallel=await Promise.all(Array.from({length:25},()=>whisper(1,users[1],'rate check')));
  assert.equal(parallel.filter(r=>r.status===201).length,20);
  const throttled=parallel.find(r=>r.status===429);
  assert.equal(throttled.headers.get('Retry-After'),'60');
  assert.equal((await whisper(2,users[0],'independent account')).status,201);
  assert.equal((await whisper(1,users[1],'new window',baseTime+60_000)).status,201);
  const misses=await Promise.all(Array.from({length:10},()=>friends(3,'request','MissingName')));
  assert.equal(misses.every(r=>r.status===404),true);
  assert.equal((await friends(3,'request','MissingName')).status,429);
});

test('history is bounded, chronological, cursor-based and expires without leaking old content',async()=>{
  const {connect,call,read,db,d1,whisper,friends}=create();
  await connect();
  const ins=db.prepare("INSERT INTO account_whispers(user_low_id,user_high_id,sender_id,body,created_at) VALUES (1,2,1,?,?)");
  for(let i=1;i<=108;i++)ins.run('Message '+i,baseTime);
  assert.equal(db.prepare('SELECT count(*) AS n FROM account_whispers').get().n,100);
  let page=await bodyOf(await read(1,users[1]));
  assert.equal(page.messages.length,30);
  assert.equal(page.messages[0].id,79);
  assert.equal(page.messages.at(-1).id,108);
  assert.equal(page.nextBefore,79);
  page=await bodyOf(await read(2,users[0],79));
  assert.equal(page.messages.at(-1).id,78);
  assert.equal(page.messages[0].id,49);
  assert.equal((await bodyOf(await call('/social/whispers?username=BetaTwo',{now:baseTime+30*86_400_000}))).messages.length,0);
  assert.equal((await purgeExpiredWhispers(d1,baseTime+30*86_400_000)).changes,100);
  await whisper(2,users[0],'delete on remove');
  await friends(1,'remove',users[1]);
  assert.equal(db.prepare('SELECT count(*) AS n FROM account_whispers').get().n,0);
});
