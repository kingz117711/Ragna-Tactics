import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/sim.js';
import {towerLayout} from '../src/challenger-tower/layout.js';
import {towerPilotView,towerPilotPresentation,towerVisualFrameTime} from '../src/tower-pilot-view.js';

test('server combat is drawn on the native Tower map without changing any field or save actor',()=>{
  const state=createGame(9),snapshot=JSON.stringify(state);
  const id=towerLayout('vesper').id;
  const r=towerPilotView(state,{hall:'vesper',time:10,wave:0,phase:'combat',warning:null,
    characters:[{id:'c1',x:2,y:3,hp:9,sp:5,status:'farming',direction:1}],
    enemies:[{key:'1:0:0',kind:'thiefBug',hp:50,maxHp:80,x:7,y:4}],
    effects:[{mapId:id,kind:'hit'},{mapId:'meadow',kind:'foreign'}]});
  assert.equal(r.mapId,id);
  assert.equal(r.view.characters[0].mapId,id);
  assert.equal(r.view.characters[0].hp,9);
  assert.equal(r.view.characters[1].mapId,state.characters[1].mapId);
  assert.equal(r.view.maps[id].monsters[0].id,'1:0:0');
  assert.equal(r.view.effects.length,1);
  assert.equal(JSON.stringify(state),snapshot);
  assert.equal(towerPilotView(state,{hall:'__proto__'}),null);
});


test('Tower presentation interpolates without changing server positions and settles frozen combat effects',()=>{
  const mapId='challenger-vesper';
  const unit={id:'c1',mapId,hp:100,x:2,y:0,stance:'attack',attackFlash:1,cast:{kind:'manual-skill'}};
  const enemy={id:'e1',mapId,hp:100,x:4,y:4};
  const current={time:21,characters:[unit],maps:{[mapId]:{monsters:[enemy]}},effects:[{life:.4,kind:'skill-hit'}]};
  const old={...current,characters:[{...unit,x:0}],maps:{[mapId]:{monsters:[{...enemy,x:2}]}}};
  const halfway=towerPilotPresentation(current,old,mapId,{blend:.5});
  assert.equal(halfway.characters[0].x,1);
  assert.equal(halfway.maps[mapId].monsters[0].x,3);
  const settled=towerPilotPresentation(current,null,mapId,{clearAge:.8});
  assert.equal(settled.time,21.8);
  assert.equal(settled.characters[0].stance,'idle');
  assert.equal(settled.characters[0].cast,null);
  assert.deepEqual(settled.effects,[]);
  assert.equal(current.effects.length,1);
  assert.equal(current.characters[0].x,2);
  assert.equal(current.characters[0].stance,'attack');
});

test('Tower actors stop stale walk poses and face the movement, not the last combat target',()=>{
  const mapId='challenger-vesper';
  const unit={id:'c1',mapId,hp:100,x:4,y:4,stance:'walk',direction:4};
  const view={time:21,characters:[unit],maps:{[mapId]:{monsters:[]}},effects:[]};
  const prev=characters=>({...view,characters});
  const old=prev([{...unit,x:2,y:2}]);
  const forward=towerPilotPresentation(view,old,mapId,{blend:.75}).characters[0];
  assert.deepEqual([forward.x,forward.y,forward.stance,forward.direction],[3.5,3.5,'walk',0]);
  assert.equal(towerPilotPresentation(view,old,mapId,{blend:1}).characters[0].stance,'idle');
  assert.equal(towerPilotPresentation(view,prev([unit]),mapId,{blend:.3}).characters[0].stance,'idle');
  assert.equal(towerPilotPresentation(view,null,mapId).characters[0].stance,'idle');
  const attacker={...unit,stance:'attack'};
  assert.equal(towerPilotPresentation({...view,characters:[attacker]},old,mapId,{blend:.4}).characters[0].stance,'attack');
  assert.equal(unit.stance,'walk');
});

test('starting a new Tower floor does not redraw an effect from the previous fight',()=>{
  const field=createGame(9), mapId=towerLayout('vesper').id;
  const shot={hall:'vesper',time:10,warning:null,characters:[],enemies:[],
    effects:[{kind:'skill',pronteraFxId:'arrow_storm',mapId,life:.4}]};
  for(const phase of ['ready','countdown'])
    assert.deepEqual(towerPilotView(field,{...shot,phase}).view.effects,[]);
  assert.equal(towerPilotView(field,{...shot,phase:'combat'}).view.effects.length,1);
  assert.equal(towerPilotView(field,{...shot,phase:'cleared'}).view.effects.length,1);
});

test('Tower cast visuals advance through ordinary packet gaps without predicting combat',()=>{
  const during=towerVisualFrameTime(10,undefined,.26,.35);
  assert.ok(Math.abs(during.remainder-.26)<1e-8);
  const atPause=towerVisualFrameTime(10,during.time,2,.35);
  assert.ok(Math.abs(atPause.remainder-.35)<1e-8);
  const delayed=towerVisualFrameTime(10.3,atPause.time,.01,.3);
  assert.equal(delayed.time,atPause.time);
  const progressed=towerVisualFrameTime(10.4,delayed.time,.03,.3);
  assert.ok(progressed.time>delayed.time);
});
