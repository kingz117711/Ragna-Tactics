import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/sim.js';
import {towerLayout} from '../src/challenger-tower/layout.js';
import {towerPilotView} from '../src/tower-pilot-view.js';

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
