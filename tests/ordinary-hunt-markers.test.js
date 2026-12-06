import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/sim.js';
import {MAPS} from '../src/data.js';
import {fieldHuntMarkers} from '../src/hunt-zone-markers.js';
import {ORDINARY_HUNTS, ordinaryHuntMarkers} from '../src/ordinary-hunt-markers.js';
import {atlasRouteGuide} from '../src/atlas-route-guides.js';
import {onFloor,planManualRoute,snapToFloor} from '../src/dungeon-navigation.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

test('five targeted hunt pins identify existing reachable ordinary homes; landmarks, saves, and other markers stay put',()=>{
 for(const seed of [41,5095]){
  const state=createGame(seed), before=encodeSave(state,1000);
  const restored=decodeSave(before,1000).state;
  const unchanged=MAPS.meadow;
  assert.strictEqual(fieldHuntMarkers(unchanged,state.maps[unchanged.id]),unchanged.zones);
  assert.equal(ordinaryHuntMarkers(MAPS['pyramid-1f'],state.maps['pyramid-1f']),null);
  for(const [id,{kind,label}] of Object.entries(ORDINARY_HUNTS)){
   const map=MAPS[id],field=state.maps[id],old=map.zones.find(z=>z.kind===kind);
   const marks=fieldHuntMarkers(map,field), chosen=marks.find(z=>z.kind===kind);
   assert.ok(chosen&&onFloor(id,chosen),id);
   assert.equal(chosen.label,label);
   assert.ok(marks.some(z=>z.label===old.label&&z.x===old.x&&z.y===old.y&&z.kind===undefined&&z.r===0));
   assert.ok(map.zones.includes(old)&&old.kind===kind);
   assert.ok(map.zones.filter(z=>z!==old).every(z=>marks.includes(z)));
   assert.ok(field.monsters.some(m=>m.kind===kind&&!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&m.spawnHome.x===chosen.x&&m.spawnHome.y===chosen.y));
   const path=planManualRoute(id,snapToFloor(id,map.deploy),chosen);
   assert.ok(path?.length&&Math.hypot(path.at(-1).x-chosen.x,path.at(-1).y-chosen.y)<.1);
   assert.deepEqual(marks,fieldHuntMarkers(map,restored.maps[id]));
   assert.ok(atlasRouteGuide(id).tip.includes(label));
  }
  assert.equal(encodeSave(state,1000),before);
 }
});

test('Nogg Atlas keeps ordinary map-wide ore separate from the named material hunt',()=>{
 const tip=atlasRouteGuide('magma-2f').tip;
 assert.match(tip,/ordinary enemies anywhere on this floor can drop Oridecon/);
 assert.match(tip,/For Burning Heart, use Magmaring Hunt/);
});

test('unavailable ordinary targets never show a false hunt pin',()=>{
 const m=MAPS.forest;
 const empty=fieldHuntMarkers(m,{monsters:[]});
 assert.ok(empty.some(z=>z.label==='Spore Creek'));
 assert.ok(!empty.some(z=>z.label==='Spore Hunt'));
});
