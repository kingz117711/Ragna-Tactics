import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/data.js';
import {createGame} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {onFloor, clearFloorLine, sameFloorRoom, planManualRoute, snapToFloor} from '../src/dungeon-navigation.js';
import {fieldHuntMarkers} from '../src/hunt-zone-markers.js';

test('Isis hunt points to an existing, reachable ordinary pack in both new and restored saves',()=>{
  const id='pyramid-dungeon',map=MAPS[id];
  for(const seed of [41,5095,16061,712711]){
    const state=createGame(seed),field=state.maps[id];
    const old=encodeSave(state,1000);
    const markers=fieldHuntMarkers(map,field), p=markers.find(z=>z.kind==='isis');
    assert.equal(p.label,'Isis Gallery');
    assert.equal(p.r,3);
    const route=planManualRoute(id,snapToFloor(id,map.deploy),p);
    assert.ok(route?.length);
    assert.ok(onFloor(id,p));
    assert.ok(field.monsters.some(m=>m.kind==='isis'&&!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&
      m.spawnHome.x===p.x&&m.spawnHome.y===p.y&&sameFloorRoom(id,p,m.spawnHome)&&clearFloorLine(id,p,m.spawnHome)));
    const active=field.monsters.find(m=>m.kind==='isis'&&m.spawnHome.x===p.x&&m.spawnHome.y===p.y);
    const prior={x:active.x,y:active.y};
    active.x+=2;
    assert.strictEqual(fieldHuntMarkers(map,field),markers); // Never follows roaming coordinates.
    Object.assign(active,prior);
    assert.equal(encodeSave(state,1000),old);
    assert.deepEqual(fieldHuntMarkers(map,decodeSave(old,1000).state.maps[id]),markers);
    for(const z of map.zones.filter(z=>z.kind!=='isis'))assert.ok(markers.includes(z));
  }
});

test('unrelated and unavailable markers stay unchanged',()=>{
  assert.strictEqual(fieldHuntMarkers(MAPS.forest,{}),MAPS.forest.zones);
  assert.strictEqual(fieldHuntMarkers(MAPS['pyramid-dungeon'],{monsters:[]}),MAPS['pyramid-dungeon'].zones);
});
