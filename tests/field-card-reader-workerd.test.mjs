import {cloudGetSave,cloudPutSave,cloudMe,cloudGearEnchant} from '../src/auth.js';
import { gzipSync } from 'node:zlib';
const {Miniflare}=await import(process.env.RT_CARRY_MINIFLARE || 'miniflare');
import {readFileSync,rmSync} from 'node:fs';
import {strict as a} from 'node:assert';
import {stageSoloWorker} from './fixtures/mvp-workerd-stage.mjs';
import {command,createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
const {stage,opts,cloud}=stageSoloWorker(new URL('../',import.meta.url));
opts.bindings={MVP_CARD_CATALOG_V2:'1',SOLO_MVP_CLIENT:'1',POTION_CARRY_V1:'1',SKILL_RANK_SAVE_V1:'1',FIELD_CARD_READER_V1:'1',GM_OWNER_MONITOR_ENABLED:'1',GM_OWNER_MONITOR_ID:'1',GM_OWNER_DETAIL_ENABLED:'1',GEAR_ENCHANT_PILOT:'1',GEAR_ENCHANT_DUST_COST:'3',GEAR_ENCHANT_PILOT_USER_ID:'1'};
opts.durableObjects={SOLO_MVP:'SoloStartEnd'};
let mf=new Miniflare(opts),origin='https://field-reader.test';
const req=(p,options={})=>mf.dispatchFetch(origin+p,options);
try{
 const db=await mf.getD1Database('DB');
 for(const name of ['schema.sql','registration.sql','solo-mvp/schema.sql']){
  const sql=readFileSync(new URL(name,cloud),'utf8').replace(/^--[^\n]*$/gm,'');
  await db.batch(sql.split(/;\s*(?:\n|$)/).map(v=>v.trim()).filter(Boolean).map(v=>db.prepare(v)));
 }
 const reg=await req('/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'OldReaderProof',email:'oldreader@example.invalid',password:'temporary isolated seed'})});
 a.equal(reg.status,201,await reg.clone().text());
 const {token}=await reg.json(),headers={Authorization:'Bearer '+token,'content-type':'application/json'};
 const envelope=JSON.parse(encodeSave(createGame(11))),settings={cardSaveProtocol:2,potionCarryProtocol:1,travelPackProtocol:1,skillRankSaveProtocol:1,gearEnchantProtocol:1};
 const path='/save-protocol/v4/slots/1';
 const post=(p,body)=>req(p,{headers,method:'PUT',body:JSON.stringify(body)});
 const plain=await post(path,{...settings,envelope,expectedCheckpoint:null});
 a.equal(plain.status,200,await plain.clone().text());
 const {checkpoint}=await plain.json();
 const protectedEnvelope=structuredClone(envelope);
 protectedEnvelope.state.inventory.cards.ferus=1;
 protectedEnvelope.state.inventory.cards.uzhas=1;
 protectedEnvelope.state.inventory.materials['Enchanting Dust']=10;
 const asCompressed=process.env.RT_TEST_COMPRESSED==='1';
 const row='rt-card-v8:'+(asCompressed?'rt-gzip-v1:'+gzipSync(JSON.stringify(protectedEnvelope)).toString('base64'):JSON.stringify(protectedEnvelope));
 await db.prepare('UPDATE saves SET envelope=? WHERE slot=1').bind(row).run();
 const query=new URLSearchParams({...settings,checkpoint:1});
 for(const [p,s] of [[path+'?'+query,428],['/save-protocol/v5/slots/1?'+query,428],['/saves/1',428]]){
  const r=await req(p,{headers});a.equal(r.status,s,await r.clone().text());console.log('GET',p.split('?')[0],r.status);
 }
 const stale=await post(path,{...settings,envelope,expectedCheckpoint:checkpoint});
 a.ok([409,428].includes(stale.status),await stale.clone().text());console.log('Old writer cannot replace marked row:',stale.status);
 for(const [name,payload] of [[path,{...settings,expectedCheckpoint:checkpoint}],['/saves/1',{}]]){
  const res=await req(name,{headers,method:'DELETE',body:JSON.stringify(payload)});
  a.equal(res.status,428,await res.clone().text());
  console.log('Old reader cannot remove marked row:',name,res.status);
 }
 const loginBody={username:'OldReaderProof',password:'temporary isolated seed'};
 const v5='/save-protocol/v5/slots/1?'+new URLSearchParams({...settings,fieldCardSaveProtocol:1,checkpoint:1});
 const loggedOut=await req('/auth/logout',{method:'POST',headers});
 a.equal(loggedOut.status,200,await loggedOut.clone().text());
 a.equal((await req(v5,{headers})).status,401);
 const loggedIn=await req('/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(loginBody)});
 a.equal(loggedIn.status,200,await loggedIn.clone().text());
 const renewed={...headers,Authorization:'Bearer '+(await loggedIn.json()).token};
 const freshToken=renewed.Authorization.replace('Bearer ','');
 const localFetch=(url,opts)=>mf.dispatchFetch(url,opts);
 const wire={...settings,fieldCardSaveProtocol:1,checkpoint:true};
 const capabilities=await cloudMe(origin,freshToken,localFetch,{...wire,cardSaveProtocol:1});
 a.equal(capabilities.fieldCardSaveProtocol,1);
 a.equal(capabilities.cardSaveProtocol,1);
 a.equal(capabilities.soloMvpSaveProtocol,2);
 const verified=await cloudGetSave(origin,freshToken,1,localFetch,wire);

 a.deepEqual(verified.envelope.state.inventory.cards,{ferus:1,uzhas:1});
 a.equal(verified.checkpoint,checkpoint);
 console.log('Fresh authenticated token reads both protected cards and unchanged checkpoint:',asCompressed?'compressed':'plain');
 const other=await req('/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'SecondReaderProof',email:'secondreader@example.invalid',password:'temporary isolated seed'})});
 a.equal(other.status,201,await other.clone().text());
 const separate={...headers,Authorization:'Bearer '+(await other.json()).token};
 a.equal((await req(v5,{headers:separate})).status,404);
 const gmDetails='/owner-monitor/account?id=1&slot=1';
 a.equal((await req(gmDetails,{headers:separate})).status,403);
 await db.prepare('UPDATE users SET is_gm=1 WHERE id=1').run();
 const gm=await req(gmDetails,{headers:renewed});
 a.equal(gm.status,200,await gm.clone().text());
 const summary=await gm.json();
 a.equal(summary.checkpointState,'available');
 a.equal(summary.rosterSize,2);
 a.equal(summary.accountId,1);
 a.deepEqual(Object.keys(summary).sort(),['accountId','checkpointAt','checkpointState','highestBaseLevel','registeredAt','rosterSize','slot']);
 console.log('Owner monitor can summarize a v8 checkpoint without revealing inventory; non-owner gets 403.');

 console.log('A separate authenticated account sees only its own empty save slot.');
 const stored=await db.prepare('SELECT envelope,updated_at FROM saves WHERE slot=1').first();
 a.equal(stored.envelope,row);a.equal(stored.updated_at,checkpoint);
 const cardState=decodeSave(JSON.stringify(verified.envelope)).state;
 const [adv]=cardState.characters;
 const ids=[adv.id], item='knife_1201';
 cardState.inventory.zeny=100000;
 a.equal(command(cardState,{type:'gear-buy',item,id:adv.id}),null);
 a.equal(command(cardState,{type:'gear-equip',ids,slot:'weapon',item}),null);
 a.equal(command(cardState,{type:'gear-card',ids,uid:adv.gear.weapon.uid,card:'ferus'}),null);
 const write=(body,expectedCheckpoint)=>req(v5.split('?')[0],{headers:renewed,method:'PUT',body:JSON.stringify({
   ...settings,fieldCardSaveProtocol:1,expectedCheckpoint,envelope:body,
 })});
 const next=JSON.parse(encodeSave(cardState));
 const updated=await cloudPutSave(origin,freshToken,1,next,localFetch,{...wire,expectedCheckpoint:checkpoint});
 const ck2=updated.checkpoint;
 a.ok(ck2>checkpoint);
 a.equal((await write(next,checkpoint)).status,409);
 const after=await req(v5,{headers:renewed});a.equal(after.status,200,await after.clone().text());
 const confirmed=decodeSave(JSON.stringify((await after.json()).envelope)).state;
 a.deepEqual(confirmed.characters[0].gear.weapon.cards,['ferus']);
 a.equal(confirmed.inventory.cards.uzhas,1);
 a.equal(confirmed.inventory.cards.ferus??0,0);
 const row2=await db.prepare('SELECT envelope,updated_at FROM saves WHERE slot=1 AND user_id=1').first();
 a.match(row2.envelope,/^rt-card-v8:/);
 a.equal(row2.updated_at,ck2);
 const excess=structuredClone(next);
 excess.state.inventory.cards.uzhas=2;
 const denied=await write(excess,ck2);a.equal(denied.status,422,await denied.clone().text());
 const afterDenied=await db.prepare('SELECT envelope,updated_at FROM saves WHERE slot=1 AND user_id=1').first();
 a.deepEqual(afterDenied,row2);
 const uid=confirmed.characters[0].gear.weapon.uid;
 const roll=await cloudGearEnchant(origin,freshToken,1,{action:'roll',uid,itemId:item,expectedSequence:0,expectedCheckpoint:ck2,fieldCardSaveProtocol:1},localFetch);
 a.equal(roll.envelope.state.inventory.materials['Enchanting Dust'],7);
 const finish=await cloudGearEnchant(origin,freshToken,1,{action:'settle',uid,itemId:item,expectedSequence:1,expectedCheckpoint:roll.checkpoint,accept:true,fieldCardSaveProtocol:1},localFetch);
 a.equal(finish.envelope.state.inventory.materials['Enchanting Dust'],7);
 const fresh=await req('/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(loginBody)});
 a.equal(fresh.status,200,await fresh.clone().text());
 const final=await cloudGetSave(origin,(await fresh.json()).token,1,localFetch,wire);
 a.equal(final.checkpoint,finish.checkpoint);
 a.equal(final.envelope.state.inventory.cards.uzhas,1);
 a.deepEqual(final.envelope.state.characters[0].gear.weapon.cards,['ferus']);
 a.ok(final.envelope.state.characters[0].gear.weapon.enchant.applied);
 console.log('Authenticated Forge roll and accept preserve both holdings; fresh login retained enchanted socket and charged Dust once.');


 console.log('Existing v8 row accepts a real socket transfer and rejects a stale reload; both holdings are preserved.');
 await mf.dispose();
 delete opts.bindings.FIELD_CARD_READER_V1;
 delete opts.bindings.MVP_CARD_CATALOG_V2;
 mf=new Miniflare(opts);
 const paused=await cloudMe(origin,freshToken,localFetch,{...wire,cardSaveProtocol:1});
 a.equal(paused.fieldCardSaveProtocol,1);
 const afterPause=await cloudGetSave(origin,freshToken,1,localFetch,wire);
 a.equal(afterPause.envelope.state.inventory.cards.uzhas,1);
 a.deepEqual(afterPause.envelope.state.characters[0].gear.weapon.cards,['ferus']);
 console.log('Pausing reader trials leaves compatible access to an already-marked save.');


}finally{await mf.dispose();rmSync(stage,{recursive:true,force:true});}
