
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,STEP} from '../src/data.js';
import {clearFloorLine,onFloor,planManualRoute,routeStep,sameFloorRoom} from '../src/dungeon-navigation.js';
import {runtimeImportedFields} from '../src/native-world-scale.js';
import {command,createGame,stats,tick} from '../src/sim.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function inspect(id,start,goal) {
  const path=planManualRoute(id,start,goal);
  assert.ok(path?.length);
  assert.deepEqual(path,planManualRoute(id,start,goal));
  let at=start, travelled=0;
  for(const step of path){
    assert.ok(onFloor(id,step));
    assert.ok(sameFloorRoom(id,at,step) && clearFloorLine(id,at,step),'must not cut a blocked corner or walk between levels');
    travelled+=distance(at,step);
    if(step.portalExit){
      assert.ok(onFloor(id,step.portalExit));
      assert.deepEqual(routeStep(id,step,goal).portalExit,step.portalExit,'must use the existing directed portal');
    }
    at=step.portalExit??step;
  }
  assert.ok(distance(at,goal)<1e-6);
  return {path,travelled};
}
function oldTraversal(id,start,goal) {
  let point=start, steps=0, travelled=0;
  while(distance(point,goal)>1e-6&&steps<400){
    const step=routeStep(id,point,goal);
    travelled+=distance(point,step);
    point=step.portalExit??step;
    steps++;
  }
  assert.ok(distance(point,goal)<1e-6);
  return {steps,travelled};
}
for(const [id,zone] of [['labyrinth-outer','Beetle Hedge'],['prontera-culvert-4f','Valve Rotunda'],['meadow','Poring Pasture']]){
  test('manual route removes intermediate turns without taking blocked shortcuts in '+id,()=>{
    const map=MAPS[id], destination=map.zones.find(v=>v.label===zone);
    const old=oldTraversal(id,map.deploy,destination), smooth=inspect(id,map.deploy,destination);
    assert.ok(smooth.path.length<old.steps);
    assert.ok(smooth.travelled<=old.travelled+1e-6);
    inspect(id,destination,map.deploy);
  });
}
test('open field manual movement stays a single straight line',()=>{
  const {id,deploy,zones}=MAPS.meadow, target=zones[0];
  assert.ok(clearFloorLine(id,deploy,target));
  assert.deepEqual(planManualRoute(id,deploy,target),[target]);
});
test('actual manual movement follows approved floor and respects speed around corners',()=>{
  const map=MAPS['labyrinth-outer'],s=createGame(831), hero=s.characters[0];
  hero.level=16;
  assert.equal(command(s,{type:'deploy',ids:[hero.id],mapId:map.id}),null);
  s.maps[map.id].monsters=[];
  const destination=map.zones.at(-1);
  const speed=stats(hero).speed;
  assert.equal(command(s,{type:'move',ids:[hero.id],mapId:map.id,point:destination}),null);
  for(let i=0;i<5000 && hero.order==='move';i++){
    const from={x:hero.x,y:hero.y};
    tick(s,STEP,{effects:false});
    assert.ok(onFloor(map.id,hero)&&clearFloorLine(map.id,from,hero));
    assert.ok(distance(from,hero)<=speed*STEP+1e-7);
  }
  assert.equal(hero.order,'hold');
  assert.ok(distance(hero,destination)<.1);
});
test('authored Sunken Ship route crosses rooms only through its declared door',()=>{
  const id='sunken-captain',map=MAPS[id],field=runtimeImportedFields[id];
  const route=inspect(id,map.deploy,map.zones.at(-1)).path;
  const door=route.find(step=>step.portalExit);
  const point=([x,y])=>({x:field.origin[0]+x*field.step,y:field.origin[1]+y*field.step});
  assert.ok(door&&field.portals.some(p=>distance(point(p.from),door)<1e-8 && distance(point(p.to),door.portalExit)<1e-8));
  inspect(id,map.zones.at(-1),map.deploy);
});
