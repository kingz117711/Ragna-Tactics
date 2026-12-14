import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Miniflare} from 'miniflare';
import {createGame,stats,autoAllocationPlan} from '../src/sim.js';
import {defaultSkills} from '../src/data.js';
import {encodeSave} from '../src/persistence.js';
import {readStoredEnvelope} from '../cloudflare/worker.js';
import {towerCloudSaveAdapter} from '../cloudflare/tower/save-adapter.js';
import {createOwnerTowerRuntime} from '../cloudflare/tower/owner-runtime.js';
import {ENCHANT_MATERIAL} from '../src/gear-enchant-rules.js';

test('owner runtime starts from saved crew, hands off one clear, and saves interrupted combat before unlock',async()=>{
  const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("test")}}',d1Databases:{DB:'tower-runtime'}});
  try{
    const db=await mf.getD1Database('DB'),owner=5;
    const sql=['../cloudflare/schema.sql','../cloudflare/tower/schema.sql','../cloudflare/tower/exit.sql'];
    await db.batch(sql.flatMap(f=>readFileSync(new URL(f,import.meta.url),'utf8').replace(/^--[^\n]*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean)).map(q=>db.prepare(q)));
    const game=createGame(27),c=game.characters[0];
    c.job='runeKnight';c.level=150;c.jobLevel=50;
    Object.assign(c,defaultSkills(c.job));c.attributes=autoAllocationPlan(c);c.hp=stats(c).hp;c.sp=stats(c).sp;
    const save=encodeSave(game,1000);
    await db.batch([
      db.prepare('INSERT INTO users(id,username,password_hash,salt,created_at) VALUES(5,?,?,?,1)').bind('fixture','fake','fake'),
      db.prepare('INSERT INTO saves(user_id,slot,envelope,saved_at,updated_at) VALUES(5,1,?,?,1)').bind(save,1000)
    ]);
    const adapter=towerCloudSaveAdapter({readEnvelope:readStoredEnvelope,capabilities:{
      gearEnchant:true,card:true,checkpoint:true,tavern:true,armory:true,mixedEnchant:true,fieldCard:true,catchUp:true
    }});
    let now=Date.parse('2026-12-14T01:00:00Z');
    const rt=createOwnerTowerRuntime({db,owner,saveAdapter:adapter,rewardSecret:'synthetic',clock:()=>now});
    const info={mode:'endless',floor:1,party:[c.id]};
    assert.equal((await rt.call('start',{...info,expectedCheckpoint:2})).reason,'save-changed');
    assert.equal((await rt.call('start',{...info,party:['none'],expectedCheckpoint:1})).reason,'crew-unavailable-or-checkpoint-locked');
    const begun=await rt.call('start',{...info,expectedCheckpoint:1});
    assert.equal(begun.ok,true);
    assert.equal(begun.clockProtocol,1);
    assert.equal((await rt.call('progress')).clockProtocol,1);
    const attemptId=begun.frame.attemptId;
    assert.equal((await rt.call('ready',{attemptId:'foreign'})).reason,'no-active-tower');
    assert.equal((await rt.call('settle',{attemptId,floor:1,expectedCheckpoint:1})).reason,'no-owned-server-clear');
    let {frame}=await rt.call('ready',{attemptId});
    const recoveredReady=await rt.call('ready',{attemptId});
    assert.equal(recoveredReady.ok,true);
    assert.equal(recoveredReady.replayed,true);
    assert.deepEqual(recoveredReady.frame,frame);
    for(let i=0;i<160&&!['wipe','cleared'].includes(frame.phase);i++){
      now+=500;
      ({frame}=await rt.call('frame',{attemptId,previousRev:frame.revision}));
    }
    assert.equal(frame.phase,'cleared');
    assert.equal((await rt.call('leave',{attemptId,expectedCheckpoint:1})).reason,'settle-clear-before-leaving');
    assert.equal((await rt.call('next',{attemptId,settledCheckpoint:2})).reason,'floor-not-settled');
    const paid=await rt.call('settle',{attemptId,floor:1,expectedCheckpoint:1});
    assert.equal(paid.ok,true);
    assert.equal(paid.receipt.delivered[0].id,ENCHANT_MATERIAL);
    assert.equal((await rt.call('settle',{attemptId,floor:1,expectedCheckpoint:1})).replayed,true);
    assert.equal((await rt.call('next',{attemptId,settledCheckpoint:2})).frame.floor,2);
    assert.equal((await rt.call('ready',{attemptId})).ok,true);
    assert.equal((await rt.call('leave',{attemptId,expectedCheckpoint:1})).reason,'save-changed');
    assert.ok((await rt.call('progress')).frame);
    const exit=await rt.call('leave',{attemptId,expectedCheckpoint:2});
    assert.equal(exit.ok,true);
    assert.equal(exit.receipt.floor,2);
    assert.equal((await rt.call('progress')).frame,null);
    const row=await db.prepare('SELECT envelope,updated_at FROM saves WHERE user_id=5 AND slot=1').first();
    assert.equal(row.updated_at,3);
    assert.equal((await readStoredEnvelope(row.envelope)).state.inventory.materials[ENCHANT_MATERIAL],1);
  }finally{await mf.dispose();}
});
