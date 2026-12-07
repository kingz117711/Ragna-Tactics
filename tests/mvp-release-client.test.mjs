import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createSoloMvpSession} from '../src/solo-mvp-session.js';
const input={kind:'drake',leader:'c1',confirmSavedParty:async()=>7};
function fixture(){
 let owner={id:1},visible=true,revision=7,count=0,pulse=0,attempts=0,awards=0,overlap=false;
 const readSave=async()=>({checkpoint:revision,catalogProtocol:count?2:1,envelope:{
  format:'ragna-tactics',state:{inventory:{cards:{drake:count},zeny:123456}}
 }});
 const api=createSoloMvpSession({getOwner:()=>owner,isForeground:()=>visible,readSave,
  async request(_owner,kind,action,body){
   assert.equal(kind,'drake');
   if(action==='start'){assert.equal(body.saveRevision,7);return {id:'encounter',epoch:'epoch',rev:0};}
   assert.equal(body.id,'encounter');assert.equal(body.epoch,'epoch');
   if(action==='step'){
    if(pulse++===0)throw Object.assign(Error('wait'),{status:425});
    return {rev:1,done:true,result:{clear:true}};
   }
   assert.equal(action,'settle');
   if(attempts++===0){
    assert.equal(body.saveRevision,7);
    count++;revision++;awards++;
    throw Error('response lost');
   }
   if(overlap)revision++;
   return {clear:true,checkpoint:8,won:1};
  }
 });
 return {api,readSave,away:()=>visible=false,back:()=>visible=true,switch:()=>owner={id:2},overlap:()=>overlap=true,
  stats:()=>({pulse,attempts,awards})};
}
test('foreground pulses and retry preserve exactly one reward and verified cloud data',async()=>{
 const f=fixture(),{api}=f;
 await api.start(input);
 f.away();
 await assert.rejects(api.pulse(),/background/);
 f.back();
 assert.equal(await api.pulse(),null);
 assert.equal((await api.pulse()).phase,'finished');
 await assert.rejects(api.settle(),/response lost/);
 const verified=await api.settle();
 assert.equal(verified.phase,'confirmed');
 assert.equal(verified.save.envelope.state.inventory.zeny,123456);
 assert.equal(verified.save.envelope.state.inventory.cards.drake,1);
 assert.deepEqual(f.stats(),{pulse:2,attempts:2,awards:1});
});
test('a concurrent save revision blocks automatic adoption; account switch cancels queued work',async()=>{
 const f=fixture(),{api}=f;
 await api.start(input);await api.pulse();await api.pulse();
 await assert.rejects(api.settle(),/response lost/);
 f.overlap();
 await assert.rejects(api.settle(),/Cloud save changed/);
 assert.equal(api.status().phase,'finished');
 const queued=api.settle();
 f.switch();
 await assert.rejects(queued,/session changed/);
 assert.equal(await api.pulse(),null);
 api.close();
 assert.equal(api.status(),null);
});
