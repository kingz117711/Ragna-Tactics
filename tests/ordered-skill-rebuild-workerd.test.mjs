import assert from 'node:assert/strict';
import {readFileSync,rmSync} from 'node:fs';
import test from 'node:test';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {createGame,command} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {skillPointsFor} from '../src/data.js';
import {orderedSkillRebuildStep} from '../src/earlier-job-retraining.js';

test('legacy save through isolated Worker: cancel, 120-point reset, stale write, reload, and a second reset',async()=>{
 const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE||'miniflare');
 const {stage,opts,cloud}=stageSoloWorker();
 opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',TRAVEL_PACK_V1:'1'};
 opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
 const mf=new Miniflare(opts);
 try{
  const db=await mf.getD1Database('DB');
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
  const signup=await req('/auth/register','POST',{username:'ResetCheck',password:'disposable reset fixture',email:'reset@example.invalid'});
  assert.equal(signup.code,201,JSON.stringify(signup.data));token=signup.data.token;
  const v2='/save-protocol/v2/slots/1',v3='/save-protocol/v3/slots/1';
  const old={cardSaveProtocol:2},now={...old,potionCarryProtocol:1,skillRankSaveProtocol:1,travelPackProtocol:1};
  const put=(path,protocol,expectedCheckpoint,envelope)=>req(path,'PUT',{...protocol,expectedCheckpoint,envelope});
  const read=(path,protocol)=>req(path+'?checkpoint=1&'+new URLSearchParams(protocol));
  const legacy=createGame(42),c=legacy.characters[0];
  Object.assign(c,{job:'sniper',level:90,jobLevel:20,skills:{double_strafe:4,beast_bane:3,true_sight:2},attributes:{dex:10}});
  delete c.skillPointCarry;
  const packed=JSON.parse(encodeSave(legacy));
  delete packed.state.characters[0].skillPointCarry;
  const initial=await put(v2,old,null,packed);assert.equal(initial.code,200,JSON.stringify(initial.data));
  const prior=await read(v3,now);assert.equal(prior.code,200,JSON.stringify(prior.data));
  const state=decodeSave(JSON.stringify(prior.data.envelope)).state,caster=state.characters[0];
  const archer={owls_eye:10,vultures_eye:10,double_strafe:10,arrow_shower:10,improve_concentration:10};
  const hunter={beast_bane:10,falconry_mastery:1,blitz_beat:10,steel_crow:10,ankle_snare:5,skid_trap:5,land_mine:5,claymore_trap:4};
  const issue=(stages,key)=>command(state,{type:'ordered-skill-rebuild',ids:[caster.id],stages,expected:key});
  const preview=orderedSkillRebuildStep(caster,[]);
  assert.equal(preview.remaining,120);
  const before=structuredClone(state);
  assert.equal(orderedSkillRebuildStep(caster,[archer]).remaining,70);
  assert.match(issue([archer],preview.key),/review/i);
  assert.deepEqual(state,before);
  const cancelled=await read(v3,now);assert.equal(cancelled.data.checkpoint,prior.data.checkpoint);
  assert.deepEqual(cancelled.data.envelope,prior.data.envelope);
  const complete=orderedSkillRebuildStep(caster,[archer,hunter]);assert.equal(complete.remaining,20);
  assert.equal(issue([archer,hunter],complete.key),null);
  const applied=await put(v3,now,prior.data.checkpoint,JSON.parse(encodeSave(state)));
  assert.equal(applied.code,200,JSON.stringify(applied.data));
  const stale=await put(v3,now,prior.data.checkpoint,prior.data.envelope);
  assert.equal(stale.code,409,JSON.stringify(stale.data));
  const reopened=await read(v3,now);assert.equal(reopened.code,200);
  const next=decodeSave(JSON.stringify(reopened.data.envelope)).state;
  assert.deepEqual(next.characters[0].skills,{...archer,...hunter});
  assert.equal(next.characters[0].skillPointCarry,100);
  assert.equal(skillPointsFor(next.characters[0]),20);
  assert.match(command(next,{type:'skill-learn',ids:[caster.id],skillId:'ac_owl'}),/earlier job is fully assigned/i);
  const repeat=orderedSkillRebuildStep(next.characters[0],[archer,hunter]);
  assert.equal(command(next,{type:'ordered-skill-rebuild',ids:[caster.id],stages:[archer,hunter],expected:repeat.key}),null);
  const savedAgain=await put(v3,now,reopened.data.checkpoint,JSON.parse(encodeSave(next)));
  assert.equal(savedAgain.code,200,JSON.stringify(savedAgain.data));
  const final=await read(v3,now);assert.equal(final.code,200);
  const end=decodeSave(JSON.stringify(final.data.envelope)).state.characters[0];
  assert.equal(skillPointsFor(end),20);
  assert.equal(end.skillPointCarry,100);
  assert.equal(end.skillResetJob,'sniper');
  assert.deepEqual(end.attributes,{dex:10});
 }finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
