import test from 'node:test';
import assert from 'node:assert/strict';
import {routeStep,planManualRoute,clearFloorLine} from '../src/dungeon-navigation.js';
const pt=(x,y)=>({x,y});
const rounded=p=>({x:+p.x.toFixed(5),y:+p.y.toFixed(5)});
test('reused A* search workspace preserves the established route across alternating native grids',()=>{
 const cases=[
  {id:'forest',from:pt(57.69225,-23.38875),to:pt(-36.75375,26.95275),step:pt(52.34625,-11.80575),first:pt(51.00975,-10.02375),legs:17},
  {id:'mjolnir-dead-pit',from:pt(-19.272,-38.28),to:pt(-5.016,37.752),step:pt(-59.928,-36.696),first:pt(-51.48,-36.696),legs:12},
 ];
 for(const row of [...cases,...cases.toReversed(),...cases]){
  const {id,from,to,step,first,legs}=row;
  assert.deepEqual(rounded(routeStep(id,from,to)),step);
  const path=planManualRoute(id,from,to);
  assert.equal(path.length,legs);
  assert.deepEqual(rounded(path[0]),first);
  assert.deepEqual(rounded(path.at(-1)),to);
  for(const [i,point] of path.entries())
   assert.equal(clearFloorLine(id,i===0?from:path[i-1],point),true);
 }
});
test('legacy out-of-grid route handling survives the scratch bounds guard',()=>{
 const from=pt(-90.87725,-90.87725),to=pt(-36.75375,26.95275);
 assert.deepEqual(rounded(routeStep('forest',from,to)),pt(-90.65925,-90.65925));
 assert.equal(planManualRoute('forest',from,to),null);
});
