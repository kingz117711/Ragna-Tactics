import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import{MAPS}from'../src/data.js';import{createGame}from'../src/sim.js';import{encodeSave,decodeSave}from'../src/persistence.js';import{onFloor}from'../src/dungeon-navigation.js';
const json=f=>JSON.parse(readFileSync(f,'utf8'));
test('all 81 playable dimensions double the original PR25 dimensions',()=>{
 const baseline=json('tools/world-art/pr25-map-baseline.json'),routes=new Set();
 for(const [id,map]of Object.entries(MAPS)){
  assert.equal(map.bounds.x,baseline[id].bounds.x*2,id+' width');
  assert.equal(map.bounds.y,baseline[id].bounds.y*2,id+' height');
  assert.ok(onFloor(id,map.deploy),id+' portal');
  const layout=map.importedSource?json('public/assets/imported-maps/'+id+'/scene.json').layout:json('public/assets/world-art/'+id+'/layout.json');
  assert.deepEqual(layout.entry,map.deploy);
  routes.add(JSON.stringify(layout.routes));
 }
 assert.equal(routes.size,81);
});
test('v1 guild coordinates migrate onto the rebuilt floor once and preserve progress',()=>{
 const s=createGame();delete s.geometryVersion;
 s.characters[0].mapId='mjolnir-dead-pit';s.characters[0].x=39;s.characters[0].y=29;
 s.characters[0].home={x:39,y:29};
 const loaded=decodeSave(encodeSave(s)).state;
 assert.equal(loaded.seed,s.seed);assert.deepEqual(loaded.inventory,s.inventory);
 assert.ok(onFloor('mjolnir-dead-pit',loaded.characters[0]));
 assert.ok(onFloor('mjolnir-dead-pit',loaded.characters[0].home));
 assert.deepEqual(decodeSave(encodeSave(loaded)).state.characters,loaded.characters);
});

// Reviewed destinations keep their focal landmark off a hunt pocket's combat
// floor. A tall silhouette inside the pocket hides the monsters the pocket exists
// to farm, and the generator used to accept an anchor whenever `is_walk` was false
// on the notch between two lobes of the floor. Un-reviewed maps keep their
// committed art, so this only asserts the destinations listed here.
const LANDMARK_CLEAR_OF_HUNTS = ['prontera-culvert-2f'];
test('reviewed landmarks stand off the hunt pockets they frame', () => {
  for (const id of LANDMARK_CLEAR_OF_HUNTS) {
    const layout = json('public/assets/world-art/' + id + '/layout.json');
    const focal = new Set(['sluice', 'grate', 'valve', 'arch', 'pavilion', 'mine', 'gears', 'altar']);
    for (const point of layout.landmarks) {
      if (!focal.has(point.prop)) continue;
      for (const pocket of layout.hunts) {
        const distance = Math.hypot(point.x - pocket.x, point.y - pocket.y);
        assert.ok(distance >= pocket.r, `${id}: ${point.name} stands inside ${pocket.label}`);
        assert.ok(!onFloor(id, { x: point.x, y: point.y }), `${id}: ${point.name} is drawn on walkable floor`);
      }
    }
  }
});
test('reviewed landmarks stay outside the pocket even by their drawn footprint', () => {
  // Half the drawn sprite's width, converted back to world units with the
  // renderer's 22-unit horizontal scale, must also clear the pocket edge.
  for (const id of LANDMARK_CLEAR_OF_HUNTS) {
    const layout = json('public/assets/world-art/' + id + '/layout.json');
    const props = json('public/assets/index.json').terrain.props;
    for (const p of layout.props) {
      const rec = props[p.id];
      if (!rec) continue;
      const halfWidth = (p.height * (rec.w / rec.h)) / 44;
      for (const pocket of layout.hunts) {
        const distance = Math.hypot(p.x - pocket.x, p.y - pocket.y);
        assert.ok(distance >= pocket.r + halfWidth * 0.5,
          `${id}: ${p.id} at ${p.x},${p.y} intrudes on ${pocket.label}`);
      }
    }
  }
});
