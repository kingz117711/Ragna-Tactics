import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EQUIPMENT, FORGE, MAPS, MONSTERS} from '../src/data.js';
import {createGame, command, stats} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

test('Forge progression preserves item IDs and sources its new tier ingredients from real hunting maps',()=>{
  const starter=FORGE.frontier_emblem;
  assert.equal(starter.tier,'starter');
  assert.equal(starter.materials['Rotten Bandage'],undefined);
  assert.ok(Object.keys(starter.materials).every(mat=>
    ['meadow','forest'].some(map=>MAPS[map].species.some(kind=>MONSTERS[kind].material===mat))));
  assert.equal(Object.entries(FORGE).filter(([_,recipe])=>recipe.tier==='mastery').length,3);
  for(const id of ['frontier_emblem','woodland_emblem','volcanic_emblem','glacial_emblem','laboratory_emblem']){
    const recipe=FORGE[id];
    assert.ok(EQUIPMENT[id]);
    for(const mat of Object.keys(recipe.materials)){
      assert.ok(Object.values(MAPS).some(map=>!map.boss&&map.species.some(kind=>MONSTERS[kind].material===mat)), mat);
    }
  }
});

test('a returning character keeps its earned insignia and refinement and gets only its chosen build benefit',()=>{
  const save=createGame(13),c=save.characters[0];
  c.equipment='volcanic_emblem'; c.refine=3;
  save.inventory.equipment.glacial_emblem=2;
  const {state}=decodeSave(encodeSave(save)), player=state.characters[0];
  assert.equal(player.equipment,'volcanic_emblem');
  assert.equal(player.refine,3);
  assert.equal(state.inventory.equipment.glacial_emblem,2);
  assert.equal(stats(player).insigniaPhysicalFactor,1.12);
  assert.equal(stats(player).insigniaBasicFactor,1);
  const ordinary=stats({...player,equipment:'training'});
  assert.equal(stats(player).magicDamageMultiplier,ordinary.magicDamageMultiplier);
  assert.equal(stats({...player,equipment:'woodland_emblem'}).insigniaBasicFactor,1.08);
  assert.ok(Math.abs(stats({...player,equipment:'laboratory_emblem'}).magicDamageMultiplier-ordinary.magicDamageMultiplier-.12)<1e-9);
  const onField=stats({...player,equipment:'glacial_emblem',mapId:'meadow'});
  const inCamp=stats({...player,equipment:'glacial_emblem'});
  assert.ok(Math.abs(onField.hpRegen/inCamp.hpRegen-1.20)<1e-9);
  assert.ok(Math.abs(onField.regen/inCamp.regen-1.15)<1e-9);
});

test('an unaffordable starter craft changes neither gear, Zeny nor materials',()=>{
  const s=createGame(),item='frontier_emblem';
  const recipe=FORGE[item];
  Object.assign(s.inventory.materials,recipe.materials);
  s.inventory.zeny=recipe.zeny-1;
  const before=structuredClone(s.inventory);
  assert.match(command(s,{type:'forge',item}),/required/);
  assert.deepEqual(s.inventory,before);
  s.inventory.zeny++;
  assert.equal(command(s,{type:'forge',item}),null);
  assert.equal(s.inventory.zeny,0);
  assert.equal(s.inventory.equipment[item],1);
  assert.deepEqual(Object.values(s.inventory.materials),[0,0,0]);
});
