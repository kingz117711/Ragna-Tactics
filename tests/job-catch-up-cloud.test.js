import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../cloudflare/worker.js';
import {SoloStartEnd} from '../cloudflare/solo-mvp/encounter.js';
import {soloTestPartySave} from './fixtures/mvp-native-replay.mjs';
import {JOBS,jobNeed,MAPS} from '../src/data.js';
import {command,createGame,populateFieldMvps} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {recordEarlyPromotion,selectCatchUp} from '../src/job-catch-up.js';
import {skillRefundQuote} from '../src/skill-refund.js';

const protocol={cardSaveProtocol:2,potionCarryProtocol:1,travelPackProtocol:1,skillRankSaveProtocol:1};
const query=new URLSearchParams({...protocol,checkpoint:1});
const path='/save-protocol/v3/slots/1';
function harness(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(readFileSync(new URL('../cloudflare/schema.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('../cloudflare/registration.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('../cloudflare/solo-mvp/schema.sql',import.meta.url),'utf8'));
 sql.prepare("INSERT INTO users(id,username,password_hash,salt,created_at) VALUES(1,'fixture','x','x',1)").run();
 sql.prepare('INSERT INTO sessions VALUES(?,?,1,?)').run('session',1,Date.now()+1e6);
 const initial=JSON.parse(encodeSave(createGame(18),100));
 sql.prepare('INSERT INTO saves VALUES(1,1,?,100,10)').run('rt-card-v6:'+JSON.stringify(initial));
 const DB={prepare:q=>({bind:(...args)=>({first:async()=>sql.prepare(q).get(...args),run:async()=>({meta:{changes:Number(sql.prepare(q).run(...args).changes)}}),all:async()=>({results:sql.prepare(q).all(...args)})})})};
 DB.batch=async statements=>{
  sql.exec('BEGIN');
  try{const rows=await Promise.all(statements.map(q=>q.all()));sql.exec('COMMIT');return rows;}
  catch(error){sql.exec('ROLLBACK');throw error;}
 };
 const env={DB,JOB_CATCH_UP_V1:'1',MVP_CARD_CATALOG_V2:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',ARMORY_ACQUISITION_V1:'1',SAVE_CONFLICT_GUARD:'1',FIELD_CARD_READER_V1:'1',GEAR_ENCHANT_PILOT:'1',GEAR_ENCHANT_PILOT_USER_ID:'1',GEAR_ENCHANT_DUST_COST:'3'};
 const request=(method,url,body,reader=true,service=worker)=>service.fetch(new Request('https://example.test'+url+(url.includes('?')?'&':'?')+'armoryReader=1&skillRefundReader=1'+(reader?'&jobCatchUpReader=1':''),{
  method,headers:{Authorization:'Bearer session','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),
 }),env);
 const read=()=>sql.prepare('SELECT envelope,updated_at FROM saves WHERE user_id=1 AND slot=1').get();
 return {request,initial,read,env,sql};
}
function withLedger(initial){
 const envelope=structuredClone(initial),c=envelope.state.characters[0];
 c.job='rebellion';c.jobLevel=1;c.jobCatchUp=recordEarlyPromotion(null,'gunslinger','rebellion',40);
 return envelope;
}

test('catch-up reader must be negotiated; older readers cannot read, overwrite or delete its marked row',async t=>{
 const {request,initial,read}=harness(t);const envelope=withLedger(initial);
 let response=await request('PUT',path,{...protocol,envelope,expectedCheckpoint:10},false);
 assert.equal(response.status,428);assert.equal(read().updated_at,10);
 response=await request('PUT',path,{...protocol,envelope,expectedCheckpoint:10});
 assert.equal(response.status,200,await response.clone().text());
 const checkpoint=(await response.json()).checkpoint,stored=read().envelope;
 assert.match(stored,/^rt-card-vR:/);
 assert.equal((await request('GET',path+'?'+query,undefined,false)).status,428);
 const current=await request('GET',path+'?'+query);
 assert.equal(current.status,200);assert.deepEqual((await current.json()).envelope,envelope);
 assert.equal((await request('PUT',path,{...protocol,envelope:initial,expectedCheckpoint:checkpoint},false)).status,428);
 assert.equal((await request('DELETE',path,{...protocol,expectedCheckpoint:checkpoint},false)).status,428);
 assert.equal(read().envelope,stored);
 const forge={...protocol,gearEnchantProtocol:1,action:'roll',uid:'g1',itemId:'invalid',expectedSequence:0,expectedCheckpoint:checkpoint};
 assert.equal((await request('POST','/save-protocol/v4/slots/1',forge,false)).status,428);
 assert.equal(read().envelope,stored);
 const fieldQuery=new URLSearchParams({...protocol,gearEnchantProtocol:1,fieldCardSaveProtocol:1,checkpoint:1});
 assert.equal((await request('GET','/save-protocol/v5/slots/1?'+fieldQuery,undefined,false)).status,428);
 assert.equal((await request('GET','/save-protocol/v5/slots/1?'+fieldQuery)).status,200);
 const changed=structuredClone(envelope);changed.state.inventory.zeny++;
 assert.equal((await request('PUT',path,{...protocol,envelope:changed,expectedCheckpoint:checkpoint})).status,200);
});

test('catch-up cloud refuses malformed pools and does not create unmarked data',async t=>{
 const {request,initial,read}=harness(t);const envelope=withLedger(initial);
 envelope.state.characters[0].jobCatchUp.stages.gunslinger.points=20;
 const response=await request('PUT',path,{...protocol,envelope,expectedCheckpoint:10});
 assert.equal(response.status,422,await response.clone().text());assert.equal(read().updated_at,10);
});


test('profile advertises the new reader only to clients that request it with a compatible rank reader',async t=>{
 const {request}=harness(t);
 const me='/auth/me?'+new URLSearchParams({...protocol,gearEnchantProtocol:1});
 const modern=await request('GET',me);assert.equal(modern.status,200);
 assert.equal((await modern.json()).jobCatchUpReader,1);
 const old=await request('GET',me,undefined,false);assert.equal(old.status,200);
 assert.equal((await old.json()).jobCatchUpReader,undefined);
 const lacking=await request('GET','/auth/me');assert.equal(lacking.status,200);
 assert.equal((await lacking.json()).jobCatchUpReader,undefined);
});


test('solo MVP start refuses to expose a catch-up roster to an older reader',async t=>{
 const {request,initial,env}=harness(t),envelope=withLedger(initial);
 const saved=await request('PUT',path,{...protocol,envelope,expectedCheckpoint:10});
 assert.equal(saved.status,200);const checkpoint=(await saved.json()).checkpoint;
 const instance=new SoloStartEnd({},env);
 const args={owner:1,ownerUsername:'fixture',kind:'baphomet',action:'start',input:{leader:'c1',saveRevision:checkpoint}};
 const old=await instance.apply(args);assert.equal(old.status,428);
 const modern=await instance.apply({...args,catchUpReader:true});
 assert.notEqual(modern.status,428);
});

function drakeSave(){
 const state=soloTestPartySave('drake');
 populateFieldMvps(state,MAPS['sunken-captain']);
 const c=state.characters[0];
 c.jobCatchUp=selectCatchUp(c.job,recordEarlyPromotion(null,'thief','assassin',40),'thief');
 return JSON.parse(encodeSave(state,101));
}

test('a live native fight settles the latest selected earlier job exactly once',async t=>{
 const {request,env,read}=harness(t),envelope=drakeSave();
 const put=async(expectedCheckpoint)=>{
  const saved=await request('PUT',path,{...protocol,expectedCheckpoint,envelope});
  assert.equal(saved.status,200,await saved.clone().text());
  return (await saved.json()).checkpoint;
 };
 const checkpoint=await put(10);
 const server=new SoloStartEnd({},{...env,SOLO_MVP_CLIENT:'1',SOLO_MVP_REWARD_KEY:'disposable encounter fixture only'});
 const act=(action,input,catchUpReader=true)=>server.apply({owner:1,ownerUsername:'fixture',kind:'drake',action,input,catchUpReader});
 const start={leader:'c1',saveRevision:checkpoint};
 const opened=await act('start',start);
 assert.equal(opened.status,200,await opened.clone().text());
 const {id,epoch}=await opened.json();
 assert.equal((await act('start',start,false)).status,428);
 // Simulate elapsed wall time without waiting on a browser clock.
 server.live.started-=120000;
 for(let i=0;i<300&&!server.live.terminal;i++){
  const step=await act('step',{id,epoch,rev:server.live.rev});
  assert.equal(step.status,200);
 }
 assert.equal(server.live.terminal?.result.clear,true);
 const pin={id,epoch,rev:server.live.rev};
 envelope.state.characters[0].jobCatchUp.stages.thief.exp=jobNeed(40,'thief')-1;
 envelope.savedAt++;
 const revision=await put(checkpoint),before=read();
 assert.equal((await act('settle',{...pin,saveRevision:checkpoint})).status,409);
 const input={...pin,saveRevision:revision};
 assert.equal((await act('settle',input,false)).status,428);
 assert.deepEqual(read(),before);
 const response=await act('settle',input);
 assert.equal(response.status,200,await response.clone().text());
 const receipt=await response.json(),after=read();
 assert.equal(receipt.checkpoint,revision+1);
 assert.equal(after.updated_at,receipt.checkpoint);
 assert.match(after.envelope,/^rt-card-vR:/);
 const saved=decodeSave(after.envelope.slice('rt-card-vR:'.length),103).state;
 const row=saved.characters[0].jobCatchUp.stages.thief;
 assert.ok(row.level>40);assert.equal(row.points,row.level-40);
 assert.deepEqual(await (await act('settle',input)).json(),receipt);
 assert.deepEqual(read(),after);
});

// Set RT_PREVIOUS_ROOT to an extracted release tree to exercise the actual
// pre-feature Worker and local reader, not a simulation of their predicates.
for(const [generation,route,options] of [
 ['R','v3',protocol],['G','v4',{...protocol,gearEnchantProtocol:1}],
 ['F','v5',{...protocol,gearEnchantProtocol:1,fieldCardSaveProtocol:1}],
])test(`catch-up ${generation} storage retains its underlying reader and rejects rollback`,async t=>{
 const {request,read,initial,sql,env}=harness(t),envelope=drakeSave();
 const endpoint=`/save-protocol/${route}/slots/1`;
 const get=endpoint+'?'+new URLSearchParams({...options,checkpoint:1});
 const previous=process.env.RT_PREVIOUS_ROOT;
 const prefix=`rt-card-v${generation}:`;
 const prior={R:'6',G:'7',F:'8'}[generation];
 sql.prepare('UPDATE saves SET envelope=?').run(`rt-card-v${prior}:`+JSON.stringify(initial));
 const upgrade=await request('PUT',endpoint,{...options,expectedCheckpoint:10,envelope});
 assert.equal(upgrade.status,200,await upgrade.clone().text());
 const stored=read();assert.ok(stored.envelope.startsWith(prefix));
 delete env.JOB_CATCH_UP_V1; // Compatible marked saves keep working while admission is held.
 const profile=await request('GET','/auth/me?'+new URLSearchParams(options));
 assert.equal((await profile.json()).jobCatchUpReader,1);
 const expectedCheckpoint=stored.updated_at;
 assert.equal(envelope.version,2);
 assert.equal(initial.version,1);
 assert.equal((await request('GET',get)).status,200);
 assert.equal((await request('GET',get,undefined,false)).status,428);
 if(previous){
  const {default:old}=await import(previous+'/cloudflare/worker.js');
  const {decodeSave:decodeOld}=await import(previous+'/src/persistence.js');
  assert.doesNotThrow(()=>decodeOld(JSON.stringify(initial)));
  assert.throws(()=>decodeOld(JSON.stringify(envelope)));
  assert.equal((await request('GET',get,undefined,false,old)).status,428);
  for(const method of ['PUT','DELETE']){
   const response=await request(method,path,{...protocol,expectedCheckpoint,envelope:initial},false,old);
   assert.equal(response.status,428,await response.clone().text());
  }
  assert.deepEqual(read(),stored);
 }
 const update=await request('PUT',endpoint,{...options,expectedCheckpoint,envelope});
 assert.equal(update.status,200,await update.clone().text());
 assert.ok(read().envelope.startsWith(prefix));
});

test('local autosave and cloud reconciliation protect the pre-promotion fallback too',async()=>{
 const {saveGame,loadGame}=await import('../src/persistence.js');
 const {acceptCloudCheckpoint}=await import('../src/player-save.js');
 const previous=process.env.RT_PREVIOUS_ROOT;
 const old=previous?await import(previous+'/src/persistence.js'):null;
 const primary=encodeSave(createGame(42),95),backup=encodeSave(createGame(41),92);
 const keys={saveKey:'main',backupKey:'previous'};
 const current=drakeSave();
 for(const cloud of [false,true]){
  const data=new Map([['main',primary],['previous',backup]]);
  const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
  if(cloud)acceptCloudCheckpoint(storage,{keys},JSON.stringify(current),101);
  else saveGame(storage,decodeSave(JSON.stringify(current),101).state,101,keys);
  assert.equal(JSON.parse(data.get('previous')).version,2);
  assert.deepEqual(JSON.parse(data.get('previous')).state,JSON.parse(primary).state);
  assert.equal(loadGame(storage,101,keys).savedAt,101);
  if(old)assert.throws(()=>old.loadGame(storage,101,keys));
  data.set('main','corrupt');
  assert.equal(loadGame(storage,101,keys).savedAt,95);
 }
});

test('a current reader can finish a completed catch-up ledger via full skill refund while first admission is paused',async t=>{
 const {request,sql,env,read}=harness(t),state=createGame(328),[c]=state.characters;
 Object.assign(c,{job:'rebellion',jobLevel:10,skills:{rapid_shower:1},jobCatchUp:recordEarlyPromotion(null,'gunslinger','rebellion',40)});
 c.jobCatchUp.stages.gunslinger.level=JOBS.gunslinger.jobLevelCap;
 const previous=JSON.parse(encodeSave(state,100));
 const quote=skillRefundQuote(c);
 assert.ok(quote);
 delete env.JOB_CATCH_UP_V1;
 sql.prepare('UPDATE saves SET envelope=?').run('rt-card-vR:'+JSON.stringify(previous));
 assert.equal(command(state,{type:'full-skill-refund',ids:[c.id],expected:quote.key}),null);
 assert.equal(c.skillRefundJob,'rebellion');
 const envelope=JSON.parse(encodeSave(state,101));
 assert.equal(envelope.version,1);
 assert.equal((await request('PUT',path,{...protocol,expectedCheckpoint:10,envelope},false)).status,428);
 assert.match(read().envelope,/^rt-card-vR:/);
 const save=await request('PUT',path,{...protocol,expectedCheckpoint:10,envelope});
 assert.equal(save.status,200,await save.clone().text());
 assert.match(read().envelope,/^rt-card-v6:/);
});
