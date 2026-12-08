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

test('release entry is off by default, retains save access on disable, and admits native rosters with no QA switch',async()=>{
 const {stage,opts,cloud}=stageSoloWorker();
 const previousRoot=process.env.RT_SOLO_CLIENT_ROOT;
 assert.ok(!previousRoot||!process.env.RT_SOLO_WORKER_BUNDLE,'Mixed-version testing requires two separate source builds.');
 const previous=previousRoot?stageSoloWorker(pathToFileURL(resolve(previousRoot)+'/')):null;
 const beforeUpgrade=()=>previous
  ? {...previous.opts,d1Persist:opts.d1Persist,bindings:opts.bindings,durableObjects:opts.durableObjects}
  : opts;
 const nativeHandoff=process.env.RT_SOLO_NATIVE_HANDOFF==='1';
 const useCarry=nativeHandoff&&process.env.RT_SOLO_EXPANDED_CARRY==='1';
 const useRanks=useCarry&&process.env.RT_SOLO_EXPANDED_RANKS==='1';
 const useEnchant=useRanks&&process.env.RT_SOLO_FORGE_DUST==='1';
 assert.ok(!previous||!useEnchant,'Do not enable Forge while the previous Worker is serving.');
 const enchantPath='/save-protocol/v4/slots/1', enchantWire=useEnchant?{gearEnchantProtocol:1}:{};
 const carry={...(useCarry?{potionCarryProtocol:1}:{}),...(useRanks?{skillRankSaveProtocol:1}:{})};
 const stageRanks=save=>{
  if(!useRanks)return;
  const healer=save.characters[1];
  healer.skills.angelus=2;
  healer.skills.divine_protection=3;
 };
 opts.bindings={MVP_CARD_CATALOG_V2:'1',...(useCarry?{POTION_CARRY_V1:'1'}:{}),...(useRanks?{SKILL_RANK_SAVE_V1:'1'}:{}),...(nativeHandoff?{SOLO_MVP_CLIENT:'1'}:{}),ALLOWED_ORIGINS:'https://ragna-t.pages.dev'};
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
  const owner={token};
  const client=createSoloMvpSession({
   getOwner:()=>owner,
   request:(s,kind,action,body)=>cloudSoloMvpAction(apiBase,s.token,kind,action,action==='settle'?{...body,...enchantWire}:body,nativeFetch),
   readSave:s=>cloudGetSave(apiBase,s.token,1,nativeFetch,{cardSaveProtocol:2,checkpoint:true,travelPackProtocol:1,...carry,...enchantWire})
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
  if(nativeHandoff){
   // A second browser changes only a converter on a live-format save
   // after the native simulation has finished but before settlement.
   // Settlement must not replace that newer pack with the pinned one.
   const before=await json(await call(readURL,'GET',undefined,token));
   const changed=structuredClone(before.envelope);
   changed.state.characters[0].travelPack.fire_converter=99;
   changed.savedAt++;
   const wrote=await json(await call(versioned,'PUT',{cardSaveProtocol:2,...carry,expectedCheckpoint:checkpoint,envelope:changed},token));
   const blocked=await json(await call(prefix+'/settle','POST',{...pin(fight),saveRevision:wrote.checkpoint},token),409);
   assert.match(blocked.error,/native party or boss changed/);
   const kept=await json(await call(readURL,'GET',undefined,token));
   assert.equal(kept.envelope.state.characters[0].travelPack.fire_converter,99);
   assert.equal(kept.checkpoint,wrote.checkpoint);
   const buffChange=structuredClone(before.envelope);
   buffChange.savedAt=changed.savedAt+1;
   buffChange.state.characters[0].supplyBuffs.haste.remaining=55;
   const buffWrite=await json(await call(versioned,'PUT',{cardSaveProtocol:2,...carry,expectedCheckpoint:kept.checkpoint,envelope:buffChange},token));
   await json(await call(prefix+'/settle','POST',{...pin(fight),saveRevision:buffWrite.checkpoint},token),409);
   const buffKept=await json(await call(readURL,'GET',undefined,token));
   assert.equal(buffKept.envelope.state.characters[0].supplyBuffs.haste.remaining,55);
   const original=structuredClone(before.envelope);original.savedAt=buffChange.savedAt+1;
   checkpoint=(await json(await call(versioned,'PUT',{cardSaveProtocol:2,...carry,expectedCheckpoint:buffKept.checkpoint,envelope:original},token))).checkpoint;
  }
  if(useEnchant){
   const current=await json(await call(readURL,'GET',undefined,token));
   const db=await mf.getD1Database('DB');
   const fixture='rt-card-v7:'+JSON.stringify(current.envelope);
   // A newer tab has marked the save without adding any new catalog gear.
   await db.prepare('UPDATE saves SET envelope=? WHERE user_id=1 AND slot=1 AND updated_at=?')
    .bind(fixture,checkpoint).run();
   await json(await call(prefix+'/settle','POST',{...pin(fight),saveRevision:checkpoint},token),428);
   assert.deepEqual(await db.prepare('SELECT envelope AS raw,updated_at AS checkpoint FROM saves WHERE user_id=1 AND slot=1').first(),{raw:fixture,checkpoint});
  }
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
  if(useEnchant){
   assert.equal(settled.dust,12);
   assert.equal(saved.envelope.state.inventory.materials['Enchanting Dust'],12);
   await json(await call(versioned+'?cardSaveProtocol=2&checkpoint=1&potionCarryProtocol=1&travelPackProtocol=1&skillRankSaveProtocol=1','GET',undefined,token),428);
  }else assert.equal(settled.dust,undefined);
  if(nativeHandoff){
   assert.equal(saved.envelope.state.maps['sunken-captain'].mvpDefeatCount,1);
   assert.ok(saved.envelope.state.inventory.zeny>=123456);
   const boss=saved.envelope.state.maps['sunken-captain'].monsters.find(m=>m.kind==='drake');
   assert.equal(boss.hp,0);
   assert.equal(boss.respawn,settled.respawnSeconds);
   const haste=saved.envelope.state.characters[0].supplyBuffs?.haste;
   assert.equal(haste?.item,'quickstrike');
   assert.ok(haste.remaining>0&&haste.remaining<30);
   if(useRanks){
     assert.equal(saved.envelope.state.characters[1].skills.angelus,2);
     await json(await call('/save-protocol/v2/slots/1?cardSaveProtocol=2&potionCarryProtocol=1','GET',undefined,token),428);
   }
   if(useCarry){
     assert.equal(saved.catalogProtocol,2);
     assert.ok(saved.envelope.state.characters[0].supplies.blue_potion>0);
     await json(await call(versioned+'?cardSaveProtocol=2&checkpoint=1','GET',undefined,token),428);
   }
   const carried=saved.envelope.state.characters[0].travelPack;
   if(!useCarry)assert.ok(carried.blue_potion>0&&carried.blue_potion<=500);
   assert.equal(carried.windstep,50);
   assert.equal(carried.fire_converter,100);
   const overstock=structuredClone(saved.envelope);
   overstock.state.inventory.cards.drake=(overstock.state.inventory.cards.drake??0)+1;
   overstock.savedAt++;
   await json(await call(useEnchant?enchantPath:versioned,'PUT',{cardSaveProtocol:2,travelPackProtocol:1,...carry,...enchantWire,expectedCheckpoint:saved.checkpoint,envelope:overstock},token),422);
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
   tooMany.state.characters[0].travelPack.blue_potion=501;
   await json(await call(useEnchant?enchantPath:versioned,'PUT',{cardSaveProtocol:2,travelPackProtocol:1,...carry,...enchantWire,expectedCheckpoint:saved.checkpoint,envelope:tooMany},token),422);
   assert.deepEqual(await json(await call(readURL,'GET',undefined,token)),saved);
  }
  const dbAfter=await mf.getD1Database('DB');
  assert.equal((await dbAfter.prepare("SELECT count(*) AS n FROM solo_mvp_attempts").first()).n,nativeHandoff?15:14);
  const settledRow=await dbAfter.prepare("SELECT roster FROM solo_mvp_attempts WHERE kind='drake'").first();
  assert.deepEqual(Object.keys(JSON.parse(settledRow.roster)),['spawn']);
  await mf.dispose();
  delete opts.bindings.SOLO_MVP_ENABLED;
  delete opts.bindings.SOLO_MVP_CLIENT;
  delete opts.bindings.SKILL_RANK_SAVE_V1;
  if(useRanks)delete opts.bindings.POTION_CARRY_V1;
  mf=new Miniflare(opts);
  assert.equal((await json(await call('/health'))).soloMvpProtocol,undefined);
  await json(await call(ready,'POST',{leader:'c1'},token),404);
  const rollbackMe=await json(await call('/auth/me?cardSaveProtocol=1','GET',undefined,token));
  assert.equal(rollbackMe.soloMvpProtocol,undefined);
  assert.equal(rollbackMe.soloMvpSaveProtocol,aimWin||nativeHandoff?2:undefined);
  assert.deepEqual(await json(await call(readURL,'GET',undefined,token)),saved);
 }finally{
  await mf.dispose();
  rmSync(stage,{recursive:true,force:true});
  if(previous)rmSync(previous.stage,{recursive:true,force:true});
 }
});
