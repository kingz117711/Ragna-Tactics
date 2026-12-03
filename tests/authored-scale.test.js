import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {MAPS} from '../src/data.js';
import {AUTHORED_WORLD_SCALE as scale,scaleAuthoredArt,scaleAuthoredField,scalePoint} from '../src/authored-scale.js';
import {onFloor,routeStep,clearFloorLine} from '../src/dungeon-navigation.js';
import {createGame,command} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import fields from '../src/dungeon-fields.json' with {type:'json'};

test('larger authored destinations retain their own routes, art, and combat dimensions',()=>{
 for(const [id,s] of Object.entries(scale)){
  const base=fields[id], field=scaleAuthoredField(id,base), map=MAPS[id];
  if(map.importedSource)continue; // Six former authored variants are tested as native sectors.
  assert.equal(field.walk,base.walk,id);
  assert.deepEqual(map.deploy,scalePoint(base.deploy,s),id);
  const dir='public/assets/world-art/'+id+'/';
  const l=JSON.parse(readFileSync(dir+'layout.json')),r=JSON.parse(readFileSync(dir+'surface.json'));
  const {layout,recipe}=scaleAuthoredArt(id,l,r);
  assert.deepEqual(layout.entry,map.deploy,id);
  assert.equal(recipe.objects[0].height,Math.round(r.objects[0].height*s*1e6)/1e6,id);
  assert.equal(recipe.objects.length,r.objects.length,id);
  for(const goal of map.zones){
   assert.equal(goal.r,base.zones.find(z=>z.label===goal.label).r,id);
   assert.ok(onFloor(id,goal),goal.label);
   let at=map.deploy;
   for(let i=0;i<700&&Math.hypot(at.x-goal.x,at.y-goal.y)>1e-5;i++){
    const next=routeStep(id,at,goal);
    assert.ok(clearFloorLine(id,at,next),goal.label);
    assert.notDeepEqual(next,at,goal.label);
    at=next;
   }
   assert.ok(Math.hypot(at.x-goal.x,at.y-goal.y)<1e-5,goal.label);
  }
 }
});

test('old authored positions migrate once without changing inventory',()=>{
 const id='prontera-culvert-2f',s=createGame(42),ids=['c1'];
 s.characters[0].level=50;
 assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
 const [c]=s.characters,p={...fields[id].deploy};
 Object.assign(c,p,{home:p,farmCenter:p,destination:p});
 for(const m of s.maps[id].monsters){
  for(const q of [m,m.home,m.spawnHome]){q.x/=scale[id];q.y/=scale[id];}
 }
 delete s.authoredWorldScaleVersion;
 const next=decodeSave(encodeSave(s)).state;
 const q=next.characters[0];
 assert.deepEqual({x:q.x,y:q.y},scalePoint(p,scale[id]));
 assert.ok([q,q.home,q.destination,q.farmCenter].every(p=>onFloor(id,p)));
 assert.deepEqual(next.inventory,s.inventory);
 const again=decodeSave(encodeSave(next)).state;
 assert.deepEqual(again.characters,next.characters);
 assert.deepEqual(again.maps[id].monsters,next.maps[id].monsters);
});
