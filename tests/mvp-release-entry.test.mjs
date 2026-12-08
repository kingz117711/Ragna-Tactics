import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHmac} from 'node:crypto';
import {readFileSync,rmSync} from 'node:fs';
const {Miniflare}=await import('miniflare').catch(()=>import('../deps/node_modules/miniflare/dist/src/index.js'));
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {soloTestPartySave} from './fixtures/mvp-native-replay.mjs';
import {soloSources} from '../cloudflare/solo-mvp/sources.js';
import {encodeSave} from '../src/persistence.js';
import {cloudGetSave,cloudSoloMvpAction} from '../src/auth.js';
import {createSoloMvpSession} from '../src/solo-mvp-session.js';
import {populateFieldMvps} from '../src/sim.js';
import {MAPS,monsterMaxHp} from '../src/data.js';

test('release entry is off by default, retains save access on disable, and admits native rosters with no QA switch',async()=>{
 const {stage,opts,cloud}=stageSoloWorker();
 const nativeHandoff=process.env.RT_SOLO_NATIVE_HANDOFF==='1';
 opts.bindings={MVP_CARD_CATALOG_V2:'1',...(nativeHandoff?{SOLO_MVP_CLIENT:'1'}:{}),ALLOWED_ORIGINS:'https://ragna-t.pages.dev'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 let mf=new Miniflare(opts);
 const call=(path,method='GET',body,token)=>mf.dispatchFetch('https://release-test.invalid'+path,{
  method,headers:{Origin:'https://ragna-t.pages.dev',...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},
  ...(body===undefined?{}:{body:JSON.stringify({...body,...(method==='PUT'&&path.startsWith('/save-protocol/v2')?{travelPackProtocol:1}:{})})})
 });
 const json=async(response,status=200)=>{
  assert.equal(response.status,status,await response.clone().text());
  return response.json();
 };
 const versioned='/save-protocol/v2/slots/1';
 const ready='/solo-mvp/v1/drake/start';
 try {
  let db=await mf.getD1Database('DB');
  for(const name of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
   const sql=readFileSync(new URL(name,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  }
  for(const name of ['health','solo-mvp/v1/drake/start']){
   const res=await call('/'+name,name==='health'?'GET':'POST',name==='health'?undefined:{leader:'c1'});
   assert.equal(res.headers.get('access-control-allow-origin'),'https://ragna-t.pages.dev');
   const result=await json(res,name==='health'?200:404);
   assert.equal(result.soloMvpProtocol,undefined);
  }
  const {token}=await json(await call('/auth/register','POST',{
   username:'ReleaseOwner',password:'disposable test only',email:'releaseowner@example.invalid'
  }),201);
  assert.equal((await json(await call('/auth/me?travelPackProtocol=1','GET',undefined,token))).travelPackProtocol,1);
  await mf.dispose();
  opts.bindings.SOLO_MVP_ENABLED='1';
  opts.bindings.SOLO_MVP_REWARD_KEY='local test reward key - no production credentials';
  mf=new Miniflare(opts);
  assert.equal((await json(await call('/health'))).soloMvpProtocol,1);
  await json(await call(ready,'POST',{leader:'c1'}),401);
  await json(await call('/qa-solo2/drake/start','POST',{leader:'c1'},token),404);
  let checkpoint=null,drake;
  for(const [kind,source] of Object.entries(soloSources)){
   const save=soloTestPartySave(kind);
   if(source.field)populateFieldMvps(save,MAPS[source.mapId]);
   if(nativeHandoff&&kind==='drake'){
    save.characters[0].supplyBuffs={haste:{item:'quickstrike',remaining:30}};
    save.characters[0].travelPack={blue_potion:500,windstep:50,fire_converter:100};
   }
   const envelope=JSON.parse(encodeSave(save));
   checkpoint=(await json(await call(versioned,'PUT',{cardSaveProtocol:2,expectedCheckpoint:checkpoint,envelope},token))).checkpoint;
   const startPath='/solo-mvp/v1/'+kind+'/start';
   if(kind==='drake')await json(await call(startPath,'POST',{leader:'c1',saveRevision:checkpoint-1},token),409);
   const first=await json(await call(startPath,'POST',{leader:'c1',saveRevision:checkpoint},token));
   assert.equal(first.mapId,source.mapId);
   assert.equal(first.hp,monsterMaxHp({kind:source.kind,mapId:source.mapId,isFieldMvp:source.field}));
   assert.equal(first.probe,undefined);
   assert.equal(first.frame.boss.hp,first.hp);
   assert.equal(first.frame.party.length,5);
   const repeat=await json(await call(startPath,'POST',{leader:'c1',saveRevision:checkpoint},token));
   assert.deepEqual(repeat,first);
   if(kind==='drake')drake=first;
  }
  const aimWin=process.env.RT_SOLO_TEST_ROLL==='win';
  if(nativeHandoff){
   const map='sunken-captain',save=soloTestPartySave('drake');
   populateFieldMvps(save,MAPS[map]);
   save.inventory.zeny=123456;
   save.characters[0].supplyBuffs={haste:{item:'quickstrike',remaining:30}};
   save.characters[0].travelPack={blue_potion:500,windstep:50,fire_converter:100};
   checkpoint=(await json(await call(versioned,'PUT',{cardSaveProtocol:2,expectedCheckpoint:checkpoint,envelope:JSON.parse(encodeSave(save))},token))).checkpoint;
  }
  // Pick the local test key after we know the randomly generated attempt ID.
  // The release Worker uses the real HMAC implementation; no bypass is shipped.
  opts.bindings.SOLO_MVP_REWARD_KEY=Array.from({length:1000},(_,i)=>'local isolated release test signing key '+i).find(key=>{
   const n=createHmac('sha256',key).update(JSON.stringify(['solo-2',1,drake.id])).digest().readUInt32BE(0);
   return (n<Math.floor(2**32/100))===aimWin;
  });
  assert.ok(opts.bindings.SOLO_MVP_REWARD_KEY);
  await mf.dispose();
  mf=new Miniflare(opts);
  const prefix='/solo-mvp/v1/drake',apiBase='https://release-test.invalid';
  const nativeFetch=(url,init)=>mf.dispatchFetch(url,init);
  const readURL=versioned+'?cardSaveProtocol=2&checkpoint=1&travelPackProtocol=1';
  const owner={token};
  const client=createSoloMvpSession({
   getOwner:()=>owner,
   request:(s,kind,action,body)=>cloudSoloMvpAction(apiBase,s.token,kind,action,body,nativeFetch),
   readSave:s=>cloudGetSave(apiBase,s.token,1,nativeFetch,{cardSaveProtocol:2,checkpoint:true,travelPackProtocol:1})
  });
  const restart=await client.start({kind:'drake',leader:'c1',restart:true,confirmSavedParty:async()=>checkpoint});
  assert.equal(restart.id,drake.id);
  assert.equal(restart.hp,drake.hp);
  assert.notEqual(restart.epoch,drake.epoch);
  const pin=f=>({id:f.id,epoch:f.epoch,rev:f.rev});
  await json(await call(prefix+'/step','POST',pin(drake),token),409);
  let fight=restart;
  for(let i=0;i<60&&fight.phase!=='finished';i++){
   const next=await client.pulse();
   if(!next){await new Promise(r=>setTimeout(r,250));continue;}
   fight=next;
  }
  assert.equal(fight.result?.clear,true);
  assert.equal(fight.frame.boss.hp,0);
  const confirmed=await client.settle();
  const settled=confirmed.receipt;
  assert.equal(settled.won,Number(aimWin));
  assert.equal(settled.checkpoint,checkpoint+Number(nativeHandoff||settled.won));
  assert.deepEqual(await json(await call(prefix+'/settle','POST',{...pin(fight),saveRevision:checkpoint},token)),settled);
  assert.deepEqual(await json(await call(ready,'POST',{leader:'c1',restart:true,saveRevision:checkpoint},token)),{id:fight.id,receipt:settled});
  const saved=await json(await call(readURL,'GET',undefined,token));
  assert.equal(saved.checkpoint,checkpoint+Number(nativeHandoff||settled.won));
  assert.equal(saved.envelope.state.inventory.cards.drake??0,settled.won);
  assert.deepEqual(confirmed.save,saved);
  if(nativeHandoff){
   assert.equal(saved.envelope.state.maps['sunken-captain'].mvpDefeatCount,1);
   assert.ok(saved.envelope.state.inventory.zeny>=123456);
   const boss=saved.envelope.state.maps['sunken-captain'].monsters.find(m=>m.kind==='drake');
   assert.equal(boss.hp,0);
   assert.equal(boss.respawn,settled.respawnSeconds);
   const haste=saved.envelope.state.characters[0].supplyBuffs?.haste;
   assert.equal(haste?.item,'quickstrike');
   assert.ok(haste.remaining>0&&haste.remaining<30);
   const carried=saved.envelope.state.characters[0].travelPack;
   assert.ok(carried.blue_potion>0&&carried.blue_potion<=500);
   assert.equal(carried.windstep,50);
   assert.equal(carried.fire_converter,100);
   const overstock=structuredClone(saved.envelope);
   overstock.state.inventory.cards.drake=(overstock.state.inventory.cards.drake??0)+1;
   overstock.savedAt++;
   await json(await call(versioned,'PUT',{cardSaveProtocol:2,expectedCheckpoint:saved.checkpoint,envelope:overstock},token),422);
  }
  if(aimWin)await json(await call('/save-protocol/v1/slots/1?cardSaveProtocol=1','GET',undefined,token),428);
  if(nativeHandoff){
   await json(await call(versioned+'?cardSaveProtocol=2&checkpoint=1','GET',undefined,token),428);
   await json(await call(versioned,'DELETE',{cardSaveProtocol:2,expectedCheckpoint:saved.checkpoint},token),428);
   const legacy=structuredClone(saved.envelope);
   delete legacy.state.characters[0].travelPack;legacy.savedAt++;
   const stale=await mf.dispatchFetch('https://release-test.invalid'+versioned,{method:'PUT',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({cardSaveProtocol:2,expectedCheckpoint:saved.checkpoint,envelope:legacy})});
   await json(stale,428);
   const tooMany=structuredClone(saved.envelope);
   tooMany.state.characters[0].supplies={blue_potion:100};
   await json(await call(versioned,'PUT',{cardSaveProtocol:2,expectedCheckpoint:saved.checkpoint,envelope:tooMany},token),422);
   assert.deepEqual(await json(await call(readURL,'GET',undefined,token)),saved);
  }
  const dbAfter=await mf.getD1Database('DB');
  assert.equal((await dbAfter.prepare("SELECT count(*) AS n FROM solo_mvp_attempts").first()).n,14);
  const settledRow=await dbAfter.prepare("SELECT roster FROM solo_mvp_attempts WHERE kind='drake'").first();
  assert.deepEqual(Object.keys(JSON.parse(settledRow.roster)),['spawn']);
  await mf.dispose();
  delete opts.bindings.SOLO_MVP_ENABLED;
  delete opts.bindings.SOLO_MVP_CLIENT;
  mf=new Miniflare(opts);
  assert.equal((await json(await call('/health'))).soloMvpProtocol,undefined);
  await json(await call(ready,'POST',{leader:'c1'},token),404);
  const rollbackMe=await json(await call('/auth/me?cardSaveProtocol=1','GET',undefined,token));
  assert.equal(rollbackMe.soloMvpProtocol,undefined);
  assert.equal(rollbackMe.soloMvpSaveProtocol,aimWin?2:undefined);
  assert.deepEqual(await json(await call(readURL,'GET',undefined,token)),saved);
 }finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
