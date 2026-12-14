import {test} from 'node:test';
import assert from 'node:assert/strict';
import {towerPilotClient} from '../src/tower-pilot-client.js';

test('client serializes orders, recovers an acknowledged lost frame, and requires a confirmed save before next floor',async()=>{
  const requests=[],snapshot={attemptId:'attempt-1',revision:1,sequence:0,floor:1,phase:'combat'};
  let visible=true,drop=true,settleReady=false,settles=0;
  const client=towerPilotClient({apiBase:'https://pilot.invalid/',token:'synthetic',visible:()=>visible,fetchImpl:async(url,options)=>{
    const action=new URL(url).pathname.split('/').at(-1),body=JSON.parse(options.body);
    requests.push([action,body]);assert.equal(options.headers.Authorization,'Bearer synthetic');
    if(action==='start')return Response.json({ok:true,frame:{...snapshot}});
    if(action==='frame'){
      if(drop){drop=false;assert.equal(body.orders[0].seq,1);snapshot.sequence=1;snapshot.revision=2;throw Error('dropped response');}
      if(snapshot.revision!==body.previousRev)return Response.json({ok:false,conflict:true,frame:{...snapshot}},{status:409});
      assert.deepEqual(body.orders.map(o=>o.seq),[2]);
      snapshot.sequence=2;snapshot.revision=3;snapshot.phase='cleared';
      return Response.json({ok:true,frame:{...snapshot}});
    }
    if(action==='next'){assert.ok(settleReady);return Response.json({ok:true,frame:{...snapshot,revision:4,floor:2,phase:'ready'}});}
    if(action==='settle'){
      settles++;
      assert.equal(body.expectedCheckpoint,7);
      const receipt={floor:1,checkpoint:8,delivered:[{type:'material',id:'Enchanting Dust',count:1}]};
      return Response.json({ok:true,replayed:settles>1,receipt});
    }
    throw Error('Unexpected request');
  }});
  await client.start({mode:'endless',floor:1,party:['c1'],expectedCheckpoint:7});
  visible=false;assert.equal((await client.pulse()).paused,true);
  assert.equal(requests.length,1);
  assert.ok(client.order({type:'focus',ids:['c1'],targetTowerId:'1:0:0',damage:9000}));
  visible=true;await assert.rejects(client.pulse(),/dropped/);
  assert.ok(client.order({type:'hold',ids:['c1']}));
  assert.equal((await client.pulse()).conflict,true);
  assert.equal(client.getFrame().sequence,1);
  assert.equal((await client.pulse()).frame.phase,'cleared');
  assert.equal((await client.next(7)).reason,'confirm-save-first');
  assert.equal((await client.settle(7)).ok,true);
  assert.equal((await client.settle(7)).replayed,true);
  assert.equal((await client.next(7)).reason,'confirm-save-first');
  settleReady=true;assert.equal((await client.next(8)).frame.floor,2);
  assert.equal(requests[1][1].orders[0].damage,undefined);
});
