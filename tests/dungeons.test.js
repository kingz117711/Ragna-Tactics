import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPANSION_MAP_IDS, MAPS } from '../src/data.js';
import { onFloor, clearFloorLine } from '../src/dungeon-navigation.js';
import { createGame, command, advance, tick, stats, settleOffline } from '../src/sim.js';
import { encodeSave, decodeSave } from '../src/persistence.js';

for (const id of EXPANSION_MAP_IDS) {
  if (MAPS[id].boss) {
    test(id+' supports party deployment, telegraphs, victory, offline retreat and a fresh challenge',()=>{
      const s=createGame(22),ids=s.characters.map(c=>c.id);
      for(const hero of s.characters) {
        hero.level=150;hero.job='runeKnight';hero.attributes={str:70,vit:55};
        hero.hp=stats(hero).hp;hero.sp=stats(hero).sp;
      }
      assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
      assert.equal(s.maps[id].monsters.length,MAPS[id].count);
      assert.equal(s.maps[id].monsters[0].kind,MAPS[id].monster);
      advance(s,8.2);
      assert.ok(s.maps[id].telegraph);
      assert.ok(decodeSave(encodeSave(s)).state.maps[id].telegraph);
      const offline=structuredClone(s);settleOffline(offline,120);
      assert.ok(offline.characters.every(c=>c.mapId===null));
      const zeny=s.inventory.zeny;
      // This is a lifecycle test, not proof that two unbuilt heroes can defeat the playtest MVP.
      s.maps[id].monsters[0].hp=1;
      advance(s,110);
      assert.ok(s.maps[id].bossDefeated);
      assert.ok(s.inventory.zeny>zeny);
      assert.ok(decodeSave(encodeSave(s)).state.maps[id].bossDefeated);
      assert.equal(command(s,{type:'retreat',ids}),null);
      advance(s,3);
      assert.ok(s.characters.every(c=>c.mapId===null && c.status==='camp'));
      assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
      assert.equal(s.maps[id].bossDefeated,false);
      assert.ok(s.maps[id].monsters[0].hp>0);
    });
    continue;
  }
  test(id + ' supports walking to both pockets and casting retreat from any floor', () => {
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
    const oldMap = hero.mapId, oldPosition = { x: hero.x, y: hero.y };
    assert.equal(command(state,{type:'retreat',ids:[hero.id]}),null);
    assert.equal(hero.mapId,oldMap);
    advance(state,3);
    assert.equal(hero.mapId,null);
    assert.equal(hero.status,'camp');
    assert.ok(state.effects.some(effect => effect.mapId === oldMap && effect.text === 'Butterfly Wing'
      && effect.x === oldPosition.x && effect.y === oldPosition.y));
    assert.deepEqual([hero.x,hero.y],[0,0]);
  });
  test(id + ' farms without a camera while a second adventurer hunts South Prontera', () => {
    const state=createGame(88);
    for(const [i,hero] of state.characters.entries()){
      hero.level=Math.max(55,MAPS[id].levels[1]); hero.job='knight'; hero.hp=stats(hero).hp;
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
  // A repopulated field holds its ordinary count, plus the field MVP if this map
  // is one the production gate ships (currently only Golden Thief Bug).
  for(const id of EXPANSION_MAP_IDS) {
    const bonus=loaded.maps[id].monsters.filter(m=>m.isFieldMvp).length;
    assert.equal(loaded.maps[id].monsters.length,MAPS[id].count+bonus,id);
  }
});
