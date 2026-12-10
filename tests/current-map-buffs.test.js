import test from 'node:test';
import assert from 'node:assert/strict';
import { currentMapIntel } from '../src/current-map-intel.js';
import { fieldBuffReadout } from '../src/active-buff-hud.js';
import { activeFieldBuffs, createFieldMvpFixture, createGame } from '../src/sim.js';
import { setSupportTimed, absorbPraefatio, tickSupportTimed } from '../src/support-ro-skills.js';
import { MAPS, MONSTERS } from '../src/data.js';

test('map intel includes only resident species and respects field/expedition separation and admissions',()=>{
  const state=createGame(7);
  const encounter=createFieldMvpFixture(state,'eddga');
  for(const [id,map] of Object.entries(MAPS)){
    const field=state.maps[id];
    const intel=currentMapIntel(id,field,{armory:true});
    const species=new Set(field.monsters.map(m=>m.kind));
    assert.deepEqual(new Set(intel.mobs.map(m=>m.id)),species,id);
    assert.ok(intel.loot.every(group=>group.items.length),id);
    for(const row of intel.mobs){
      assert.ok(row.loot.every(group=>group.keys.includes(row.key)));
      if(row.kind==='fieldMvp')assert.ok(!row.loot.some(group=>group.title==='Shared field drops'));
    }
    assert.ok(!currentMapIntel(id,field).loot.some(group=>group.title.includes('armory')),id);
    if(map.boss){
      const tier=intel.loot.find(group=>group.title.includes('armory'));
      assert.match(tier?.note??'',/^Expedition MVP ·/);
    }
  }
  const intel=currentMapIntel(encounter.mapId,state.maps[encounter.mapId]);
  const mvp=intel.loot.find(group=>group.title===MONSTERS[encounter.kind].name+' · Field MVP');
  assert.ok(mvp.items.includes('brynhild_2383'));
  const meadow=state.maps.meadow;
  const alive=meadow.monsters[0];
  alive.hp=0;
  assert.ok(currentMapIntel('meadow',meadow).mobs.some(mob=>mob.id===alive.kind));
});
test('HUD reads actual support payload, charge loss, supply and expiration (not loadout config)',()=>{
  const [c]=createGame(8).characters;
  Object.assign(c,{mapId:'meadow',hp:42,skills:{praefatio:5},supplyBuffs:{move:{item:'windstep',remaining:5}}});
  assert.deepEqual(activeFieldBuffs(c,0).map(b=>b.id),['windstep']);
  setSupportTimed(c,'praefatio',{remaining:10,hits:2,hp:125});
  absorbPraefatio(c,35);
  const shield=activeFieldBuffs(c,0).find(b=>b.id==='praefatio');
  const read=fieldBuffReadout(shield,{skillIcon:()=>'',provisionIcon:()=>''});
  assert.match(read.description,/1 shield hit left · 90 absorption remaining/);
  assert.equal(read.time,'10s remaining');
  tickSupportTimed(c,11);
  assert.deepEqual(activeFieldBuffs(c,11).map(b=>b.id),['windstep']);
  c.hp=0;
  assert.deepEqual(activeFieldBuffs(c,11),[]);
});
