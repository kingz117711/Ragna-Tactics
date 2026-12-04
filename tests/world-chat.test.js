import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldFeed, mergeWorldMessages } from '../src/world-chat.js';
import { cloudWorldFeed, cloudWorldPost, cloudWorldRemove } from '../src/auth.js';
import { worldChatHarness } from './helpers/world-chat-worker.js';

test('two signed-in accounts exchange real Worker messages; authors cannot be supplied by clients', async () => {
  const {call,register,sqlite} = worldChatHarness();
  const a = await register('Atlas11'), b = await register('Poring22');
  const fetchAsWorker = (url, options) => call(url.replace('/api',''),{method:options.method,headers:options.headers,body:options.body});
  assert.equal((await (await call('/auth/me',{token:a.token})).json()).worldChat,true);
  assert.equal((await call('/world-chat')).status,401);
  assert.equal((await call('/world-chat',{method:'POST',body:{text:'anonymous'}})).status,401);
  const text = 'Map party? <b>this is plain text</b> 🌙';
  const posted = await call('/world-chat',{method:'POST',token:a.token,body:{text,sender:'GM',gm:true,user_id:99}});
  assert.equal(posted.status,201);
  assert.match(posted.headers.get('cache-control'),/no-store/);
  const {message} = await posted.json();
  assert.deepEqual(message,{id:1,sender:'Atlas11',text,sentAt:message.sentAt,gm:false});
  const inc = await cloudWorldFeed('/api',b.token,0,fetchAsWorker);
  assert.deepEqual(inc.messages,[message]);
  assert.deepEqual((await cloudWorldFeed('/api',b.token,1,fetchAsWorker)).messages,[]);
  const response = await cloudWorldPost('/api',b.token,'I can see you.',fetchAsWorker);
  assert.deepEqual((await cloudWorldFeed('/api',a.token,1,fetchAsWorker)).messages,[response.message]);
  assert.equal((await call('/world-chat',{method:'POST',token:a.token,body:{text:'flood'}})).status,429);
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM saves').get().count,0,'shared chat is never in cloud saves');
  await assert.rejects(cloudWorldRemove('/api',a.token,2,fetchAsWorker),{status:403});
  sqlite.prepare("UPDATE users SET is_gm = 1 WHERE username = 'Atlas11'").run();
  assert.deepEqual(await cloudWorldRemove('/api',a.token,2,fetchAsWorker),{removed:2});
  assert.deepEqual((await cloudWorldFeed('/api',b.token,0,fetchAsWorker)).messages,[{...message,gm:true}]);
});
test('feature gates, bounded input, and reapplying schema are safe', async () => {
  const {call,register,sqlite,apply,cleanup} = worldChatHarness({migrated:false});
  const {token} = await register('Archer12');
  assert.equal((await call('/world-chat',{token})).status,503);
  apply('world-chat.sql'); apply('world-chat.sql');
  for (const text of ['  ', 'a'.repeat(201), 'first\nsecond','a\u202eb']) {
    assert.equal((await call('/world-chat',{method:'POST',token,body:{text}})).status,400);
  }
  assert.equal((await call('/world-chat',{method:'POST',token,body:'x'.repeat(5000)})).status,400);
  assert.equal((await call('/world-chat?after=-4',{token})).status,400);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM world_chat_messages').get().n,0);
  const cutoff = Date.now()-86_400_001;
  const insert = sqlite.prepare('INSERT INTO world_chat_messages (user_id,body,created_at) VALUES (1,?,?)');
  insert.run('old',cutoff);
  for(let i=0;i<60;i++) insert.run('test',Date.now());
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM world_chat_messages').get().n,50);
  assert.equal(sqlite.prepare("SELECT count(*) AS n FROM world_chat_messages WHERE body='old'").get().n,0);
  sqlite.prepare('UPDATE world_chat_messages SET created_at = ? WHERE id = (SELECT MIN(id) FROM world_chat_messages)').run(cutoff);
  const visible = await (await call('/world-chat',{token})).json();
  assert.equal(visible.messages.length,49,'expired row is no longer visible before the scheduled cleanup');
  await cleanup();
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM world_chat_messages').get().n,49,'scheduled cleanup works without a new post');
  const off = worldChatHarness({enabled:false});
  const player = await off.register('Disabled1');
  assert.equal((await (await off.call('/auth/me',{token:player.token})).json()).worldChat,undefined);
  assert.equal((await off.call('/world-chat',{token:player.token})).status,404);
});
test('visible-only polling, reconciliation, and a local-only feed lifecycle', async () => {
  let visible=false,time=0,session={},reads=[];
  let results=[];
  const a={id:1,sender:'Atlas11',text:'Hi',sentAt:0,gm:false}, b={id:2,sender:'Poring22',text:'Hello',sentAt:1,gm:false};
  const feed=createWorldFeed({getContext:()=>({session,visible}),now:()=>time,changed(){},
    read:async(_ctx,after)=>{ reads.push(after); return {messages:results}; }});
  await feed.poll(); assert.deepEqual(reads,[]);
  visible=true; results=[a]; await feed.poll(); await feed.poll();
  assert.deepEqual(reads,[0]); assert.deepEqual(feed.messages,[a]);
  time=5_999; await feed.poll(); assert.deepEqual(reads,[0]);
  time=6_001; results=[b]; await feed.poll(); assert.deepEqual(reads,[0,1]); assert.deepEqual(feed.messages,[a,b]);
  visible=false; time=60_001; await feed.poll(); assert.equal(reads.length,2);
  visible=true; results=[b]; await feed.poll(); assert.deepEqual(reads,[0,1,0]); assert.deepEqual(feed.messages,[b]);
  assert.equal(mergeWorldMessages([],Array.from({length:60},(_,i)=>({...a,id:i+1}))).length,50);
  feed.reset(); session={}; assert.deepEqual(feed.messages,[]);
});

test('a disconnected client drops expired messages and stale replies cannot repopulate a reset feed', async () => {
  let time=0,session={},answer;
  const feed=createWorldFeed({getContext:()=>({session,visible:true}),now:()=>time,changed(){},
    read:()=>new Promise(resolve=>{answer=resolve;})});
  const old={id:7,sender:'Atlas11',text:'Old',sentAt:0,gm:false};
  const first=feed.poll(); answer({messages:[old]}); await first;
  assert.equal(feed.messages.length,1);
  time=86_400_000;
  const refresh=feed.poll();
  assert.equal(feed.messages.length,0,'the stale message vanishes before the network answers');
  feed.reset(); session={};
  answer({messages:[old]}); await refresh;
  assert.deepEqual(feed.messages,[]);
});
