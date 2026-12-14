import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {Miniflare} from 'miniflare';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {createGame} from '../src/sim.js';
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
