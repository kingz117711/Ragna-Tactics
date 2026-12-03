import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAPS,STEP} from '../src/data.js';
import {createGame, createFieldMvpFixture, command, tick, advance, stats} from '../src/sim.js';
import {routeStep,onFloor,clearFloorLine,sameFloorRoom} from '../src/dungeon-navigation.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {runtimeImportedFields as data} from '../src/native-world-scale.js';
import config from '../tools/imported-maps/sunken-ship.json' with {type:'json'};

function stateFor(id, level=40, seed=20261203) {
 const s=createGame(seed);
 for(const c of s.characters)c.level=level;
 assert.equal(command(s,{type:'deploy',ids:['c1','c2'],mapId:id}),null);
 return s;
}
const ids=['c1','c2'];

for(const [id,proof] of Object.entries(config.maps)){
 const field=data[id], m=MAPS[id];
 const cell=([x,y])=>({x:field.origin[0]+x*field.step,y:field.origin[1]+y*field.step});
 test(id+': preserves the original rooms and each verified door pair',()=>{
  assert.equal(field.walk.join('').replaceAll('#','').length,proof.roomCells.reduce((a,b)=>a+b,0));
  assert.deepEqual(field.portals,proof.portals);
  const scene=JSON.parse(readFileSync('public/assets/imported-maps/'+id+'/scene.json'));
  assert.equal(scene.portals.length,proof.portals.length);
  for(const door of proof.portals){
   const from=cell(door.from), to=cell(door.to);
   assert.ok(onFloor(id,from)&&onFloor(id,to),door.id);
   assert.ok(!sameFloorRoom(id,from,to),door.id);
   assert.ok(!clearFloorLine(id,from,to),door.id);
   assert.deepEqual(routeStep(id,from,to).portalExit,to,door.id);
  }
 });
 test(id+': a real party walks through doors and returns to the entrance',()=>{
  const s=stateFor(id);
  s.maps[id].monsters=[]; // isolate the route from ordinary aggro
  for(const point of [m.zones.at(-1),m.deploy]){
   assert.equal(command(s,{type:'move',ids,mapId:id,point}),null);
   let previous=s.characters.map(c=>({x:c.x,y:c.y}));
   let jumps=0;
   for(let i=0;i<4500 && s.characters.some(c=>c.order!=='hold');i++){
    tick(s,STEP,{effects:false});
    for(const [j,c] of s.characters.entries()){
     assert.ok(onFloor(id,c));
     if(!sameFloorRoom(id,previous[j],c)){
      assert.ok(proof.portals.some(d=>
       Math.hypot(previous[j].x-cell(d.from).x,previous[j].y-cell(d.from).y)<1e-6 &&
       Math.hypot(c.x-cell(d.to).x,c.y-cell(d.to).y)<1e-6),'transition uses the verified door');
      jumps++;
     }
    }
    previous=s.characters.map(c=>({x:c.x,y:c.y}));
   }
   assert.ok(jumps>=2,'both adventurers used doors');
   assert.ok(s.characters.every(c=>c.order==='hold'&&sameFloorRoom(id,c,point)&&Math.hypot(c.x-point.x,c.y-point.y)<2));
  }
 });
 test(id+': live and offline farming and existing saves still work',()=>{
  const a=stateFor(id,m.levels[1]), b=stateFor(id,m.levels[1]);
  advance(a,95,{effects:false});advance(b,95,{offline:true,effects:false});
  assert.ok(a.milestones.enemiesDefeated>0);
  assert.equal(a.milestones.enemiesDefeated,b.milestones.enemiesDefeated);
  for(const s of [a,b]) assert.ok(s.characters.every(c=>onFloor(id,c)));
  const saved=stateFor(id,m.levels[1]), off=cell([0,0]);
  Object.assign(saved.characters[0],off,{home:off,destination:off,farmCenter:off});
  const loaded=decodeSave(encodeSave(saved)).state, c=loaded.characters[0];
  for(const p of [c,c.home,c.destination,c.farmCenter])assert.ok(onFloor(id,p));
  assert.deepEqual(loaded.inventory,saved.inventory);
  assert.deepEqual(decodeSave(encodeSave(loaded)).state.characters,loaded.characters);
 });
}

test('Drake cannot land a telegraph on an engaged adventurer in a neighboring sealed room',()=>{
 const id='sunken-captain', s=stateFor(id), field=data[id], [c]=s.characters;
 const world=(x,y)=>({x:field.origin[0]+x*field.step,y:field.origin[1]+y*field.step});
 const door=config.maps[id].portals[0];
 const a=world(...door.from),b=world(...door.to);
 assert.ok(!sameFloorRoom(id,a,b));
 s.maps[id].monsters=[];
 const drake=createFieldMvpFixture(s,'drake',{at:a});
 assert.equal(command(s,{type:'focus',ids:['c1'],targetId:drake.id,individual:true}),null);
 Object.assign(c,b,{hp:stats(c).hp,order:'hold',home:b});
 // An expanded fixture ring reaches the other room geometrically. The
 // runtime room check must still prevent a hit.
 s.maps[id].telegraph={...a,radius:30,remaining:STEP,duration:2.6,mvpId:drake.id};
 const hp=c.hp;
 tick(s,STEP,{effects:true});
 assert.equal(c.hp,hp);
 assert.equal(s.maps[id].telegraph,null);
 assert.equal(drake.targetId,null);
});
