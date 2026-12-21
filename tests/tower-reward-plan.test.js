import test from 'node:test';
import assert from 'node:assert/strict';
import {towerRewardPlan} from '../cloudflare/tower/reward-plan.js';
import {planFloor} from '../src/challenger-tower/plan.js';
import {createGame,rollNativeRepeatMvpDrops} from '../src/sim.js';
import {soloSources} from '../cloudflare/solo-mvp/sources.js';

test('Weekly resolves all fourteen rotating MVPs to existing normal field or expedition loot, not Tower-room loot',()=>{
  const seen=new Set();
  for(let week=0;week<14;week++)for(let floor=1;floor<=100;floor++){
    const r=towerRewardPlan({mode:'regular',week,floor,entitled:true});
    if(floor%10){assert.deepEqual(r,{type:'none',reason:'not-an-mvp'});continue;}
    const kind=planFloor(floor,'regular',week).boss;
    assert.equal(r.type,'field-mvp-repeat-table');
    assert.equal(r.source.kind,kind);
    const {sourceId,...source}=r.source;
    assert.deepEqual(source,soloSources[sourceId]);
    assert.deepEqual(towerRewardPlan({mode:'regular',week,floor,entitled:false}),{type:'none',reason:'already-paid'});
    seen.add(kind);
  }
  assert.equal(seen.size,14);
});
test('Infinite only yields draft Dust for positions that the server receipt grants',()=>{
  for(let floor=1;floor<=115;floor++){
    const conf={mode:'endless',week:6,floor};
    assert.deepEqual(towerRewardPlan({...conf,entitled:true}),{type:'enchant-dust',amount:floor%10===0?5:floor%5===0?2:1});
    assert.deepEqual(towerRewardPlan({...conf,entitled:false}),{type:'none',reason:'unpaid-position'});
  }
  assert.throws(()=>towerRewardPlan({mode:'endless',week:6,floor:6}),/eligibility/);
});

test('native loot sampling reuses real boss trophies for every source, never changes source or grants a first-clear bonus',()=>{
  const state=createGame(4),serialized=JSON.stringify(state);
  for(const source of Object.values(soloSources)){
    const build={...source,seed:321,partyIds:state.characters.map(x=>x.id)};
    const roll=rollNativeRepeatMvpDrops(state,build);
    assert.equal(Object.values(roll.materials).reduce((a,b)=>a+b,0),1,source.kind);
    assert.ok(roll.gear.length<=1,source.kind);
    assert.ok(!Object.hasOwn(roll.materials,'Elunium'),'No one-time expedition ore');
    assert.deepEqual(rollNativeRepeatMvpDrops(state,build),roll);
    assert.equal(JSON.stringify(state),serialized);
  }
  assert.throws(()=>rollNativeRepeatMvpDrops(state,{mapId:'meadow',kind:'ifrit',seed:10,partyIds:['c1']}),/source/);
});

test('server rewards are deterministic and Infinite produces exactly one Dust entry, without a field loot key',async()=>{
  const {rollTowerGrants}=await import('../cloudflare/tower/settle-authority.js');
  const {ENCHANT_MATERIAL}=await import('../src/gear-enchant-rules.js');
  const state=createGame(10), serialized=JSON.stringify(state);
  const end=towerRewardPlan({mode:'endless',week:0,floor:10,entitled:true});
  assert.deepEqual(await rollTowerGrants({plan:end,state}),[{type:'material',id:ENCHANT_MATERIAL,count:5}]);
  const plan=towerRewardPlan({mode:'regular',week:0,floor:60,entitled:true});
  const proof={ownerId:100,attemptId:'proof',clearFloor:60,crew:state.characters.map(c=>({before:{id:c.id}}))};
  await assert.rejects(rollTowerGrants({plan,state,proof}),/loot key/);
  const request={plan,state,proof,rewardSecret:'isolated deterministic unit-test secret'};
  assert.deepEqual(await rollTowerGrants(request),await rollTowerGrants(request));
  assert.equal(JSON.stringify(state),serialized);
  assert.deepEqual(await rollTowerGrants({plan:{type:'none'},state}),[]);
});
