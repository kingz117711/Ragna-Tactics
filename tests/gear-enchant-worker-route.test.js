import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker,{readStoredEnvelope} from '../cloudflare/worker.js';
import {cloudGearEnchant,cloudGetSave,cloudMe,cloudPutSave} from '../src/auth.js';
import {createGame} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {ENCHANT_MATERIAL as DUST} from '../src/gear-enchant-rules.js';

const protocol={cardSaveProtocol:2,potionCarryProtocol:1,travelPackProtocol:1,skillRankSaveProtocol:1,gearEnchantProtocol:1};
const query=new URLSearchParams({...protocol,checkpoint:1});
const path='/save-protocol/v4/slots/1';
const uid='gear1',itemId='jormungand_2020';

function harness(t,{dust=9}={}){
  const sql=new DatabaseSync(':memory:');
  t.after(()=>sql.close());
  sql.exec(readFileSync(new URL('../cloudflare/schema.sql',import.meta.url),'utf8'));
  sql.exec(readFileSync(new URL('../cloudflare/registration.sql',import.meta.url),'utf8'));
  const insert=sql.prepare("INSERT INTO users(id,username,password_hash,salt,created_at) VALUES (?,?,'x','x',1)");
  insert.run(1,'fixture');insert.run(2,'otheruser');
  const session=sql.prepare('INSERT INTO sessions VALUES(?,?,1,?)');
  session.run('session-1',1,Date.now()+1e6);session.run('session-2',2,Date.now()+1e6);
  const s=createGame(7);
  s.inventory.gearItems.push({uid,itemId,affixes:[],refine:0});
  s.inventory.gear[itemId]=1;
  if(dust)s.inventory.materials[DUST]=dust;
  const initial=JSON.parse(encodeSave(s,1));
  sql.prepare('INSERT INTO saves VALUES(1,1,?,1,10)').run('rt-card-v6:'+JSON.stringify(initial));
  const DB={prepare:query=>({bind:(...args)=>({first:async()=>sql.prepare(query).get(...args)})})};
  const env={DB,MVP_CARD_CATALOG_V2:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',GEAR_ENCHANT_PILOT:'1',GEAR_ENCHANT_PILOT_USER_ID:'1',GEAR_ENCHANT_DUST_COST:'3'};
  const req=(method,url,body,overrides={},token='session-1',armoryReader=true)=>worker.fetch(new Request('https://example.test'+url+(armoryReader?(url.includes('?')?'&':'?')+'armoryReader=1':''),{
    method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),
  }),{...env,...overrides});
  const get=(overrides)=>req('GET',path+'?'+query,undefined,overrides);
  const command={...protocol,uid,itemId,action:'roll',expectedSequence:0,expectedCheckpoint:10};
  const fetch=(url,opts)=>worker.fetch(new Request(url,opts),env);
  return {req,get,command,initial,fetch,raw:()=>sql.prepare('SELECT envelope FROM saves WHERE user_id=1').get().envelope};
}

test('authenticated active pilot pays once; stale requests cannot replace the saved roll',async t=>{
  const {req,get,command,raw}=harness(t);
  assert.equal((await req('POST',path,command,{},'session-2')).status,404);
  assert.equal((await req('POST',path,{...command,cost:0})).status,400);
  assert.equal((await req('POST',path,command,{GEAR_ENCHANT_PILOT:'0'})).status,404);
  const both=await Promise.all([req('POST',path,command),req('POST',path,command)]);
  assert.deepEqual(both.map(r=>r.status).sort(),[200,409]);
  const first=await both.find(r=>r.ok).json();
  assert.equal(first.envelope.state.inventory.materials[DUST],6);
  assert.equal(first.envelope.state.inventory.gearItems.find(g=>g.uid===uid).enchant.pending.sequence,1);
  assert.match(raw(),/^rt-card-v7:/);
  const read=await get({GEAR_ENCHANT_PILOT:'0'});
  assert.equal(read.status,200);
  const loaded=await read.json();
  assert.deepEqual(loaded.envelope,first.envelope);
  assert.equal(decodeSave(JSON.stringify(loaded.envelope)).state.inventory.materials[DUST],6);
  const settle=await req('POST',path,{...command,action:'settle',expectedSequence:1,expectedCheckpoint:first.checkpoint,accept:true});
  assert.equal(settle.status,200);
  const settled=await settle.json();
  assert.equal(settled.envelope.state.inventory.materials[DUST],6);
  assert.equal(settled.envelope.state.inventory.gearItems.find(g=>g.uid===uid).enchant.pending,null);
  assert.deepEqual(await readStoredEnvelope(raw()),settled.envelope);
});

test('legacy sync cannot read or overwrite the paid roll; current sync preserves it',async t=>{
  const {req,get,command,raw,initial}=harness(t);
  assert.equal((await req('PUT','/save-protocol/v3/slots/1',{...protocol,envelope:initial,expectedCheckpoint:10})).status,428);
  const result=await (await req('POST',path,command)).json();
  const stored=raw();
  const legacy='/save-protocol/v3/slots/1';
  assert.equal((await req('GET',legacy+'?'+query)).status,428);
  const envelope=structuredClone(result.envelope);
  envelope.state.inventory.materials[DUST]=0;
  assert.equal((await req('PUT',path,{...protocol,envelope,expectedCheckpoint:result.checkpoint})).status,422);
  envelope.state.inventory.materials[DUST]=6;
  const {gearItems}=envelope.state.inventory;
  delete gearItems.find(g=>g.uid===uid).enchant;
  assert.equal((await req('PUT',path,{...protocol,envelope,expectedCheckpoint:result.checkpoint})).status,422);
  assert.equal(raw(),stored);
  const fresh=structuredClone(result.envelope);
  fresh.state.inventory.zeny+=5;
  assert.equal((await req('PUT',path,{...protocol,envelope:fresh,expectedCheckpoint:result.checkpoint})).status,200);
  assert.match(raw(),/^rt-card-v7:/);
  assert.deepEqual((await (await get()).json()).envelope,fresh);
});

test('browser transport negotiates the cumulative reader and uses paid action/readback',async t=>{
  const {fetch,command}=harness(t),api='https://example.test',token='session-1';
  const player=await cloudMe(api,token,fetch,protocol);
  assert.equal(player.gearEnchantProtocol,1);
  assert.equal(player.gearEnchantCost,3);
  const ack=await cloudGearEnchant(api,token,1,{...command,cost:0},fetch);
  const read=await cloudGetSave(api,token,1,fetch,{...protocol,checkpoint:true});
  assert.equal(read.checkpoint,ack.checkpoint);
  assert.deepEqual(ack.envelope,read.envelope);
  const data=structuredClone(read.envelope);
  data.state.inventory.zeny+=1;
  const saved=await cloudPutSave(api,token,1,data,fetch,{...protocol,expectedCheckpoint:read.checkpoint});
  assert.ok(saved.checkpoint>read.checkpoint);
});

test('new gear requires an opted-in v7 checkpoint and survives pause without an old-tab rewrite',async t=>{
  const {req,get,initial,raw}=harness(t,{dust:0});
  const legacy='/save-protocol/v3/slots/1', prior=raw();
  const envelope=structuredClone(initial);
  const bag=envelope.state.inventory;
  bag.gearItems[0].cards=['drops'];
  // A Forge trinket is the protected piece: it needs the cumulative v7 reader.
  bag.gearItems.push({uid:'ring1',itemId:'armory_trinket_100_forge1',affixes:[],refine:0,cards:[]});
  bag.gear.armory_trinket_100_forge1=1;
  envelope.state.collection.items.armory_trinket_100_forge2=true;
  const input={...protocol,envelope,expectedCheckpoint:10};
  assert.equal((await req('PUT',legacy,input,{GEAR_CATALOG_V7:'1'})).status,428);
  assert.equal((await req('PUT',path,input)).status,428);
  assert.equal(raw(),prior);
  const written=await req('PUT',path,input,{GEAR_CATALOG_V7:'1',ARMORY_ACQUISITION_V1:'1'});
  assert.equal(written.status,200,await written.clone().text());
  const {checkpoint}=await written.json(), upgraded=raw();
  assert.match(upgraded,/^rt-card-v7:/);
  assert.equal((await req('GET',legacy+'?'+query)).status,428);
  assert.equal((await req('PUT',legacy,{...input,envelope:initial,expectedCheckpoint:checkpoint})).status,428);
  assert.equal(raw(),upgraded);
  const loaded=await (await get({GEAR_CATALOG_V7:'0',GEAR_ENCHANT_PILOT:'0'})).json();
  const state=decodeSave(JSON.stringify(loaded.envelope)).state;
  assert.deepEqual(state.inventory.gearItems[0].cards,['drops']);
  assert.equal(state.inventory.gearItems.find(g=>g.uid==='ring1').itemId,'armory_trinket_100_forge1');
  assert.equal(state.collection.items.armory_trinket_100_forge2,true);

  const stale=structuredClone(loaded.envelope);
  stale.state.inventory.gearItems.push({uid:'ring2',itemId:'armory_trinket_100_forge1',affixes:[],refine:0,cards:[]});
  stale.state.inventory.gear.armory_trinket_100_forge1++;
  assert.equal((await req('PUT',path,{...protocol,envelope:stale,expectedCheckpoint:checkpoint})).status,428);
  assert.equal(raw(),upgraded);

  const compatible=structuredClone(loaded.envelope);
  const ring=compatible.state.inventory.gearItems.splice(compatible.state.inventory.gearItems.findIndex(x=>x.uid==='ring1'),1)[0];
  delete compatible.state.inventory.gear.armory_trinket_100_forge1;
  compatible.state.characters[0].gear.accessory1=ring;
  compatible.state.inventory.gearItems.find(g=>g.uid===uid).cards=[];
  const pausedWrite=await req('PUT',path,{...protocol,envelope:compatible,expectedCheckpoint:checkpoint});
  assert.equal(pausedWrite.status,200,await pausedWrite.clone().text());
  const pausedCheckpoint=(await pausedWrite.json()).checkpoint;
  compatible.state.inventory.gearItems.find(g=>g.uid===uid).cards=['drops'];
  assert.equal((await req('PUT',path,{...protocol,envelope:compatible,expectedCheckpoint:pausedCheckpoint})).status,428);
});

test('named pilot checks the authenticated name and existing owner pin together', async t=>{
  const {req,command}=harness(t);
  const named={GEAR_ENCHANT_PILOT_USER_ID:'',GEAR_ENCHANT_PILOT_OWNER_USERNAME:'FIXTURE',GM_OWNER_MONITOR_ID:'1'};
  assert.equal((await req('POST',path,command,{...named,GM_OWNER_MONITOR_ID:'2'})).status,404);
  assert.equal((await req('POST',path,command,{...named,GEAR_ENCHANT_PILOT_OWNER_USERNAME:'otheruser'})).status,404);
  assert.equal((await req('POST',path,command,{...named,GEAR_ENCHANT_PILOT_USER_ID:'2'})).status,404);
  assert.equal((await req('POST',path,command,named, 'session-2')).status,404);
  assert.equal((await req('POST',path,command,named)).status,200);
});

test('ordinary Armory drops use a reader-first fence, including paused and stale-tab saves',async t=>{
  const {req,initial,raw}=harness(t,{dust:0});
  const id='armory_weapon_sword_30';
  const evolved=structuredClone(initial),on={ARMORY_ACQUISITION_V1:'1'};
  const bag=evolved.state.inventory;
  const gear={uid:'armory1',itemId:id,affixes:[],refine:0,cards:[]};
  bag.gearItems.push(gear);bag.gear[id]=1;
  const before=raw();
  const put=(envelope,expectedCheckpoint,flags={},reader=true)=>
    req('PUT',path,{...protocol,envelope,expectedCheckpoint},flags,'session-1',reader);
  assert.equal((await put(evolved,10,on,false)).status,428);
  assert.equal((await put(evolved,10)).status,428);
  assert.equal(raw(),before);
  const write=await put(evolved,10,on);
  assert.equal(write.status,200,await write.clone().text());
  const first=await write.json(), marked=raw();
  assert.match(marked,/^rt-card-v7:/);
  assert.equal((await req('GET',path+'?'+query,undefined,{},'session-1',false)).status,428);
  assert.equal((await put(initial,first.checkpoint,on,false)).status,428);
  assert.equal(raw(),marked);
  const loaded=await (await req('GET',path+'?'+query)).json();
  assert.deepEqual(loaded.envelope.state.inventory.gearItems.find(x=>x.uid===gear.uid),gear);
  const duplicate=structuredClone(evolved);
  duplicate.state.inventory.gearItems.push({...gear,uid:'armory2'});
  duplicate.state.inventory.gear[id]++;
  assert.equal((await put(duplicate,first.checkpoint)).status,428);
  assert.equal(raw(),marked);
  const carry=structuredClone(loaded.envelope);
  const mover=carry.state.inventory.gearItems.pop();
  delete carry.state.inventory.gear[id];
  carry.state.characters[0].gear.weapon=mover;
  const moved=await put(carry,first.checkpoint);
  assert.equal(moved.status,200,await moved.clone().text());
  assert.equal((await readStoredEnvelope(raw())).state.characters[0].gear.weapon.uid,gear.uid);
});
