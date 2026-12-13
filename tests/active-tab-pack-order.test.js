import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,createGame,tick} from '../src/sim.js';
import {CARDS,STEP} from '../src/data.js';
import {installSoloMvpCards} from '../src/mvp-reward-catalog.js';
import {onFloor,clearFloorLine} from '../src/dungeon-navigation.js';

const opts = {activeTabCatchup:true,effects:false};
function fixture(){
  installSoloMvpCards(CARDS);
  const s=createGame(28), map=s.maps.meadow, unit=s.characters[0];
  const feet=map.monsters.find(m=>[0,2,5.6].every(a=>onFloor(map.id,{x:m.x+a,y:m.y})&&clearFloorLine(map.id,m,{x:m.x+a,y:m.y})));
  assert.ok(feet);
  const pos={x:feet.x,y:feet.y};
  Object.assign(unit,pos,{mapId:map.id,home:{...pos},hp:9999,level:125,jobLevel:10,order:'hold',status:'holding',attackTimer:1000,
    gear:{accessory1:{uid:'ifrit-fixture',itemId:'clip',cards:['ifrit'],cardStars:[3],refine:0,affixes:[]}}});
  unit.tactics.autoSkill=false;
  const [attacker,assist,added]=map.monsters;
  for(const [m,dx,kind] of [[attacker,0,'willow'],[assist,5.6,'orcWarrior'],[added,2,'orcWarrior']]){
    const p={x:pos.x+dx,y:pos.y};
    Object.assign(m,p,{home:{...p},spawnHome:{...p},kind,hp:100000,isElite:false,isMiniBoss:false,targetId:null,timer:90,statuses:{}});
  }
  Object.assign(attacker,{targetId:unit.id,threatLock:2,timer:0});
  added.home.x+=21;
  map.monsters=[attacker,assist,added];
  s.maps={meadow:map};s.seed=147926525;
  return s;
}
test('active-tab replay keeps a pack target gained through an MVP card on the same tick',()=>{
  const before=fixture(), direct=structuredClone(before), fast=structuredClone(before);
  tick(direct,STEP,opts);
  assert.ok(direct.characters[0].skillTimers['@card/ifrit']);
  assert.equal(direct.maps.meadow.monsters[1].targetId,'c1');
  const noCard=structuredClone(before);noCard.characters[0].gear={};tick(noCard,STEP,opts);
  assert.equal(noCard.maps.meadow.monsters[1].targetId,null);
  advance(fast,STEP,opts); assert.deepEqual(fast,direct);
  // Reordering and replacing a row without changing the map array's length
  // must not use a previous tick's order.
  for(const s of [direct,fast]){
    s.maps.meadow.monsters.reverse();
    s.maps.meadow.monsters[1]={...s.maps.meadow.monsters[1],targetId:null};
  }
  tick(direct,STEP,opts);advance(fast,STEP,opts);assert.deepEqual(fast,direct);
});
test('ordinary advance keeps working when no replay options are supplied',()=>{
  const s=createGame(46);
  advance(s,STEP);
  assert.equal(s.time,STEP);
});
