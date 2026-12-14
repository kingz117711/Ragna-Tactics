import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {Miniflare} from 'miniflare';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {createGame,character,autoAllocationPlan,stats,command,addGearToBag} from '../src/sim.js';
import {defaultSkills} from '../src/data.js';
import {encodeSave} from '../src/persistence.js';
import pilot from '../cloudflare/tower/pilot-entry.js';

test('the hosted pilot entry rejects a production DB binding and works with a private test Durable Object',async()=>{
 const rejected=await pilot.fetch(new Request('https://tower.invalid/health'),{
   DB:{},TOWER_SANDBOX_DB:{},TOWER_SANDBOX_ONLY:'1'
 });
 assert.equal(rejected.status,503);
 const {opts,stage}=stageSoloWorker();
 opts.scriptPath=join(stage,'cloudflare','tower','pilot-entry.js');
 opts.d1Databases={TOWER_SANDBOX_DB:'isolated-tower-d1'};
 opts.durableObjects={TOWER_OWNER:'TowerSandboxOwner'};
 opts.bindings={TOWER_SANDBOX_ONLY:'1',TOWER_OWNER_LIVE_TEST:'1',
   TOWER_PILOT_OWNER_ID:'1',TOWER_REWARD_SECRET:'synthetic isolated pilot fixture',
   TOWER_SANDBOX_BOOTSTRAP_SECRET:'test-bootstrap',
   GEAR_CATALOG_V7:'1',GEAR_ENCHANT_PILOT_USER_ID:'1'};
 const mf=new Miniflare(opts);
 try{
  const db=await mf.getD1Database('TOWER_SANDBOX_DB');
  const sql=['schema.sql','registration.sql','tower/schema.sql','tower/pending-gear.sql','tower/exit.sql'];
  await db.batch(sql.flatMap(f=>readFileSync(new URL('../cloudflare/'+f,import.meta.url),'utf8')
    .replace(/^--[^\n]*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean)).map(q=>db.prepare(q)));
  const base='https://tower-sandbox.invalid';
  const register=await mf.dispatchFetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json','X-Tower-Sandbox-Bootstrap':'test-bootstrap'},
    body:JSON.stringify({username:'SandboxOwner',email:'sandbox-owner@example.invalid',password:'synthetic fixture only'})});
  assert.equal(register.status,201,await register.clone().text());
  const {token}=await register.json();
  await db.prepare('INSERT INTO saves(user_id,slot,envelope,saved_at,updated_at) VALUES(1,1,?,1000,1)')
    .bind(encodeSave(createGame(11),1000)).run();
  const rpc=(action,data)=>mf.dispatchFetch(base+'/tower-pilot/v1/'+action+'?checkpoint=1&gearEnchantProtocol=1&cardSaveProtocol=2&tavernProtocol=1&armoryReader=1',
    {method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data)});
  const response=await rpc('start',{mode:'endless',floor:1,party:['c1'],expectedCheckpoint:1});
  assert.equal(response.status,200,await response.clone().text());
  const {frame}=await response.json();
  assert.equal(frame.floor,1);
  assert.equal(frame.phase,'ready');
  const leave=await rpc('leave',{attemptId:frame.attemptId,expectedCheckpoint:1});
  assert.equal(leave.status,200,await leave.clone().text());
  assert.equal((await (await rpc('progress',{})).json()).frame,null);
 }finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});


test('Weekly Floor 6 survives a cold sandbox restart before collection and opens Floor 7 only once',async()=>{
 const {opts,stage}=stageSoloWorker();
 opts.scriptPath=join(stage,'cloudflare','tower','pilot-entry.js');
 opts.d1Databases={TOWER_SANDBOX_DB:'durable-tower-d1'};
 opts.durableObjects={TOWER_OWNER:'TowerSandboxOwner'};
 opts.durableObjectsPersist=join(stage,'tower-durable');
 opts.bindings={TOWER_SANDBOX_ONLY:'1',TOWER_OWNER_LIVE_TEST:'1',
   TOWER_PILOT_OWNER_ID:'1',TOWER_REWARD_SECRET:'synthetic restart fixture',
   TOWER_SANDBOX_BOOTSTRAP_SECRET:'test-bootstrap',
   GEAR_CATALOG_V7:'1',GEAR_ENCHANT_PILOT_USER_ID:'1'};
 let mf=new Miniflare(opts);
 try{
  let db=await mf.getD1Database('TOWER_SANDBOX_DB');
  const sql=['schema.sql','registration.sql','tower/schema.sql','tower/pending-gear.sql','tower/exit.sql'];
  await db.batch(sql.flatMap(f=>readFileSync(new URL('../cloudflare/'+f,import.meta.url),'utf8')
    .replace(/^--[^\n]*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean)).map(q=>db.prepare(q)));
  const base='https://local-tower.invalid';
  const register=await mf.dispatchFetch(base+'/auth/register',{method:'POST',headers:{'Content-Type':'application/json','X-Tower-Sandbox-Bootstrap':'test-bootstrap'},
    body:JSON.stringify({username:'RestartOwner',email:'test-restart@example.invalid',password:'synthetic restart fixture'})});
  assert.equal(register.status,201,await register.clone().text());
  const {token}=await register.json();
  const game=createGame(760213);
  game.milestones.legacyRosterLimit=5;game.milestones.expeditionStep=6;
  const jobs=['runeKnight','ranger','archBishop','warlock','royalGuard'];
  game.characters=jobs.map((job,i)=>{
    const c=character('c'+(i+1),'Fixture '+(i+1),'m');c.job=job;c.level=150;c.jobLevel=50;
    Object.assign(c,defaultSkills(job));c.attributes=autoAllocationPlan(c);
    c.tactics.autoSkill=true;c.hp=stats(c).hp;c.sp=stats(c).sp;
    return c;
  });
  const ids=game.characters.map(c=>c.id),bow=addGearToBag(game,'glorious_hunter_bow_1743');bow.refine=20;
  assert.equal(command(game,{type:'gear-equip',slot:'weapon',item:bow.itemId,uid:bow.uid,ids:['c2']}),null);
  assert.equal(command(game,{type:'party',ids,name:'Synthetic restart crew'}),null);
  const saveAt=Date.now();
  await db.batch([
    db.prepare('INSERT INTO saves(user_id,slot,envelope,saved_at,updated_at) VALUES(1,1,?,?,1)').bind(encodeSave(game,saveAt),saveAt),
    db.prepare('INSERT INTO tower_payout_progress(owner,regular_best) VALUES(1,5)')
  ]);
  async function rpc(action,data={}){
    const response=await mf.dispatchFetch(base+'/tower-pilot/v1/'+action+'?checkpoint=1&gearEnchantProtocol=1&cardSaveProtocol=2&tavernProtocol=1&armoryReader=1',
      {method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(data)});
    assert.equal(response.status,200,await response.clone().text());
    return response.json();
  }
  async function restart(){await mf.dispose();mf=new Miniflare(opts);db=await mf.getD1Database('TOWER_SANDBOX_DB');}
  const boot=await rpc('start',{mode:'regular',floor:6,party:ids,expectedCheckpoint:1});
  const attemptId=boot.frame.attemptId;
  let frame=(await rpc('ready',{attemptId})).frame;
  for(let i=0;i<60&&frame.phase!=='cleared';i++){
    await new Promise(r=>setTimeout(r,500));
    frame=(await rpc('frame',{attemptId,previousRev:frame.revision,clockMode:'visible'})).frame;
  }
  assert.equal(frame.phase,'cleared');
  await restart();
  assert.deepEqual((await rpc('progress')).frame,frame);
  const {receipt}=await rpc('settle',{attemptId,floor:6,expectedCheckpoint:1});
  assert.equal(receipt.checkpoint,2);
  await restart();
  assert.deepEqual((await rpc('progress')).receipt,receipt);
  assert.deepEqual((await rpc('settle',{attemptId,floor:6,expectedCheckpoint:2})).receipt,receipt);
  const next=await rpc('next',{attemptId,settledCheckpoint:2});
  assert.equal(next.frame.floor,7);
  await restart();
  assert.deepEqual((await rpc('next',{attemptId,settledCheckpoint:2})).frame,next.frame);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM tower_payout_receipts WHERE owner=1').first()).n,1);
  await rpc('leave',{attemptId,expectedCheckpoint:2});
  await restart();
  assert.equal((await rpc('progress')).frame,null);
 }finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
});
