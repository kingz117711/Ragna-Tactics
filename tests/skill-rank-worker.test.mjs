import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,rmSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {POTION_IDS,setCarriedSupply} from '../src/travel-supplies.js';

test('isolated Worker: new skill ranks require a distinct compatible route, and survive shrinking and a paused rollout',async()=>{
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const mf=new Miniflare(opts);
 let baselineStage=null,baselineOpts=null;
 const readerOnlyOpts={...opts,bindings:{...opts.bindings,POTION_CARRY_V1:'0',SKILL_RANK_SAVE_V1:'0'}};
 try{
  const db=await mf.getD1Database('DB');
  const currentPrefix=async()=> (await (await mf.getD1Database('DB')).prepare('SELECT substr(envelope,1,11) AS prefix FROM saves LIMIT 1').first()).prefix;
  for(const file of ['schema.sql','registration.sql']){
   const sql=readFileSync(new URL(file,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
   await db.batch(sql.split(/;\s*(?:\n|$)/).map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)));
  }
  let token;
  async function req(path,method='GET',body){
   const r=await mf.dispatchFetch('https://test.invalid'+path,{method,
     headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
     ...(body===undefined?{}:{body:JSON.stringify(body)})});
   return {code:r.status,data:await r.json()};
  }
  const signup=await req('/auth/register','POST',{username:'CarryTest',password:'disposable carry fixture',email:'carry@example.invalid'});
  assert.equal(signup.code,201,JSON.stringify(signup.data));token=signup.data.token;

  const state=createGame(410),c=state.characters[0];
  Object.assign(c,{job:'taekwon',jobLevel:45,skills:{},activeSkills:[],activeSkill:null});
  const snapshot=()=>JSON.parse(encodeSave(state)),base=snapshot();
  c.skills={tk_flying:9,tk_kihop:5};
  Object.assign(state.characters[1],{job:'professor',level:99,jobLevel:50,skills:{professor_spirit_ward:10}});
  for(const id of POTION_IDS)setCarriedSupply(c,id,100);
  const expanded=snapshot();
  const v2='/save-protocol/v2/slots/1',v3='/save-protocol/v3/slots/1';
  const carry={cardSaveProtocol:2,potionCarryProtocol:1},rank={...carry,skillRankSaveProtocol:1,travelPackProtocol:1};
  const read=(path,options)=>req(path+'?checkpoint=1&'+new URLSearchParams(options));
  const put=(path,options,expectedCheckpoint,envelope)=>req(path,'PUT',{...options,expectedCheckpoint,envelope});
  const profile='/auth/me?cardSaveProtocol=1&potionCarryProtocol=1&skillRankSaveProtocol=1&travelPackProtocol=1';
  assert.equal((await req(profile)).data.skillRankSaveProtocol,1);
  assert.equal((await put(v2,rank,null,expanded)).code,428,'merely supplying new fields to old route cannot upgrade');
  assert.equal((await put(v3,carry,null,expanded)).code,428);
  for(const bad of [0,1.5,6,999,'2',null]){
    const invalid=structuredClone(expanded);
    invalid.state.characters[0].skills.tk_kihop=bad;
    assert.equal((await put(v2,carry,null,invalid)).code,422);
    assert.equal((await put(v3,rank,null,invalid)).code,422);
  }
  const bootsOnly=structuredClone(base);
  bootsOnly.state.inventory.gearItems=[{uid:'g90909',itemId:'progression_140_ranged_footwear',refine:0,affixes:[{id:'fleet_footwear',value:9}]}];
  const oldBootPath=v2,bootPath=v3;
  assert.equal((await put(oldBootPath,carry,null,bootsOnly)).code,428);
  for(const [itemId,value] of [['progression_140_ranged_footwear',15],['progression_90_ranged_footwear',9],['progression_140_ranged_armor',9]]){
   const invalid=structuredClone(bootsOnly);
   Object.assign(invalid.state.inventory.gearItems[0],{itemId,affixes:[{id:'fleet_footwear',value}]});
   assert.equal((await put(bootPath,rank,null,invalid)).code,422);
  }
  const existingPack=structuredClone(base);
  existingPack.state.characters[0].travelPack={blue_potion:500,windstep:50,fire_converter:100};
  const pack={cardSaveProtocol:2,travelPackProtocol:1};
  if(process.env.RT_PRODUCTION_SNAPSHOT){
   const baseline=stageSoloWorker(pathToFileURL(process.env.RT_PRODUCTION_SNAPSHOT.replace(/\/$/,'')+'/'));
   baselineStage=baseline.stage;
   baselineOpts={...baseline.opts,d1Databases:opts.d1Databases,d1Persist:opts.d1Persist,
    durableObjects:opts.durableObjects,bindings:{MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1'}};
   await mf.setOptions(baselineOpts);
  }
  let before=await put(v2,pack,null,existingPack);
  assert.equal(before.code,200,JSON.stringify(before.data));
  // Worker-first rollout: the new Worker is deployed but admits no new v6
  // checkpoints. The deployed Pages protocol must still read and save v5.
  await mf.setOptions(readerOnlyOpts);
  const existingRead=await read(v2,pack);
  assert.equal(existingRead.code,200);
  assert.deepEqual(existingRead.data.envelope.state.characters[0].travelPack,existingPack.state.characters[0].travelPack);
  assert.equal((await req(profile)).data.skillRankSaveProtocol,undefined);
  assert.equal((await put(v3,rank,before.data.checkpoint,bootsOnly)).code,428);
  before=await put(v2,pack,existingRead.data.checkpoint,existingRead.data.envelope);
  assert.equal(before.code,200,JSON.stringify(before.data));
  await mf.setOptions(opts);
  assert.equal(await currentPrefix(),'rt-card-v5:');
  bootsOnly.state.characters[0].travelPack=structuredClone(existingPack.state.characters[0].travelPack);
  const bootWrite=await put(bootPath,rank,before.data.checkpoint,bootsOnly);assert.equal(bootWrite.code,200,JSON.stringify(bootWrite.data));
  assert.equal((await read(oldBootPath,carry)).code,428);
  const bootRead=await read(bootPath,rank);assert.equal(bootRead.code,200);
  assert.equal(await currentPrefix(),'rt-card-v6:');
  assert.deepEqual(bootRead.data.envelope.state.characters[0].travelPack,{blue_potion:500,windstep:50,fire_converter:100});
  assert.equal((await read(v2,pack)).code,428,'a v5 reader cannot read a converted v6 row');
  assert.equal((await put(v2,pack,bootWrite.data.checkpoint,existingPack)).code,428);
  assert.equal((await req(v2,'DELETE',{...pack,expectedCheckpoint:bootWrite.data.checkpoint})).code,428);
  assert.equal((await read(v3,{...rank,travelPackProtocol:undefined})).code,428,'rank support alone does not admit travel');
  assert.deepEqual(bootRead.data.envelope.state.inventory.gearItems[0].affixes,[{id:'fleet_footwear',value:9}]);
  const write=await put(v3,rank,bootWrite.data.checkpoint,expanded);assert.equal(write.code,200,JSON.stringify(write.data));
  const checkpoint=write.data.checkpoint;
  const normal=await read(v3,rank);assert.equal(normal.code,200);assert.equal(normal.data.catalogProtocol,2);
  const restored=decodeSave(JSON.stringify(normal.data.envelope)).state.characters[0];
  assert.equal(normal.data.envelope.state.characters[1].skills.professor_spirit_ward,10);
  assert.equal(restored.skills.tk_flying,9);assert.equal(restored.skills.tk_kihop,5);
  assert.equal(restored.potions+Object.values(restored.supplies).reduce((a,b)=>a+b,0),600);
  for(const [path,opts] of [['/saves/1',{}],[v2,carry],[v2,rank],[v3,carry]]){
    assert.equal((await read(path,opts)).code,428);
    assert.ok([409,428].includes((await put(path,opts,checkpoint,base)).code));
    assert.ok([409,428].includes((await req(path,'DELETE',{...opts,expectedCheckpoint:checkpoint})).code));
  }
  assert.equal((await read(v3,rank)).data.checkpoint,checkpoint);
  if(baselineOpts){
   // Prove an actual rollback to the live-format reader cannot mutate the
   // durable row. Only test fixture D1, not a live URL or account.
   await mf.setOptions(baselineOpts);
   const currentV5={cardSaveProtocol:2,travelPackProtocol:1};
   assert.equal((await read(v2,currentV5)).code,428);
   assert.equal((await put(v2,currentV5,checkpoint,base)).code,428);
   assert.equal((await req(v2,'DELETE',{...currentV5,expectedCheckpoint:checkpoint})).code,428);
   await mf.setOptions(opts);
   assert.deepEqual((await read(v3,rank)).data,normal.data);
  }
  const shrink=await put(v3,rank,checkpoint,base);
  assert.equal(shrink.code,200);
  assert.equal((await read(v2,carry)).code,428,'removing all expanded ranks and supplies does not downgrade a protected row');
  await mf.setOptions({...opts,bindings:{...opts.bindings,SOLO_MVP_CLIENT:'0',POTION_CARRY_V1:'0',SKILL_RANK_SAVE_V1:'0'}});
  const paused=(await req(profile)).data;
  assert.equal(paused.skillRankSaveProtocol,1);assert.equal(paused.potionCarryProtocol,1);
  const reopen=await read(v3,rank);assert.equal(reopen.code,200);
  assert.equal((await put(v3,rank,reopen.data.checkpoint,expanded)).code,200);
  const second=await req('/auth/register','POST',{username:'Unupgraded',password:'disposable carry fixture',email:'second@example.invalid'});
  assert.equal(second.code,201);token=second.data.token;
  assert.equal((await req(profile)).data.skillRankSaveProtocol,undefined);
  assert.equal((await put(v3,rank,null,expanded)).code,428,'no new protected row while paused');
  await mf.setOptions({...opts,bindings:{...opts.bindings,POTION_CARRY_V1:'0'}});
  const rankOnly=(await req(profile)).data;
  assert.equal(rankOnly.potionCarryProtocol,undefined);
  assert.equal(rankOnly.skillRankSaveProtocol,undefined,'fresh accounts cannot negotiate rank-only without compatible carry');
 }finally{await mf.dispose();rmSync(stage,{force:true,recursive:true});if(baselineStage)rmSync(baselineStage,{force:true,recursive:true});}
});
