import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {accountGuildRoute} from '../cloudflare/account-guilds.js';
import {guildChatRoute} from '../cloudflare/guild-chat.js';
import worker from '../cloudflare/worker.js';
import {guildPilotAccess} from '../cloudflare/guild-access.js';

const DAY=86_400_000;
const NOW=3*DAY;
const json=(body,status,headers)=>new Response(JSON.stringify(body),{status,headers});
function fixture({chat=true}={}) {
  const sql=new DatabaseSync(':memory:'); sql.exec('PRAGMA foreign_keys=ON;');
  for(const path of ['schema.sql','registration.sql','guild.sql',...(chat?['guild-chat.sql']:[])]) {
    let contents;
    try { contents=readFileSync(new URL('../cloudflare/'+path,import.meta.url),'utf8'); }
    catch (error) {
      if (error.code!=='ENOENT') throw error;
      contents=readFileSync(new URL('../fixtures/'+path,import.meta.url),'utf8');
    }
    sql.exec(contents);
  }
  const names={1:'RubyLead',2:'Sapphire',3:'AmberFox',4:'JadeWing',5:'CopperFox'};
  for (const [id,name] of Object.entries(names)) sql.prepare('INSERT INTO users (id,username,password_hash,salt,created_at) VALUES (?,?,?, ?,0)').run(Number(id),name,'test hash','salt');
  sql.exec(`INSERT INTO account_guilds VALUES (1,'Ruby Guild',1,1),(2,'Amber Guild',3,1);
    INSERT INTO account_guild_members VALUES (1,1,1),(2,1,1),(3,2,1),(4,2,1);`);
  const stmt=(query,args=[])=>({
    bind:(...next)=>stmt(query,next),
    first:async()=>sql.prepare(query).get(...args),
    all:async()=>({results:sql.prepare(query).all(...args)}),
    run:async()=>({meta:{changes:sql.prepare(query).run(...args).changes}}),
    batch:()=>query.trim().toUpperCase().startsWith('SELECT')
      ? {results:sql.prepare(query).all(...args)}
      : {meta:{changes:sql.prepare(query).run(...args).changes}},
  });
  const db={prepare:stmt,async batch(statements){
    sql.exec('BEGIN'); try{const result=statements.map(s=>s.batch());sql.exec('COMMIT');return result;}
    catch(error){sql.exec('ROLLBACK');throw error;}
  }};
  const user=id=>id ? {id,username:names[id]} : null;
  const chatCall=async(id,body,now=NOW,options={})=>{
    const request=new Request('https://game.test/guild/chat?guildId=2&after=99999',{
      method:body===undefined?'GET':'POST',
      ...(body===undefined?{}:{body:JSON.stringify(body),headers:{'Content-Type':'application/json'}}),
      ...options,
    });
    const reply=await guildChatRoute({request,db,user:user(id),json,headers:{},now});
    return {status:reply.status,body:await reply.json(),headers:reply.headers};
  };
  const guildCall=async(id,body)=>{
    const request=new Request('https://game.test/guild',{method:'POST',body:JSON.stringify(body)});
    return accountGuildRoute(request,db,user(id),json,{});
  };
  return {sql,db,chatCall,guildCall};
}

test('guild chat denies guests and nonmembers, hides other guilds, and returns a private bounded subset',async()=>{
  const {sql,chatCall}=fixture();
  assert.equal((await chatCall(null)).status,401);
  assert.equal((await chatCall(5)).status,403);
  assert.equal((await chatCall(5,{text:'No'})).status,403);
  assert.deepEqual((await chatCall(2)).body,{messages:[]});
  assert.equal((await chatCall(3,{text:'Other guild only'})).status,201);
  const reply=await chatCall(1,{text:'Ruby only',guildId:2});
  assert.equal(reply.status,201);
  assert.equal(reply.headers.get('Cache-Control'),'private, no-store');
  assert.equal(reply.body.messages[0].isSelf,true);
  assert.deepEqual((await chatCall(2)).body.messages.map(({id,...message})=>message),[{username:'RubyLead',text:'Ruby only',createdAt:NOW,isSelf:false}]);
  assert.deepEqual((await chatCall(4)).body.messages.map(m=>m.text),['Other guild only']);
  const insert=sql.prepare('INSERT INTO account_guild_chat_messages (guild_id,user_id,body,created_at) VALUES (1,2,?,?)');
  for(let n=0;n<60;n++)insert.run('row '+n,NOW+n+1);
  const limited=(await chatCall(1,undefined,NOW+100)).body.messages;
  assert.equal(limited.length,50); assert.equal(limited[0].text,'row 10'); assert.equal(limited.at(-1).text,'row 59');
});

test('leaving revokes chat instantly, members joining later cannot read earlier history and disband purges',async()=>{
  const {sql,chatCall,guildCall}=fixture();
  assert.equal((await chatCall(1,{text:'Past history'})).status,201);
  assert.equal((await guildCall(2,{action:'leave'})).status,200);
  assert.equal((await chatCall(2)).status,403);
  assert.equal((await chatCall(2,{text:'After leaving'})).status,403);
  sql.exec(`INSERT INTO account_guild_members VALUES (5,1,${NOW+1});`);
  assert.deepEqual((await chatCall(5,undefined,NOW+1)).body.messages,[]);
  assert.equal((await chatCall(1,{text:'New post'},NOW+4000)).status,201);
  assert.deepEqual((await chatCall(5,undefined,NOW+4001)).body.messages.map(m=>m.text),['New post']);
  assert.equal((await guildCall(5,{action:'leave'})).status,200);
  assert.equal((await guildCall(1,{action:'leave'})).status,200);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM account_guild_chat_messages WHERE guild_id=1').get().n,0);
  assert.equal((await chatCall(1)).status,403);
});

test('concurrent sends have one winner, with short safe input and a separate rate limit',async()=>{
  const {chatCall}=fixture();
  for(const text of ['','  ','new\nline','\x00','a'.repeat(201),'😀'.repeat(201)]) assert.equal((await chatCall(1,{text})).status,400);
  assert.equal((await chatCall(1,{text:'valid'},NOW,{headers:{'Content-Type':'text/plain'}})).status,400);
  assert.equal((await chatCall(1,{text:'valid',padding:'z'.repeat(5000)})).status,400);
  const both=await Promise.all([chatCall(1,{text:'first'}),chatCall(1,{text:'also'} )]);
  assert.deepEqual(both.map(r=>r.status).sort(),[201,429]);
  assert.equal(both.find(r=>r.status===429).headers.get('Retry-After'),'4');
  assert.equal((await chatCall(2,{text:'another sender'})).status,201);
  assert.equal((await chatCall(1,{text:'ready'},NOW+4000)).status,201);
});
test('Guild history survives 24 hours and the old flag; World retention is unchanged',async()=>{
  const {db,sql,chatCall}=fixture();
  sql.exec(readFileSync(new URL('../cloudflare/world-chat.sql',import.meta.url),'utf8'));
  sql.prepare('INSERT INTO world_chat_messages (user_id,body,created_at) VALUES (1,?,?)').run('expired World',NOW-DAY);
  sql.prepare('INSERT INTO account_guild_chat_messages (guild_id,user_id,body,created_at) VALUES (1,1,?,?)').run('older Guild',NOW-DAY-1);
  assert.equal((await chatCall(1,{text:'retained'})).status,201);
  assert.deepEqual((await chatCall(1)).body.messages.map(m=>m.text),['older Guild','retained']);
  await worker.scheduled({}, {DB:db,ACCOUNT_GUILD_RETENTION:'1',WORLD_CHAT_RETENTION:'1'});
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM world_chat_messages').get().n,0);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM account_guild_chat_messages').get().n,2);
  sql.exec(readFileSync(new URL('../cloudflare/guild-chat.sql',import.meta.url),'utf8'));
  assert.equal(sql.prepare('SELECT count(*) AS n FROM users').get().n,5);
  assert.equal((await fixture({chat:false}).chatCall(1)).status,503);
});
test('pilot settings use stable IDs, default off, and public mode remains an explicit switch',()=>{
  assert.equal(guildPilotAccess({}, {id:1}).allowed,false);
  const flags={ACCOUNT_GUILD_PILOT_USER_IDS:'1,2,not-id,3.1,04'};
  assert.equal(guildPilotAccess(flags,{id:1,username:'Ignored'}).allowed,true);
  assert.equal(guildPilotAccess(flags,{id:4,username:'RubyLead'}).allowed,false);
  assert.equal(guildPilotAccess(flags,null).allowed,false);
  assert.equal(guildPilotAccess({ACCOUNT_GUILD_ROLLOUT:'public'},{id:5}).allowed,true);
});
