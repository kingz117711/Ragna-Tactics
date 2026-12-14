import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {readFileSync} from 'node:fs';
import {Miniflare} from 'miniflare';
import {towerWeek} from '../src/challenger-tower/plan.js';
import {admitTowerReceiptAttempt,closeTowerReceiptAttempt,getTowerReceiptProgress,readTowerAdmissionSnapshot,settleTowerClear} from '../cloudflare/tower/receipt.js';

let mf,db;
before(async()=>{
  mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("test only")}}',
    d1Databases:{DB:'tower-test'}});
  db=await mf.getD1Database('DB');
  const files=['../cloudflare/schema.sql','../cloudflare/tower/schema.sql'];
  const statements=files.flatMap(f=>readFileSync(new URL(f,import.meta.url),'utf8')
    .replace(/^--[^\n]*$/gm,'').split(';').map(x=>x.trim()).filter(Boolean));
  // Validate migration and repeat application against actual D1 (workerd).
  for(let i=0;i<2;i++)await db.batch(statements.map(sql=>db.prepare(sql)));
});
after(async()=>{await mf?.dispose();});
const sunday=Date.parse('2026-12-13T15:59:59.000Z'); // One second before Monday in Malaysia.
const monday=sunday+1000;
const runWeek=towerWeek(sunday);
const checkpoint=201;
const saveRow=owner=>db.prepare('SELECT envelope, saved_at, updated_at FROM saves WHERE user_id=? AND slot=1').bind(owner).first();
async function ownerSave(owner,value={}){
  await db.batch([
    db.prepare('INSERT INTO users(id,username,password_hash,salt,created_at) VALUES(?,?,?,?,?)')
      .bind(owner,'user'+owner,'fake','fake',1),
    db.prepare('INSERT INTO saves(user_id,slot,envelope,saved_at,updated_at) VALUES(?,1,?,?,?)')
      .bind(owner,JSON.stringify(value),100,checkpoint)
  ]);
}
const open=async(owner,attemptId,{mode='regular',startFloor=1,expectedCheckpoint,week=runWeek}={})=>
  admitTowerReceiptAttempt(db,{owner,attemptId,mode,runWeek:week,startFloor,expectedCheckpoint:expectedCheckpoint??(await saveRow(owner)).updated_at});
const defaultBuild=({envelope,savedAt})=>({envelope,savedAt:savedAt+1});
const clear=async(owner,attemptId,floor,{at=sunday,clearId=attemptId+'-'+floor,expectedCheckpoint,buildSave=defaultBuild}={})=>
  settleTowerClear(db,{owner,attemptId,floor,clearId,clearTimeMs:at,expectedCheckpoint:expectedCheckpoint??(await saveRow(owner)).updated_at,buildSave});
const close=(owner,attemptId)=>closeTowerReceiptAttempt(db,{owner,attemptId});
const update=async(owner,rev,envelope)=>db.prepare('UPDATE saves SET updated_at=?,envelope=? WHERE user_id=? AND slot=1')
  .bind(rev,envelope,owner).run();

test('admission is owner- and checkpoint-scoped and ignores preview milestones in old saves',async()=>{
  await ownerSave(1,{milestones:{towerWeekly:{week:runWeek,best:100},towerEndlessBest:239}});
  assert.deepEqual(await getTowerReceiptProgress(db,1),{regularBest:0,endlessBest:0,endlessSegmentStart:null,endlessNextPayable:null});
  assert.equal((await open(1,'not-earned',{startFloor:91})).reason,'checkpoint-locked');
  assert.equal((await open(1,'not-earned-infinite',{mode:'endless',startFloor:236})).reason,'checkpoint-locked');
  assert.equal((await open(1,'admit',{expectedCheckpoint:checkpoint-1})).reason,'save-changed');
  assert.deepEqual(await open(1,'admit'),{ok:true,replayed:false,nextFloor:1});
  assert.deepEqual(await open(1,'admit'),{ok:true,replayed:true,nextFloor:1});
  assert.equal((await open(1,'second')).reason,'attempt-active');
  assert.equal((await clear(1,'admit',2)).reason,'floor-out-of-order');
  await ownerSave(2);
  assert.equal((await clear(2,'admit',1)).reason,'attempt-not-found');
  assert.equal((await open(2,'admit')).ok,true); // Owner, not global attempt-name, is the account boundary.
  assert.equal((await clear(1,'admit',1)).receipt.progress.regularBest,1);
  assert.equal((await getTowerReceiptProgress(db,2)).regularBest,0);
  assert.equal((await close(1,'admit')).ok,true);
  assert.equal((await open(1,'admit',{expectedCheckpoint:checkpoint})).reason,'attempt-id-in-use');
  assert.equal((await clear(1,'admit',2)).reason,'attempt-closed');
});

test('weekly no-drop rolls and pending items consume one position; Monday keeps receipts idempotent',async()=>{
  await ownerSave(3,{existing:'unchanged'});
  await open(3,'weekly-a');
  const pendingItem={kind:'item',itemId:'fixture-gear',affixes:[{key:'fixture',value:7}]};
  let builds=0;
  const award=({envelope,savedAt,entitled})=>{
    builds++;
    assert.equal(entitled,true);
    return {envelope,savedAt:savedAt+1,pending:[pendingItem]};
  };
  const first=await clear(3,'weekly-a',1,{buildSave:award});
  assert.equal(first.receipt.payoutWeek,runWeek);
  assert.deepEqual(first.receipt.pending,[pendingItem]);
  assert.deepEqual(first.receipt.delivered,[]);
  assert.equal(first.receipt.checkpoint,checkpoint+1);
  assert.equal((await saveRow(3)).envelope,'{"existing":"unchanged"}');
  assert.deepEqual(await clear(3,'weekly-a',1,{expectedCheckpoint:checkpoint,buildSave:award}),
    {ok:true,replayed:true,receipt:first.receipt});
  assert.equal(builds,1);
  assert.equal((await clear(3,'weekly-a',1,{at:monday})).reason,'receipt-mismatch');
  assert.equal((await clear(3,'weekly-a',1,{clearId:'not-same-proof'})).reason,'receipt-mismatch');
  await close(3,'weekly-a');
  await open(3,'weekly-b');
  assert.equal((await clear(3,'weekly-b',1,{buildSave:({envelope,savedAt})=>({
    envelope,savedAt:savedAt+1,delivered:[{kind:'test-grant'}]})})).reason,'invalid-save-result');
  const same=await clear(3,'weekly-b',1);
  assert.equal(same.receipt.entitled,false);
  await close(3,'weekly-b');
  // Same floor next week pays again, even if the combat rotation is still pinned
  // to the older week. Reward week is the server's first-clear timestamp.
  await open(3,'weekly-c');
  const next=await clear(3,'weekly-c',1,{at:monday});
  assert.equal(next.receipt.payoutWeek,runWeek+1);
  assert.equal(next.receipt.entitled,true);
  assert.equal(next.receipt.runWeek,runWeek);
  const old=await clear(3,'weekly-a',1,{expectedCheckpoint:checkpoint});
  assert.equal(old.receipt.payoutWeek,runWeek);
  assert.equal(old.replayed,true);
  assert.equal((await getTowerReceiptProgress(db,3)).regularBest,1);
});

test('endless segment positions survive wipes and only reset after all ten are settled',async()=>{
  await ownerSave(4);
  await open(4,'loop-a',{mode:'endless'});
  for(let floor=1;floor<=5;floor++)
    assert.equal((await clear(4,'loop-a',floor)).receipt.entitled,true);
  await close(4,'loop-a');
  await open(4,'loop-b',{mode:'endless'});
  assert.equal((await clear(4,'loop-b',1)).receipt.entitled,false);
  await close(4,'loop-b');
  assert.equal((await open(4,'loop-c',{mode:'endless',startFloor:6})).ok,true);
  for(let floor=6;floor<=10;floor++){
    const r=await clear(4,'loop-c',floor,{at:monday});
    assert.equal(r.receipt.entitled,true);
    assert.equal(r.receipt.payoutWeek,null);
    assert.equal(r.receipt.progress.endlessNextPayable,floor===10?null:floor+1);
  }
  await close(4,'loop-c');
  await open(4,'loop-d',{mode:'endless',startFloor:6});
  assert.equal((await clear(4,'loop-d',6)).receipt.entitled,false); // Must reopen at a segment's first floor.
  await close(4,'loop-d');
  await open(4,'loop-e',{mode:'endless'});
  assert.equal((await clear(4,'loop-e',1)).receipt.entitled,true);
  await close(4,'loop-e');
  await open(4,'loop-f',{mode:'endless',startFloor:11});
  assert.equal((await clear(4,'loop-f',11)).receipt.entitled,false); // Can't switch a half-claimed segment.
  assert.deepEqual(await getTowerReceiptProgress(db,4),{regularBest:0,endlessBest:11,endlessSegmentStart:1,endlessNextPayable:2});
});

test('stale revisions and same-revision conflicting save bytes cannot write a receipt or advance the cursor',async()=>{
  await ownerSave(5,{ownedField:'old'});
  await open(5,'cas');
  const mismatch=await clear(5,'cas',1,{expectedCheckpoint:checkpoint-1,buildSave:()=>assert.fail('stale builder ran')});
  assert.equal(mismatch.reason,'save-changed');
  const changed=await clear(5,'cas',1,{buildSave:async({savedAt})=>{
    await update(5,checkpoint,'{"ownedField":"new"}');
    return {envelope:'{"ownedField":"wrong"}',savedAt:savedAt+1,delivered:[{kind:'test-grant'}]};
  }});
  assert.equal(changed.reason,'save-changed');
  assert.equal((await saveRow(5)).envelope,'{"ownedField":"new"}');
  assert.equal(await db.prepare('SELECT 1 FROM tower_payout_receipts WHERE owner=?').bind(5).first(),null);
  assert.equal((await getTowerReceiptProgress(db,5)).regularBest,0);
  const valid=await clear(5,'cas',1,{buildSave:({envelope,savedAt})=>{
    assert.equal(envelope,'{"ownedField":"new"}');
    return {envelope:'{"ownedField":"new","testRecorded":true}',savedAt:savedAt+1,delivered:[{kind:'test-grant'}]};
  }});
  assert.equal(valid.receipt.entitled,true);
  assert.equal((await saveRow(5)).updated_at,checkpoint+1);
});

test('concurrent safe builders publish one same-proof receipt and never resurrect a closed attempt',async()=>{
  await ownerSave(6,{test:0});
  await open(6,'race');
  let count=0,signal;
  const gate=new Promise(resolve=>{signal=resolve;});
  const builder=async({savedAt})=>{
    const current=++count;
    if(count===2)signal();
    await gate;
    return {envelope:JSON.stringify({test:current}),savedAt:savedAt+1};
  };
  const [a,b]=await Promise.all([clear(6,'race',1,{buildSave:builder}),clear(6,'race',1,{buildSave:builder})]);
  assert.equal(a.ok,true);
  assert.equal(b.ok,true);
  assert.equal(Number(a.replayed)+Number(b.replayed),1);
  assert.deepEqual(a.receipt,b.receipt);
  assert.equal((await saveRow(6)).updated_at,checkpoint+1);
  const cancelled=await clear(6,'race',2,{buildSave:async({savedAt})=>{
    await close(6,'race');
    return {envelope:'{"shouldNeverSave":true}',savedAt:savedAt+1};
  }});
  assert.equal(cancelled.reason,'attempt-closed');
  assert.equal((await getTowerReceiptProgress(db,6)).regularBest,1);
  assert.equal((await saveRow(6)).updated_at,checkpoint+1);
});

test('last regular floor closes the attempt, preserves the unlock and still replays the same receipt',async()=>{
  await ownerSave(7);
  await db.prepare('INSERT INTO tower_payout_progress(owner,regular_best) VALUES(?,99)').bind(7).run();
  await open(7,'last',{startFloor:96});
  for(let floor=96;floor<100;floor++)assert.equal((await clear(7,'last',floor)).receipt.progress.regularBest,99);
  const terminal=await clear(7,'last',100);
  assert.equal(terminal.receipt.progress.regularBest,100);
  assert.equal((await clear(7,'last',101)).reason,'attempt-closed');
  assert.deepEqual((await clear(7,'last',100)).receipt,terminal.receipt);
  assert.equal((await open(7,'revisit',{startFloor:96})).ok,true);
});

test('an injected write failure rolls back the receipt, save, attempt and cursor as a unit',async()=>{
  await ownerSave(8,{inventory:'unchanged'});
  await open(8,'rollback');
  await db.prepare(`CREATE TRIGGER fail_tower_test_save BEFORE UPDATE ON saves WHEN OLD.user_id=8
    BEGIN SELECT RAISE(ABORT, 'fixture aborts save write'); END`).run();
  try{
    await assert.rejects(clear(8,'rollback',1),/fixture aborts save write/);
    assert.equal(await db.prepare('SELECT 1 FROM tower_payout_receipts WHERE owner=8').first(),null);
    assert.equal((await getTowerReceiptProgress(db,8)).regularBest,0);
    assert.equal((await saveRow(8)).updated_at,checkpoint);
  }finally{
    await db.prepare('DROP TRIGGER fail_tower_test_save').run();
  }
  assert.equal((await clear(8,'rollback',1)).receipt.progress.regularBest,1);
});

test('actual isolated Infinite combat clear settles one Dust grant and replays without charging again',async()=>{
  const {createTowerBattleAuthority}=await import('../cloudflare/tower/battle-authority.js');
  const {settleProvenTowerFloor}=await import('../cloudflare/tower/settle-authority.js');
  const {towerCloudSaveAdapter}=await import('../cloudflare/tower/save-adapter.js');
  const {readStoredEnvelope}=await import('../cloudflare/worker.js');
  const {encodeSave}=await import('../src/persistence.js');
  const {createGame,stats,autoAllocationPlan}=await import('../src/sim.js');
  const {defaultSkills}=await import('../src/data.js');
  const {ENCHANT_MATERIAL}=await import('../src/gear-enchant-rules.js');
  const owner=50,attemptId='authority-to-receipt',source=createGame(7),c=source.characters[0];
  c.job='runeKnight';c.level=150;c.jobLevel=50;
  Object.assign(c,defaultSkills(c.job));c.attributes=autoAllocationPlan(c);c.hp=stats(c).hp;c.sp=stats(c).sp;
  await ownerSave(owner,{});
  const oldEnvelope=encodeSave(source,101);
  await update(owner,checkpoint,oldEnvelope);
  await open(owner,attemptId,{mode:'endless'});
  const battle=createTowerBattleAuthority({ownerId:owner,attemptId,admittedRevision:checkpoint,
    source,mode:'endless',party:[c.id],floor:1,best:0,seed:9,now:sunday});
  const request={battle,authenticatedOwner:owner,expectedCheckpoint:checkpoint,
    ...towerCloudSaveAdapter({readEnvelope:readStoredEnvelope,capabilities:{
      gearEnchant:true,card:true,checkpoint:true,tavern:true,armory:true,mixedEnchant:true,fieldCard:true,catchUp:true
    }})};
  assert.equal((await settleProvenTowerFloor(db,request)).reason,'no-owned-server-clear');
  battle.ready(sunday);
  for(let elapsed=100;elapsed<60000;elapsed+=300){
    if(battle.frame({previousRev:battle.snapshot().revision},sunday+elapsed).frame.phase==='cleared')break;
  }
  assert.equal(battle.snapshot().phase,'cleared');
  assert.equal((await settleProvenTowerFloor(db,{...request,authenticatedOwner:51})).reason,'no-owned-server-clear');
  const first=await settleProvenTowerFloor(db,request);
  assert.equal(first.ok,true);
  assert.deepEqual(first.receipt.delivered,[{type:'material',id:ENCHANT_MATERIAL,count:1}]);
  const again=await settleProvenTowerFloor(db,request);
  assert.equal(again.replayed,true);
  const saved=await saveRow(owner),out=(await readStoredEnvelope(saved.envelope)).state;
  assert.equal(saved.updated_at,checkpoint+1);
  assert.equal(out.inventory.materials[ENCHANT_MATERIAL],1);
  assert.deepEqual(out.maps,(await readStoredEnvelope(oldEnvelope)).state.maps);
  assert.match(saved.envelope,/^rt-card-v7:/);
});

test('Weekly battle through floor 10 pays the native repeat MVP trophy once and no reward on ordinary floors',async()=>{
  const {createTowerBattleAuthority}=await import('../cloudflare/tower/battle-authority.js');
  const {settleProvenTowerFloor}=await import('../cloudflare/tower/settle-authority.js');
  const {towerCloudSaveAdapter}=await import('../cloudflare/tower/save-adapter.js');
  const {readStoredEnvelope}=await import('../cloudflare/worker.js');
  const {encodeSave,decodeSave}=await import('../src/persistence.js');
  const {createGame,stats,autoAllocationPlan,command,addGearToBag}=await import('../src/sim.js');
  const {defaultSkills,MONSTERS}=await import('../src/data.js');
  const owner=52,attemptId='weekly-full-clear',source=createGame(71);
  for(const c of source.characters){
    c.job='runeKnight';c.level=150;c.jobLevel=50;
    Object.assign(c,defaultSkills(c.job));c.attributes=autoAllocationPlan(c);c.hp=stats(c).hp;c.sp=stats(c).sp;
  }
  const party=source.characters.map(c=>c.id);
  assert.equal(command(source,{type:'party',ids:party}),null);
  await ownerSave(owner,{});
  const oldEnvelope=encodeSave(source,101);
  await update(owner,checkpoint,oldEnvelope);
  await db.prepare('INSERT INTO tower_payout_progress(owner,regular_best) VALUES(?,9)').bind(owner).run();
  assert.equal((await open(owner,attemptId,{startFloor:6})).ok,true);
  const battle=createTowerBattleAuthority({ownerId:owner,attemptId,admittedRevision:checkpoint,
    source:decodeSave(oldEnvelope,101).state,party,floor:6,best:9,seed:19,now:sunday});
  const adapter=towerCloudSaveAdapter({readEnvelope:readStoredEnvelope,capabilities:{
    gearEnchant:true,card:true,checkpoint:true,tavern:true,armory:true,mixedEnchant:true,fieldCard:true,catchUp:true
  }});
  let t=sunday,nextCheckpoint=checkpoint,last;
  for(let f=6;f<=10;f++){
    battle.ready(t);
    for(let pace=0;pace<220000;pace+=500){
      t+=500;
      if(['cleared','wipe'].includes(battle.frame({previousRev:battle.snapshot().revision},t).frame.phase))break;
    }
    assert.equal(battle.snapshot().phase,'cleared','floor '+f);
    const request={battle,authenticatedOwner:owner,expectedCheckpoint:nextCheckpoint,
      rewardSecret:'fixture-only tower settlement key',...adapter};
    last=await settleProvenTowerFloor(db,request);
    assert.equal(last.ok,true,JSON.stringify(last));
    assert.equal(last.receipt.floor,f);nextCheckpoint=last.receipt.checkpoint;
    if(f<10){
      assert.deepEqual(last.receipt.delivered,[]);
      battle.nextAfterSettlement({floor:f},t);
    }else{
      const trophy=MONSTERS[battle.clearProof().boss].material;
      assert.ok(last.receipt.delivered.some(x=>x.type==='material'&&x.id===trophy&&x.count===1));
      assert.equal((await settleProvenTowerFloor(db,request)).replayed,true);
      assert.equal((await readStoredEnvelope((await saveRow(owner)).envelope)).state.inventory.materials[trophy],1);
      assert.deepEqual((await readStoredEnvelope((await saveRow(owner)).envelope)).state.maps,
        (await readStoredEnvelope(oldEnvelope)).state.maps);
    }
  }
  assert.equal(last.receipt.progress.regularBest,10);
});

test('batched Tower admission reads a single snapshot but refuses stale bytes with the same checkpoint',async()=>{
  const owner=432;
  await ownerSave(owner,{label:'before'});
  const answer=await readTowerAdmissionSnapshot(db,owner);
  assert.equal(answer.save.updated_at,checkpoint);
  assert.equal(answer.progress.regularBest,0);
  await db.prepare('UPDATE saves SET envelope=? WHERE user_id=? AND slot=1').bind('{"label":"after"}',owner).run();
  const opts={owner,attemptId:'snapshot-admission',mode:'endless',runWeek,startFloor:1,expectedCheckpoint:checkpoint};
  assert.equal((await admitTowerReceiptAttempt(db,opts,answer.save)).reason,'save-changed');
  assert.equal(await db.prepare('SELECT id FROM tower_payout_attempts WHERE owner=?').bind(owner).first(),null);
  const current=await readTowerAdmissionSnapshot(db,owner);
  assert.equal((await admitTowerReceiptAttempt(db,opts,current.save)).ok,true);
  assert.equal((await saveRow(owner)).envelope,'{"label":"after"}');
});
