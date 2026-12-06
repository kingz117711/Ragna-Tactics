import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCombatPlaytest,combatPlaytestSpec} from '../src/combat-playtest.js';
import {eligibleRegular,addDensePreviewHunt} from '../src/regular-density-playtest.js';
import {clearFloorLine,onFloor} from '../src/dungeon-navigation.js';
import {decodeSave,encodeSave} from '../src/persistence.js';
import {tick} from '../src/sim.js';
import {MAPS} from '../src/data.js';

for(const route of ['meadow','culvert','sphinx']){
  test(route+': double only the ordinary population and preserve original encounters',()=>{
    const map= combatPlaytestSpec('dense-'+route).mapId;
    const before=buildCombatPlaytest('standard-'+route),after=buildCombatPlaytest('dense-'+route);
    const original=before.maps[map].monsters;
    const regular=original.filter(eligibleRegular),mobs=after.maps[map].monsters;
    assert.deepEqual(mobs.slice(0,original.length),original);
    const extras=mobs.slice(original.length);
    assert.equal(extras.length,regular.length);
    for (const [i,m] of extras.entries()){
      assert.equal(m.kind,regular[i].kind);
      assert.ok(onFloor(map,m)&&clearFloorLine(map,regular[i].spawnHome,m));
      assert.ok(!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
    }
    assert.equal(addDensePreviewHunt(after,map),0);
    assert.deepEqual(Object.keys(after.maps).filter(id=>after.maps[id].densePreviewVersion),[map]);
    const decoded=decodeSave(encodeSave(after)).state;
    assert.deepEqual(decoded.maps[map].monsters.map(m=>m.id),mobs.map(m=>m.id));
    assert.equal(decoded.maps[map].monsters.filter(m=>m.previewDenseMob).length,regular.length);
  });
}
test('normal respawn behaviour preserves preview ordinary tier',()=>{
  const s=buildCombatPlaytest('dense-meadow');
  const mob=s.maps.meadow.monsters.find(m=>m.previewDenseMob);
  const inactive=new Set(Object.keys(MAPS).filter(k=>k!=='meadow'));
  mob.hp=0;mob.respawn=3.4;
  for(let i=0;i<33;i++)tick(s,.1,{idleMaps:inactive});
  assert.equal(mob.hp,0);
  tick(s,.1,{idleMaps:inactive});
  assert.ok(mob.hp>0 && mob.previewDenseMob && !mob.isElite);
});
