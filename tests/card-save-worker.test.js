import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {gzipSync} from 'node:zlib';
import worker,{MAX_ENVELOPE_BYTES} from '../cloudflare/worker.js';
import {CARD_SAVE_PROTOCOL,hasProtectedCardProgress} from '../src/card-save-protocol.js';

const prefix='rt-card-v1:';
const envelope=(n=100,state={inventory:{cards:{poring:1}}})=>({format:'ragna-tactics',version:1,savedAt:n,state});
const ranked=()=>({inventory:{cards:{poring:1},rankedCards:{poring:{1:1}}}});
const snapshot=(row)=>[row.envelope,row.saved_at,row.updated_at];
const protectedPath='/save-protocol/v1/slots/';
const guard={cardSaveProtocol:CARD_SAVE_PROTOCOL};

function fixture(t,flags={},transport=worker){
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  sqlite.exec(readFileSync(new URL('../cloudflare/schema.sql',import.meta.url),'utf8'));
  const now=Date.now();
  // Only synthetic, randomly generated session fixtures in an in-memory DB.
  // These rows never go through the registration or password paths.
  for(const id of [1,2])sqlite.prepare('INSERT INTO users(id,username,password_hash,salt,created_at) VALUES (?,?,?,?,?)').run(id,'fixture_'+id,'','',now);
  const sessions=[1,1,1,2].map(id=>{
    const value=randomBytes(32).toString('hex');
    sqlite.prepare('INSERT INTO sessions(token,user_id,created_at,expires_at) VALUES (?,?,?,?)').run(value,id,now,now+60000);
    return value;
  });
  const DB={prepare(sql){
    const stmt=sqlite.prepare(sql);
    return {bind(...args){
      return {first:async()=>stmt.get(...args)??null,run:async()=>stmt.run(...args),all:async()=>({results:stmt.all(...args)})};
    }};
  }};
  const env={DB,...flags};
  const row=(slot=1)=>sqlite.prepare('SELECT envelope,saved_at,updated_at FROM saves WHERE user_id=1 AND slot=?').get(slot);
  const all=()=>sqlite.prepare('SELECT COUNT(*) AS count FROM saves').get().count;
  const seedFuture=(raw)=>sqlite.prepare('INSERT INTO saves(user_id,slot,envelope,saved_at,updated_at) VALUES (1,1,?,?,?)').run(raw,200,300);
  async function request(method,path,index=0,body){
    const headers={};
    if(index!==null)headers.Authorization='Bearer '+sessions[index];
    if(body!==undefined)headers['Content-Type']='application/json';
    const response=await transport.fetch(new Request('https://local.invalid'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),env);
    return {status:response.status,headers:response.headers,json:await response.json()};
  }
  function put(slot,index,save,options={}){
    return request('PUT',(options.cardSaveProtocol===CARD_SAVE_PROTOCOL?protectedPath:'/saves/')+slot,index,{envelope:save,...options});
  }
  function get(slot,index,capable=false){
    return request('GET',(capable?protectedPath:'/saves/')+slot+'?checkpoint=1'+(capable?'&cardSaveProtocol='+CARD_SAVE_PROTOCOL:''),index);
  }
  return {row,all,request,put,get,seedFuture,env};
}

test('new Worker advertises both capabilities while preserving unmarked legacy behavior and explicit CAS with flag off',async t=>{
  const f=fixture(t);
  const health=await f.request('GET','/health?cardSaveProtocol=1',null);
  assert.equal(health.status,200);
  assert.equal(health.headers.get('cache-control'),'no-store');
  assert.deepEqual(health.json,{ok:true,saveCheckpointProtocol:1,cardSaveProtocol:CARD_SAVE_PROTOCOL,cardSaveRouteProtocol:1});
  assert.deepEqual((await f.request('GET','/health',null)).json,{ok:true,saveCheckpointProtocol:1});
  assert.equal((await f.request('GET','/auth/me')).json.cardSaveProtocol,undefined);
  const me=await f.request('GET','/auth/me?cardSaveProtocol=1');
  assert.equal((await f.request('GET','/auth/me?cardSaveProtocol=1',null)).status,401);
  assert.equal((await f.request('GET','/auth/me?cardSaveProtocol=2')).json.cardNewRewards,false);
  assert.deepEqual((await f.request('GET','/health?cardSaveProtocol=2',null)).json,{ok:true,saveCheckpointProtocol:1,cardSaveProtocol:2,cardSaveRouteProtocol:2,cardNewRewards:false});
  assert.equal((await f.request('GET','/health?cardSaveProtocol=3',null)).json.cardSaveProtocol,undefined);
  assert.equal(me.json.saveCheckpointProtocol,1);
  assert.equal(me.json.cardSaveProtocol,CARD_SAVE_PROTOCOL);
  assert.equal(me.json.cardSaveRouteProtocol,1);
  const stock=envelope();
  assert.deepEqual((await f.put(1,0,stock)).json,{ok:true,savedAt:100});
  assert.equal(f.row().envelope,JSON.stringify(stock));
  const old=await f.get(1,0), capable=await f.get(1,1,true);
  assert.deepEqual(old.json,capable.json);
  assert.equal(old.json.checkpoint,f.row().updated_at);
  const current=await f.put(1,0,envelope(101),{expectedCheckpoint:old.json.checkpoint});
  assert.equal(current.status,200);
  const stored=snapshot(f.row());
  assert.equal((await f.put(1,1,envelope(200),{expectedCheckpoint:old.json.checkpoint})).status,409);
  assert.equal((await f.put(1,1,envelope(200),{expectedCheckpoint:null,...guard})).status,409);
  assert.deepEqual(snapshot(f.row()),stored);
  assert.equal((await f.request('DELETE','/saves/1',0)).status,200);
  assert.equal(f.all(),0);
});

test('atomic marker blocks old readers, blind/current/stale writes and deletes and survives an emptied save',async t=>{
  const f=fixture(t);
  const stock=envelope(101,ranked());
  assert.equal((await f.put(1,0,stock)).status,428);
  assert.equal(f.all(),0);
  assert.equal((await f.put(1,1,stock,guard)).status,428);
  assert.equal((await f.put(1,1,stock,{...guard,expectedCheckpoint:null})).status,200);
  assert.equal(f.row().envelope,prefix+JSON.stringify(stock));
  assert.equal(f.all(),1);
  const first=snapshot(f.row());
  assert.equal((await f.get(1,0)).status,428);
  assert.equal((await f.get(1,3,true)).status,404);
  assert.equal((await f.get(1,null,true)).status,401);
  assert.equal((await f.request('DELETE','/saves/1',0)).status,428);
  assert.equal((await f.put(1,0,envelope(200))).status,428);
  assert.equal((await f.put(1,0,envelope(201),{expectedCheckpoint:first[2]})).status,409);
  assert.equal((await f.put(1,0,envelope(202),{expectedCheckpoint:first[2]-1})).status,409);
  assert.equal((await f.request('DELETE',protectedPath+'1',1,{...guard,expectedCheckpoint:first[2]-1})).status,409);
  assert.equal((await f.put(1,2,envelope(203),{...guard,expectedCheckpoint:first[2]-1})).status,409);
  assert.deepEqual(snapshot(f.row()),first);
  const read=await f.get(1,1,true);
  assert.deepEqual(read.json.envelope,stock);
  assert.equal(read.json.checkpoint,first[2]);

  const cleared=envelope(300);
  const update=await f.put(1,1,cleared,{...guard,expectedCheckpoint:first[2]});
  assert.equal(update.status,200);
  assert.equal(f.row().envelope,prefix+JSON.stringify(cleared));
  assert.equal(f.all(),1);
  const marked=snapshot(f.row());
  assert.equal((await f.put(1,2,stock,{...guard,expectedCheckpoint:first[2]})).status,409);
  assert.equal((await f.request('DELETE',protectedPath+'1',2,{...guard,expectedCheckpoint:first[2]})).status,409);
  assert.equal((await f.get(1,0)).status,428);
  assert.deepEqual(snapshot(f.row()),marked);
  assert.equal((await f.request('DELETE',protectedPath+'1',1,{...guard,expectedCheckpoint:update.json.checkpoint})).status,200);
  assert.equal(f.all(),0);
});

test('compressed unmarked rows retain the codec and bytes; marked compressed CAS composes both prefixes',async t=>{
  const f=fixture(t,{SAVE_CONFLICT_GUARD:'1',SAVE_COMPRESSION:'gzip-v1',SAVE_COMPRESSION_PILOT_USER_ID:'1'});
  const state={inventory:{cards:{poring:1}},pad:'r'.repeat(3500)};
  const old=envelope(110,state), fresh=envelope(120,{...state,inventory:ranked().inventory});
  const compressed=save=>({codec:'gzip-v1',data:gzipSync(JSON.stringify(save)).toString('base64')});
  const oldData=compressed(old);
  assert.equal((await f.request('PUT','/saves/1',0,{...oldData,expectedCheckpoint:null})).status,200);
  assert.equal(f.row().envelope,'rt-gzip-v1:'+oldData.data);
  const oldRead=await f.get(1,0);
  assert.deepEqual(oldRead.json.envelope,old);
  const freshData=compressed(fresh);
  assert.equal((await f.request('PUT','/saves/1',0,{...freshData,expectedCheckpoint:oldRead.json.checkpoint})).status,428);
  const write=await f.request('PUT',protectedPath+'1',1,{...freshData,...guard,expectedCheckpoint:oldRead.json.checkpoint});
  assert.equal(write.status,200);
  assert.equal(f.row().envelope,prefix+'rt-gzip-v1:'+freshData.data);
  assert.deepEqual((await f.get(1,2,true)).json.envelope,fresh);
  const data=snapshot(f.row());
  assert.equal((await f.get(1,0)).status,428);
  assert.equal((await f.request('PUT','/saves/1',0,{...oldData,expectedCheckpoint:write.json.checkpoint})).status,409);
  assert.equal((await f.request('PUT',protectedPath+'1',2,{...oldData,...guard,expectedCheckpoint:oldRead.json.checkpoint})).status,409);
  assert.equal((await f.request('DELETE','/saves/1',0)).status,428);
  assert.deepEqual(snapshot(f.row()),data);
  assert.equal((await f.request('PUT',protectedPath+'1',2,{...oldData,...guard,expectedCheckpoint:write.json.checkpoint})).status,200);
  assert.equal(f.row().envelope,prefix+'rt-gzip-v1:'+oldData.data);
});

test('the unmarked byte limit is unchanged and a marked near-limit write fails without touching the record',async t=>{
  const f=fixture(t);
  const huge=envelope(150,{inventory:{},pad:''});
  huge.state.pad='x'.repeat(MAX_ENVELOPE_BYTES-Buffer.byteLength(JSON.stringify(huge)));
  assert.equal(Buffer.byteLength(JSON.stringify(huge)),MAX_ENVELOPE_BYTES);
  const received=await f.put(1,1,huge,{...guard,expectedCheckpoint:null});
  assert.equal(received.status,200);
  assert.equal(f.row().envelope,JSON.stringify(huge));
  const receiver=await f.put(1,1,envelope(151,ranked()),{...guard,expectedCheckpoint:received.json.checkpoint});
  assert.equal(receiver.status,200);
  const before=snapshot(f.row());
  assert.equal((await f.put(1,1,huge,{...guard,expectedCheckpoint:receiver.json.checkpoint})).status,413);
  assert.deepEqual(snapshot(f.row()),before);
});

test('protection detects every existing rank and escrow location but never an ordinary zero-star slot',()=>{
  const variants=[
    {inventory:{rankedCards:{poring:{1:1}}}},
    {inventory:{rankedSocketed:{existing:1}}},
    {inventory:{cardAlbum:{deposits:{poring:0}}}},
    {inventory:{cardAlbum:{decks:{meadow:{poring:0}}}}},
    {inventory:{gearItems:[{cardStars:[0,1]}]}},
    {parties:[{cardDeck:'meadow'}]},
    {characters:[{cardStars:2}]},
    {characters:[{gear:{weapon:{cardStars:[1]}}}]},
  ];
  for(const state of variants)assert.equal(hasProtectedCardProgress(state),true);
  assert.equal(hasProtectedCardProgress({inventory:{cards:{poring:2},gearItems:[{cardStars:[0]}]},characters:[{cardStars:0}]}),false);
});

test('two in-flight CAS writers cannot race past the creation of a marked row',async t=>{
  const f=fixture(t);
  await f.put(1,0,envelope());
  const old=f.row().updated_at;
  const [upgraded,legacy]=await Promise.all([
    f.put(1,1,envelope(110,ranked()),{...guard,expectedCheckpoint:old}),
    f.put(1,0,envelope(120),{expectedCheckpoint:old}),
  ]);
  assert.deepEqual([upgraded.status,legacy.status].sort(),[200,409]);
  if(upgraded.status===409){
    const afterLegacy=f.row().updated_at;
    assert.ok(!f.row().envelope.startsWith(prefix));
    assert.equal((await f.put(1,1,envelope(130,ranked()),{...guard,expectedCheckpoint:afterLegacy})).status,200);
  }
  const protectedRow=snapshot(f.row());
  assert.ok(protectedRow[0].startsWith(prefix));
  assert.equal((await f.put(1,0,envelope(140),{expectedCheckpoint:protectedRow[2]})).status,409);
  assert.deepEqual(snapshot(f.row()),protectedRow);
});

test('an unsupported future row version cannot be read, replaced, or deleted by a v1 client',async t=>{
  const f=fixture(t);
  const raw='rt-card-v2:'+JSON.stringify(envelope(200,ranked()));
  f.seedFuture(raw);
  const original=snapshot(f.row());
  assert.equal((await f.get(1,0)).status,428);
  assert.equal((await f.get(1,1,true)).status,428);
  assert.equal((await f.request('GET','/saves/1?checkpoint=1&cardSaveProtocol=2',1)).status,428);
  assert.equal((await f.put(1,0,envelope(202))).status,428);
  assert.equal((await f.put(1,1,envelope(203),{...guard,expectedCheckpoint:300})).status,428);
  assert.equal((await f.put(1,1,envelope(204),{cardSaveProtocol:2,expectedCheckpoint:300})).status,428);
  assert.equal((await f.request('DELETE','/saves/1',0)).status,428);
  assert.equal((await f.request('DELETE',protectedPath+'1',1,{...guard,expectedCheckpoint:300})).status,428);
  assert.equal((await f.request('DELETE','/saves/1',1,{cardSaveProtocol:2,expectedCheckpoint:300})).status,428);
  assert.deepEqual(snapshot(f.row()),original);
});

test('protected requests cannot fall back to the ordinary save route',async t=>{
  const f=fixture(t);
  const baseline=await f.put(1,0,envelope());
  assert.equal(baseline.status,200);
  const prior=snapshot(f.row());
  assert.equal((await f.request('GET','/saves/1?checkpoint=1&cardSaveProtocol=1',1)).status,428);
  assert.equal((await f.request('PUT','/saves/1',1,{...guard,envelope:envelope(201),expectedCheckpoint:prior[2]})).status,428);
  assert.equal((await f.request('DELETE','/saves/1',1,{...guard,expectedCheckpoint:prior[2]})).status,428);
  assert.equal((await f.request('GET',protectedPath+'1?checkpoint=1',0)).status,428);
  assert.equal((await f.request('PUT',protectedPath+'1',0,{envelope:envelope(201),expectedCheckpoint:prior[2]})).status,428);
  assert.equal((await f.request('DELETE',protectedPath+'1',0,{expectedCheckpoint:prior[2]})).status,428);
  assert.deepEqual(snapshot(f.row()),prior);
});

test('exact pre-guard Worker treats protected reads and mutations as unknown routes', {skip:!process.env.CARD_OLD_WORKER_URL}, async t=>{
  const {default:priorWorker}=await import(process.env.CARD_OLD_WORKER_URL);
  const f=fixture(t,{},priorWorker);
  assert.equal((await f.put(1,0,envelope())).status,200);
  const prior=snapshot(f.row());
  assert.equal((await f.request('GET','/auth/me?cardSaveProtocol=1')).json.cardSaveRouteProtocol,undefined);
  assert.equal((await f.get(1,0,true)).status,404);
  assert.equal((await f.put(1,0,envelope(201,ranked()),{...guard,expectedCheckpoint:prior[2]})).status,404);
  assert.equal((await f.request('DELETE',protectedPath+'1',0,{...guard,expectedCheckpoint:prior[2]})).status,404);
  assert.deepEqual(snapshot(f.row()),prior);
});

test('catalog v2 is dormant by default, prevents old writes, and remains readable after switch-off',async t=>{
  const f=fixture(t),v2='/save-protocol/v2/slots/1',v1=protectedPath+'1';
  const save=envelope(150,{inventory:{cards:{drake:1}},collection:{cards:{drake:true}}});
  const put=(state,checkpoint,index=0)=>f.request('PUT',v2,index,{envelope:state,cardSaveProtocol:2,expectedCheckpoint:checkpoint});
  assert.equal((await put(save,null)).status,428);
  assert.equal(f.all(),0);
  f.env.CARD_CATALOG_REWARDS='1';
  const first=await put(save,null);
  assert.equal(first.status,200);
  const original=snapshot(f.row());
  assert.ok(f.row().envelope.startsWith('rt-card-v2:'));
  assert.equal((await f.get(1,1)).status,428);
  assert.equal((await f.get(1,1,true)).status,428);
  assert.equal((await f.put(1,1,envelope(160),{expectedCheckpoint:first.json.checkpoint})).status,409);
  assert.equal((await f.request('PUT',v1,1,{envelope:envelope(160),cardSaveProtocol:1,expectedCheckpoint:first.json.checkpoint})).status,428);
  assert.equal((await f.request('DELETE',v1,1,{cardSaveProtocol:1,expectedCheckpoint:first.json.checkpoint})).status,428);
  assert.deepEqual(snapshot(f.row()),original);
  f.env.CARD_CATALOG_REWARDS='0';
  const reread=await f.request('GET',v2+'?checkpoint=1&cardSaveProtocol=2');
  assert.deepEqual(reread.json.envelope,save);
  const [a,b]=await Promise.all([put(envelope(170),first.json.checkpoint),put(envelope(180),first.json.checkpoint,1)]);
  assert.deepEqual([a.status,b.status].sort(),[200,409]);
  assert.ok(f.row().envelope.startsWith('rt-card-v2:'));
  assert.equal((await f.get(1,1,true)).status,428);
});
