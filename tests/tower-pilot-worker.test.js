import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Miniflare} from 'miniflare';
import worker,{readStoredEnvelope} from '../cloudflare/worker.js';
import {createOwnerTowerRuntime} from '../cloudflare/tower/owner-runtime.js';
import {towerCloudSaveAdapter} from '../cloudflare/tower/save-adapter.js';
import {createGame,stats,autoAllocationPlan} from '../src/sim.js';
import {defaultSkills} from '../src/data.js';
import {encodeSave} from '../src/persistence.js';
import {ENCHANT_MATERIAL} from '../src/gear-enchant-rules.js';

test('signed-in pilot owner can settle an Infinite clear through the Worker and unrelated users cannot enter',async()=>{
  const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("test")}}',d1Databases:{DB:'tower-pilot-worker'}});
  try{
    const db=await mf.getD1Database('DB');
    const sql=['../cloudflare/schema.sql','../cloudflare/registration.sql','../cloudflare/tower/schema.sql','../cloudflare/tower/exit.sql'];
    await db.batch(sql.flatMap(f=>readFileSync(new URL(f,import.meta.url),'utf8').replace(/^--[^\n]*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean)).map(q=>db.prepare(q)));
    const env={DB:db},site='https://tower-game.test';
    const post=(path,body,token)=>worker.fetch(new Request(site+path,{method:'POST',headers:{
      'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})
    },body:JSON.stringify(body)}),env);
    const reg=async username=>{
      const made=await post('/auth/register',{username,email:username+'@example.invalid',password:'independent synthetic strong fixture password'});
      assert.equal(made.status,201,await made.clone().text());return (await made.json()).token;
    };
    const [pilot,other]=await Promise.all([reg('TowerPilotQA'),reg('SecondOwnerQA')]);
    const {id:owner}=await db.prepare('SELECT id FROM users WHERE username=?').bind('TowerPilotQA').first();
    const game=createGame(19),c=game.characters[0]; c.job='runeKnight';c.level=150;c.jobLevel=50;
    Object.assign(c,defaultSkills(c.job));c.attributes=autoAllocationPlan(c);c.hp=stats(c).hp;c.sp=stats(c).sp;
    await db.prepare('INSERT INTO saves(user_id,slot,envelope,saved_at,updated_at) VALUES(?,1,?,1000,1)')
      .bind(owner,encodeSave(game,1000)).run();
    let now=Date.parse('2026-12-14T03:00:00Z'),runtime;
    env.TOWER_OWNER_LIVE_TEST='1';env.TOWER_PILOT_OWNER_ID=String(owner);
    env.TOWER_OWNER={idFromName:id=>id,get:id=>({
      async fetch(_url,opts){
        assert.equal(id,'tower-v1-owner:'+owner);
        const message=JSON.parse(opts.body);assert.equal(message.owner,owner);
        runtime??=createOwnerTowerRuntime({db,owner,clock:()=>now,rewardSecret:'isolated fixture',
          saveAdapter:towerCloudSaveAdapter({readEnvelope:readStoredEnvelope,capabilities:message.readers})});
        const result=await runtime.call(message.action,message.payload);
        return Response.json(result,{status:result.status??(result.ok?200:409),'headers':{'Cache-Control':'private, no-store'}});
      }
    })};
    const query='?checkpoint=1&gearEnchantProtocol=1&cardSaveProtocol=2&tavernProtocol=1&armoryReader=1&fieldCardSaveProtocol=1&mixedEnchantReader=1&jobCatchUpReader=1';
    const rpc=(action,payload={},token=pilot)=>post('/tower-pilot/v1/'+action+query,payload,token);
    assert.equal((await rpc('progress',{},other)).status,404);
    const adm=await rpc('start',{mode:'endless',floor:1,party:[c.id],expectedCheckpoint:1});
    assert.equal(adm.status,200,await adm.clone().text());
    const attemptId=(await adm.json()).frame.attemptId;
    assert.equal((await rpc('settle',{attemptId,floor:1,expectedCheckpoint:1,proof:{clear:true}})).status,400);
    let {frame}=await (await rpc('ready',{attemptId})).json();
    for(let j=0;j<180&&!['cleared','wipe'].includes(frame.phase);j++){
      now+=350;({frame}=await (await rpc('frame',{attemptId,previousRev:frame.revision})).json());
    }
    assert.equal(frame.phase,'cleared');
    const won=await rpc('settle',{attemptId,floor:1,expectedCheckpoint:1});
    assert.equal(won.status,200,await won.clone().text());
    assert.deepEqual((await won.json()).receipt.delivered,[{type:'material',id:ENCHANT_MATERIAL,count:1}]);
    assert.equal((await (await rpc('settle',{attemptId,floor:1,expectedCheckpoint:1})).json()).replayed,true);
    const cloud=await db.prepare('SELECT envelope,updated_at FROM saves WHERE user_id=? AND slot=1').bind(owner).first();
    assert.equal(cloud.updated_at,2);
    assert.equal((await readStoredEnvelope(cloud.envelope)).state.inventory.materials[ENCHANT_MATERIAL],1);
  }finally{await mf.dispose();}
});
