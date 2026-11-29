import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPANSION_MAP_IDS, MAPS } from '../src/data.js';
import { onFloor, clearFloorLine } from '../src/dungeon-navigation.js';
import { createGame, command, advance, tick, stats, settleOffline } from '../src/sim.js';
import { encodeSave, decodeSave } from '../src/persistence.js';

for (const id of EXPANSION_MAP_IDS) {
  test(id + ' supports walking to both pockets and retreating through the entrance', () => {
    const state = createGame(17), hero = state.characters[0], field = state.maps[id];
    assert.equal(command(state,{type:'deploy',ids:[hero.id],mapId:id}),null);
    assert.ok(field.monsters.every(enemy => onFloor(id,enemy)));
    field.monsters = []; // Isolate the travel and retreat orders from combat.
    for (const {x,y} of MAPS[id].zones) {
      assert.equal(command(state,{type:'move',ids:[hero.id],mapId:id,point:{x,y}}),null);
      for (let n=0; n<1500 && hero.order==='move'; n++) {
        const previous = {x:hero.x,y:hero.y};
        tick(state);
        assert.ok(onFloor(id,hero) && clearFloorLine(id,previous,hero));
      }
      assert.ok(Math.hypot(x-hero.x,y-hero.y)<0.3,'reached hunt pocket');
    }
    assert.equal(command(state,{type:'retreat',ids:[hero.id]}),null);
    advance(state,140);
    assert.equal(hero.mapId,null);
  });
  test(id + ' farms without a camera while a second adventurer hunts South Prontera', () => {
    const state=createGame(88);
    for(const [i,hero] of state.characters.entries()){
      hero.level=55; hero.job='knight'; hero.hp=stats(hero).hp;
      assert.equal(command(state,{type:'deploy',ids:[hero.id],mapId:i?'meadow':id}),null);
    }
    const offline=structuredClone(state);
    advance(state,75,{effects:false}); settleOffline(offline,75);
    assert.ok(state.characters.every(c=>c.kills>0),'both teams earned kills');
    assert.deepEqual(offline.inventory,state.inventory);
    assert.deepEqual(offline.characters.map(c=>c.kills),state.characters.map(c=>c.kills));
    assert.ok(state.maps[id].monsters.every(enemy=>onFloor(id,enemy)));
    assert.deepEqual(decodeSave(encodeSave(state)).state.maps[id],state.maps[id]);
  });
}
test('v1 guilds gain populated dungeon fields without rerolling the existing guild', () => {
  const state=createGame(99);
  for(const id of EXPANSION_MAP_IDS) delete state.maps[id];
  const loaded=decodeSave(encodeSave(state)).state;
  assert.equal(loaded.seed,state.seed);
  assert.deepEqual(loaded.maps.meadow,state.maps.meadow);
  const ids=Object.values(loaded.maps).flatMap(field=>field.monsters.map(m=>m.id));
  assert.equal(ids.length,new Set(ids).size);
  for(const id of EXPANSION_MAP_IDS) assert.equal(loaded.maps[id].monsters.length,MAPS[id].count);
});
