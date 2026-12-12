import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker from '../cloudflare/worker.js';
import {SoloStartEnd} from '../cloudflare/solo-mvp/encounter.js';
import {createGame} from '../src/sim.js';
import {encodeSave} from '../src/persistence.js';
import {recordEarlyPromotion} from '../src/job-catch-up.js';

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
 const env={DB,MVP_CARD_CATALOG_V2:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',ARMORY_ACQUISITION_V1:'1',SAVE_CONFLICT_GUARD:'1',FIELD_CARD_READER_V1:'1',GEAR_ENCHANT_PILOT:'1',GEAR_ENCHANT_PILOT_USER_ID:'1',GEAR_ENCHANT_DUST_COST:'3'};
 const request=(method,url,body,reader=true)=>worker.fetch(new Request('https://example.test'+url+(url.includes('?')?'&':'?')+'armoryReader=1&skillRefundReader=1'+(reader?'&jobCatchUpReader=1':''),{
  method,headers:{Authorization:'Bearer session','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),
 }),env);
 const read=()=>sql.prepare('SELECT envelope,updated_at FROM saves WHERE user_id=1 AND slot=1').get();
 return {request,initial,read,env};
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
 assert.match(stored,/^rt-card-v6:/);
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
