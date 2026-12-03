import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import{MAPS}from'../src/data.js';import{createGame}from'../src/sim.js';import{encodeSave,decodeSave}from'../src/persistence.js';import{onFloor}from'../src/dungeon-navigation.js';
const json=f=>JSON.parse(readFileSync(f,'utf8'));
test('playable dimensions retain the PR25 baseline scale except the approved native expansions',()=>{
 const reviewed={...json('tools/imported-maps/byalan-mjolnir.json').maps,...json('tools/imported-maps/payon.json').maps,...json('tools/imported-maps/alberta-islands.json').maps,...json('tools/imported-maps/sunken-ship.json').maps,...json('tools/imported-maps/morroc.json').maps,...json('tools/imported-maps/ant-hell-pyramid.json').maps,...json('tools/imported-maps/geffen-orc.json').maps,...json('tools/imported-maps/aldebaran-glast.json').maps,...json('tools/imported-maps/juno-hugel.json').maps,...json('tools/imported-maps/rachel-lighthalzen.json').maps};
 const baseline=json('tools/world-art/pr25-map-baseline.json'),routes=new Set();
 for(const [id,map]of Object.entries(MAPS)){
  const multiplier=['labyrinth-outer','labyrinth-2f','prontera-culvert-4f'].includes(id) ? 3 : reviewed[id] && map.importedSource ? 2*reviewed[id].scale : 2;
  assert.equal(map.bounds.x,baseline[id].bounds.x*multiplier,id+' width');
  assert.equal(map.bounds.y,baseline[id].bounds.y*multiplier,id+' height');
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