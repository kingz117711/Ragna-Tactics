import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHmac} from 'node:crypto';
import {readFileSync,rmSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare').catch(()=>import('../deps/node_modules/miniflare/dist/src/index.js'));
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {soloTestPartySave} from './fixtures/mvp-native-replay.mjs';
import {soloSources} from '../cloudflare/solo-mvp/sources.js';
import {encodeSave} from '../src/persistence.js';
const clientModule = name => process.env.RT_SOLO_CLIENT_ROOT
  ? import(pathToFileURL(resolve(process.env.RT_SOLO_CLIENT_ROOT,'src',name)).href)
  : import('../src/'+name);
const {cloudGetSave,cloudSoloMvpAction}=await clientModule('auth.js');
const {createSoloMvpSession}=await clientModule('solo-mvp-session.js');
import {populateFieldMvps} from '../src/sim.js';
import {MAPS,monsterMaxHp} from '../src/data.js';
import {POTION_IDS,setCarriedSupply} from '../src/travel-supplies.js';

test('Solo MVP retains an existing field-card save generation after real settlement',async()=>{
 const {stage,opts,cloud}=stageSoloWorker();
 const previousRoot=process.env.RT_SOLO_CLIENT_ROOT;
 assert.ok(!previousRoot||!process.env.RT_SOLO_WORKER_BUNDLE,'Mixed-version testing requires two separate source builds.');
 const previous=previousRoot?stageSoloWorker(pathToFileURL(resolve(previousRoot)+'/')):null;
 const beforeUpgrade=()=>previous
  ? {...previous.opts,d1Persist:opts.d1Persist,bindings:opts.bindings,durableObjects:opts.durableObjects}
  : opts;
 // This compatibility fixture creates a v8 row, which requires the
 // cumulative Forge/carry/rank wire; ordinary MVP coverage lives separately.
 const nativeHandoff=true,useCarry=true,useRanks=true,useEnchant=true;
 assert.ok(!previous,'The previous reader is exercised by the explicit 428 checks below.');
 const enchantPath='/save-protocol/v4/slots/1', enchantWire=useEnchant?{gearEnchantProtocol:1}:{};
 const carry={...(useCarry?{potionCarryProtocol:1}:{}),...(useRanks?{skillRankSaveProtocol:1}:{})};
 const stageRanks=save=>{
  if(!useRanks)return;
  const healer=save.characters[1];
  healer.skills.angelus=2;
  healer.skills.divine_protection=3;
 };
 opts.bindings={FIELD_CARD_READER_V1:'1',MVP_CARD_CATALOG_V2:'1',...(useCarry?{POTION_CARRY_V1:'1'}:{}),...(useRanks?{SKILL_RANK_SAVE_V1:'1'}:{}),...(nativeHandoff?{SOLO_MVP_CLIENT:'1'}:{}),ALLOWED_ORIGINS:'https://ragna-t.pages.dev'};
 if(useEnchant)Object.assign(opts.bindings,{GEAR_ENCHANT_PILOT:'1',GEAR_ENCHANT_DUST_COST:'3',GEAR_ENCHANT_MVP_DUST:'1'},
  process.env.RT_SOLO_NAMED_FORGE_PILOT==='1'?{GM_OWNER_MONITOR_ID:'1',GEAR_ENCHANT_PILOT_OWNER_USERNAME:'releaseowner'}:{GEAR_ENCHANT_PILOT_USER_ID:'1'});
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 let mf=new Miniflare(beforeUpgrade());
 const call=(path,method='GET',body,token)=>mf.dispatchFetch('https://release-test.invalid'+path,{
  method,headers:{Origin:'https://ragna-t.pages.dev',...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},
  ...(body===undefined?{}:{body:JSON.stringify({...body,...(method==='PUT'&&/^\/save-protocol\/v[23]\//.test(path)?{travelPackProtocol:1}:{})})})
 });
 const json=async(response,status=200)=>{
  assert.equal(response.status,status,await response.clone().text());
  return response.json();
 };
 const versioned=useRanks?'/save-protocol/v3/slots/1':'/save-protocol/v2/slots/1';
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
  mf=new Miniflare(beforeUpgrade());
  assert.equal((await json(await call('/health'))).soloMvpProtocol,1);
  await json(await call(ready,'POST',{leader:'c1'}),401);
  await json(await call('/qa-solo2/drake/start','POST',{leader:'c1'},token),404);
  let checkpoint=null,drake;
  for(const [kind,source] of Object.entries(soloSources)){
   const save=soloTestPartySave(kind);
   if(source.field)populateFieldMvps(save,MAPS[source.mapId]);
   if(nativeHandoff&&kind==='drake'){
    save.characters[0].supplyBuffs={haste:{item:'quickstrike',remaining:30}};
    save.characters[0].travelPack={...(!useCarry?{blue_potion:500}:{}),windstep:50,fire_converter:100};
   }
   if(nativeHandoff&&kind==='baphomet'&&!useCarry)save.characters[0].travelPack={windstep:50};
   if(useCarry&&['drake','baphomet'].includes(kind))for(const id of POTION_IDS)setCarriedSupply(save.characters[0],id,100);
   stageRanks(save);
   const envelope=JSON.parse(encodeSave(save));
   checkpoint=(await json(await call(versioned,'PUT',{cardSaveProtocol:2,...carry,expectedCheckpoint:checkpoint,envelope},token))).checkpoint;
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
   if(nativeHandoff&&kind==='baphomet'){
    // Restocking an unfinished expanded-carry fight must not replay the old
    // allocation, which would silently discard (or recreate) the new stock.
    if(useCarry)setCarriedSupply(save.characters[0],'blue_potion',99);
    else save.characters[0].travelPack.windstep=49;
    checkpoint=(await json(await call(versioned,'PUT',{cardSaveProtocol:2,...carry,expectedCheckpoint:checkpoint,envelope:JSON.parse(encodeSave(save))},token))).checkpoint;
    const changed=await json(await call(startPath,'POST',{leader:'c1',saveRevision:checkpoint,restart:true},token));
    assert.notEqual(changed.id,first.id);
   }
  }
  const aimWin=process.env.RT_SOLO_TEST_ROLL==='win';
  if(nativeHandoff){
   const map='sunken-captain',save=soloTestPartySave('drake');
   populateFieldMvps(save,MAPS[map]);
   save.inventory.zeny=123456;
   save.characters[0].supplyBuffs={haste:{item:'quickstrike',remaining:30}};
   save.characters[0].travelPack={...(!useCarry?{blue_potion:500}:{}),windstep:50,fire_converter:100};
   if(useCarry)for(const id of POTION_IDS)setCarriedSupply(save.characters[0],id,100);
   stageRanks(save);
   checkpoint=(await json(await call(versioned,'PUT',{cardSaveProtocol:2,...carry,expectedCheckpoint:checkpoint,envelope:JSON.parse(encodeSave(save))},token))).checkpoint;
  }
  if(previous){
   // The old runtime has a live, partially played fight before the update.
   const initial=await json(await call(ready,'POST',{leader:'c1',saveRevision:checkpoint,restart:true},token));
   let advance;
   for(let i=0;i<8;i++){
    advance=await call('/solo-mvp/v1/drake/step','POST',{id:initial.id,epoch:initial.epoch,rev:initial.rev},token);
    if(advance.status!==425)break;
    await new Promise(r=>setTimeout(r,100));
   }
   const partial=await json(advance);
   assert.ok(partial.rev>initial.rev);
   assert.equal(partial.done,false);
   drake={...initial,...partial};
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
  const readURL=(useEnchant?enchantPath:versioned)+'?cardSaveProtocol=2&checkpoint=1&travelPackProtocol=1'+(useCarry?'&potionCarryProtocol=1':'')+(useRanks?'&skillRankSaveProtocol=1':'')+(useEnchant?'&gearEnchantProtocol=1':'');
  const current=await json(await call(readURL,'GET',undefined,token));
  current.envelope.state.inventory.cards={...current.envelope.state.inventory.cards,ferus:1,uzhas:1};
  const labDb=await mf.getD1Database('DB');
  await labDb.prepare('UPDATE saves SET envelope=? WHERE user_id=1 AND slot=1 AND updated_at=?')
    .bind('rt-card-v8:'+JSON.stringify(current.envelope),checkpoint).run();
  await json(await call(ready,'POST',{leader:'c1',saveRevision:checkpoint,restart:true,gearEnchantProtocol:1},token),428);
  const fieldWire={...enchantWire,fieldCardSaveProtocol:1};
  const owner={token};
  const client=createSoloMvpSession({
   getOwner:()=>owner,
   request:(s,kind,action,body)=>cloudSoloMvpAction(apiBase,s.token,kind,action,['start','settle'].includes(action)?{...body,...fieldWire}:body,nativeFetch),
   readSave:s=>cloudGetSave(apiBase,s.token,1,nativeFetch,{cardSaveProtocol:2,checkpoint:true,travelPackProtocol:1,...carry,...fieldWire})
  });
  const restart=await client.start({kind:'drake',leader:'c1',restart:true,confirmSavedParty:async()=>checkpoint});
  assert.equal(restart.id,drake.id);
  assert.equal(restart.hp,drake.hp);
  if(previous)assert.equal(restart.frame.boss.hp,restart.hp);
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
  assert.equal(settled.checkpoint,checkpoint+1);
  assert.equal(settled.dust,12);
  assert.equal(confirmed.save.envelope.state.inventory.cards.ferus,1);
  assert.equal(confirmed.save.envelope.state.inventory.cards.uzhas,1);
  const after=await labDb.prepare('SELECT envelope,updated_at FROM saves WHERE user_id=1 AND slot=1').first();
  assert.match(after.envelope,/^rt-card-v8:/);
  assert.equal(after.updated_at,checkpoint+1);
  assert.deepEqual(await json(await call(prefix+'/settle','POST',{...pin(fight),saveRevision:checkpoint,...fieldWire},token)),settled);
  await json(await call(readURL,'GET',undefined,token),428);
 }finally{
  await mf.dispose();
  rmSync(stage,{recursive:true,force:true});
  if(previous)rmSync(previous.stage,{recursive:true,force:true});
 }
});
