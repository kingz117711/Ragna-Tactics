import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../cloudflare/worker.js';

function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('PRAGMA foreign_keys=ON;');
  for(const name of ['schema.sql','registration.sql','guild.sql']) sql.exec(readFileSync(new URL('../cloudflare/'+name,import.meta.url),'utf8'));
  for(const [id,username] of [[1,'RubyLead'],[2,'Sapphire'],[3,'AmberFox'],[4,'JadeWing']]) {
    sql.prepare('INSERT INTO users(id,username,password_hash,salt,created_at) VALUES (?,?,?,?,?)').run(id,username,'test hash','test salt',0);
    sql.prepare('INSERT INTO sessions(token,user_id,created_at,expires_at) VALUES (?,?,0,?)').run('session-'+id,id,Date.now()+3600000);
  }
  sql.prepare('INSERT INTO sessions(token,user_id,created_at,expires_at) VALUES (?,1,0,1)').run('expired');
  const DB={
    prepare(query) {
      const st=sql.prepare(query);
      const wrap = args=>({
        bind:(...next)=>wrap(next),
        first:async()=>st.get(...args),
        run:async()=>({meta:{changes:st.run(...args).changes}}),
        batch:()=>query.trim().toUpperCase().startsWith('SELECT')?{results:st.all(...args)}:{meta:{changes:st.run(...args).changes}},
      });
      return wrap([]);
    },
    async batch(statements) {
      sql.exec('BEGIN');
      try { const results=statements.map(s=>s.batch());sql.exec('COMMIT');return results; }
      catch(error) { sql.exec('ROLLBACK');throw error; }
    },
  };
  const request=async (id, payload, config={ACCOUNT_GUILD_PILOT_USER_IDS:"1,2,3,4"})=>{
    const token=id===null?null:(typeof id==='number'?'session-'+id:id);
    const response=await worker.fetch(new Request('https://example.test/guild',{
      ...(payload?{method:'POST',body:JSON.stringify(payload)}:{}),
      headers:token?{Authorization:'Bearer '+token}:{},
    }),{DB,...config});
    return {status:response.status,cache:response.headers.get('Cache-Control'),body:await response.json()};
  };
  return {sql,request};
}

test('account guilds enforce authentication, unique names, recipient checks, and owner/member roles',async()=>{
  const {request}=fixture();
  assert.equal((await request(null)).status,401);
  assert.equal((await request('expired')).status,401);
  assert.equal((await request(1)).cache,'no-store');
  assert.equal((await request(1,{action:'create',name:'<x>'})).status,400);
  assert.deepEqual((await request(1,{action:'create',name:'Oak Guard'})).body.guild,{
    name:'Oak Guard',role:'Owner',members:[{username:'RubyLead',role:'Owner',isSelf:true}],
  });
  assert.equal((await request(2,{action:'create',name:'oak guard'})).status,409);
  assert.equal((await request(1,{action:'create',name:'another guild'})).status,409);
  assert.equal((await request(2,{action:'invite',username:'AmberFox'})).status,409);
  assert.equal((await request(1,{action:'invite',username:'sapphire'})).status,200);
  assert.equal((await request(1,{action:'invite',username:'sapphire'})).status,409);
  const [invite]=(await request(2)).body.invites;
  assert.equal(invite.guildName,'Oak Guard');
  assert.equal((await request(3,{action:'decline',inviteId:invite.id})).status,409);
  assert.equal((await request(3,{action:'accept',inviteId:invite.id})).status,409);
  const accepted=await request(2,{action:'accept',inviteId:invite.id});
  assert.equal(accepted.status,200);
  assert.equal(accepted.body.guild.role,'Member');
  assert.deepEqual(accepted.body.invites,[]);
  assert.equal((await request(2,{action:'invite',username:'AmberFox'})).status,409);
  assert.equal((await request(2,{action:'transfer',username:'RubyLead'})).status,409);
  assert.equal((await request(1,{action:'leave'})).status,409);
  assert.equal((await request(1,{action:'transfer',username:'JadeWing'})).status,409);
  assert.equal((await request(1,{action:'transfer',username:'Sapphire'})).body.guild.role,'Member');
  assert.equal((await request(2)).body.guild.role,'Owner');
  assert.equal((await request(1,{action:'leave'})).body.guild,null);
  assert.equal((await request(2,{action:'leave'})).body.guild,null);
});

test('new guild invitations can be declined, and one player cannot join two guilds',async()=>{
  const {request}=fixture();
  await request(1,{action:'create',name:'First Legion'});
  await request(2,{action:'create',name:'Second Legion'});
  await request(1,{action:'invite',username:'AmberFox'});
  await request(2,{action:'invite',username:'AmberFox'});
  const invitations=(await request(3)).body.invites;
  assert.equal(invitations.length,2);
  const [a,b]=invitations;
  const outcomes=await Promise.all([request(3,{action:'accept',inviteId:a.id}),request(3,{action:'accept',inviteId:b.id})]);
  assert.deepEqual(outcomes.map(i=>i.status).sort(),[200,409]);
  assert.ok((await request(3)).body.guild);
  await request(1,{action:'invite',username:'JadeWing'});
  const [invite]=(await request(4)).body.invites;
  assert.equal((await request(4,{action:'decline',inviteId:invite.id})).status,200);
  assert.deepEqual((await request(4)).body.invites,[]);
});

test('expired invitations cannot be accepted and can be renewed by their owner',async()=>{
  const {sql,request}=fixture();
  await request(1,{action:'create',name:'Oak Guard'});
  await request(1,{action:'invite',username:'Sapphire'});
  const [invite]=(await request(2)).body.invites;
  sql.prepare('UPDATE account_guild_invites SET created_at=0 WHERE id=?').run(invite.id);
  assert.deepEqual((await request(2)).body.invites,[]);
  assert.equal((await request(2,{action:'accept',inviteId:invite.id})).status,409);
  assert.equal((await request(1,{action:'invite',username:'Sapphire'})).status,200);
  assert.equal((await request(2)).body.invites.length,1);
});

test('guild missing migration fails closed while signed-in account and saves still work',async()=>{
  const {request,sql}=fixture();
  sql.exec('DROP TABLE account_guild_invites; DROP TABLE account_guild_members; DROP TABLE account_guilds;');
  assert.equal((await request(null)).status,401);
  const guild=await request(1);
  assert.equal(guild.status,503);
  assert.equal(guild.cache,'no-store');
  assert.deepEqual(guild.body,{error:'Account guilds are temporarily unavailable.'});
  assert.equal(sql.prepare('SELECT count(*) AS n FROM users').get().n,4);
});

test('guild migration is idempotent and disband cascades invitations',async()=>{
  const {request,sql}=fixture();
  const schema=readFileSync(new URL('../cloudflare/guild.sql',import.meta.url),'utf8');
  sql.exec(schema);sql.exec(schema);
  assert.equal((await request(1,{action:'create',name:'Ruby Hall'})).status,200);
  assert.equal((await request(1,{action:'invite',username:'Sapphire'})).status,200);
  assert.equal((await request(1,{action:'leave'})).status,200);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM account_guild_members').get().n,0);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM account_guild_invites').get().n,0);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM users').get().n,4);
});

test('pilot defaults off, authorizes stable IDs, and refuses invites to excluded accounts',async()=>{
  const {request,sql}=fixture();
  const pilot={ACCOUNT_GUILD_PILOT_USER_IDS:'1,2, foo, 09, 2.5'};
  assert.equal((await request(null,null,pilot)).status,401);
  assert.equal((await request(1,null,{})).status,404);
  const disabled=await request(3,null,pilot);
  assert.equal(disabled.status,404);
  assert.equal(disabled.cache,'no-store');
  assert.equal((await request(3,{action:'create',name:'Other Guild'},pilot)).status,404);
  assert.equal((await request(1,{action:'create',name:'Pilot Guild'},pilot)).status,200);
  assert.equal((await request(1,{action:'invite',username:'AmberFox'},pilot)).status,409);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM account_guild_invites WHERE recipient_id=3').get().n,0);
  assert.equal((await request(1,{action:'invite',username:'Sapphire'},pilot)).status,200);
  assert.equal((await request(2,null,pilot)).body.invites.length,1);
  assert.equal((await request(3,null,{ACCOUNT_GUILD_ROLLOUT:'public'})).status,200);
});
