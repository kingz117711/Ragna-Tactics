import {test} from 'node:test';
import assert from 'node:assert/strict';
import {towerPilotRpc} from '../cloudflare/tower/pilot-rpc.js';
const wrap=(path,data)=>new Request('https://fixture.invalid/tower-pilot/v1/'+path,
  {method:'POST',body:JSON.stringify(data)});
test('Tower RPC is disabled by default, only admits the authenticated owner, and rejects client-authored proof',async()=>{
  let hits=0,seen;
  const env={TOWER_OWNER_LIVE_TEST:'1',TOWER_PILOT_OWNER_ID:'5',TOWER_OWNER:{
    idFromName:x=>x,get:id=>({async fetch(url,q){hits++;seen={id,url,...JSON.parse(q.body)};return Response.json({ok:true});}})
  }};
  const request=()=>wrap('progress',{});
  const both=async (env,auth,q=request())=>towerPilotRpc(q,env,async()=>auth);
  assert.equal((await both({...env,TOWER_OWNER_LIVE_TEST:'0'},{id:5})).status,404);
  assert.equal((await both(env,null)).status,404);
  assert.equal((await both(env,{id:6})).status,404);
  assert.equal((await both(env,{id:5},wrap('settle',{attemptId:'fake',floor:5,expectedCheckpoint:2,cleared:true}))).status,400);
  assert.equal((await both(env,{id:5},wrap('start',{owner:5,mode:'regular',party:['c1'],expectedCheckpoint:1}))).status,400);
  assert.equal((await both(env,{id:5},wrap('frame',{attemptId:'a',orders:[{seq:1,type:'focus',ids:['c1'],elapsed:60}]}))).status,400);
  assert.equal((await both(env,{id:5},wrap('progress',{a:'x'.repeat(9000)}))).status,413);assert.equal(hits,0);
  assert.equal((await both(env,{id:5},wrap('progress?checkpoint=1&cardSaveProtocol=2&gearEnchantProtocol=1&armoryReader=1',{}))).status,200);
  assert.equal(seen.id,'tower-v1-owner:5');assert.equal(seen.owner,5);
  assert.deepEqual(seen.readers,{gearEnchant:true,card:true,checkpoint:true,tavern:false,armory:true,mixedEnchant:false,fieldCard:false,catchUp:false});
});

test('Tower RPC only forwards the two explicit clock modes',async()=>{
  const forwarded=[];
  const env={TOWER_OWNER_LIVE_TEST:'1',TOWER_PILOT_OWNER_ID:'5',TOWER_OWNER:{
    idFromName:x=>x,get:()=>({async fetch(_url,q){forwarded.push(JSON.parse(q.body).payload);return Response.json({ok:true});}})
  }};
  const run=q=>towerPilotRpc(wrap('frame',q),env,async()=>({id:5}));
  for(const clockMode of [0,null,false,{},'hidden','x'.repeat(120)])
    assert.equal((await run({clockMode})).status,400);
  assert.equal(forwarded.length,0);
  for(const clockMode of ['visible','resume']){
    assert.equal((await run({clockMode})).status,200);
    assert.equal(forwarded.at(-1).clockMode,clockMode);
  }
  assert.equal((await run({})).status,200);
  assert.equal(forwarded.at(-1).clockMode,undefined);
});
