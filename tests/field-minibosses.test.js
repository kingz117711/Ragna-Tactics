import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {FIELD_MINIBOSS_REPLACEMENTS} from '../src/field-minibosses.js';
import {MAPS, MONSTERS, monsterMaxHp, validAutoTarget} from '../src/data.js';
import {createGame, command, advance, settleOffline, stats} from '../src/sim.js';
import {encodeSave, decodeSave} from '../src/persistence.js';

const index=JSON.parse(readFileSync('public/assets/index.json'));
const dungeon=JSON.parse(readFileSync('public/assets/dungeon-mobs/catalog.json'));

test('all five replacement fields have distinct named minibosses with available art',()=>{
  const s=createGame();
  for (const [mapId,r] of Object.entries(FIELD_MINIBOSS_REPLACEMENTS)) {
    assert.equal(MAPS[mapId].miniBoss,r.kind);
    const minis=s.maps[mapId].monsters.filter(m=>m.isMiniBoss);
    assert.equal(minis.length,1,mapId); assert.equal(minis[0].kind,r.kind);
    assert.notEqual(r.kind,r.previous); assert.ok(MONSTERS[r.kind].miniBoss);
    assert.equal(MONSTERS[r.kind].material,MONSTERS[r.previous].material,`${mapId} legacy trophy remains farmable`);
    assert.ok(index.monsters[r.monster.sprite]||dungeon[r.monster.sprite],r.kind);
    assert.ok(validAutoTarget(r.kind));
    assert.ok(!s.maps[mapId].monsters.some(m=>m.kind===r.previous));
  }
});

test('legacy replacement migrates living/dead minibosses once without consuming saved tokens or hunts',()=>{
  const s=createGame(), entries=Object.entries(FIELD_MINIBOSS_REPLACEMENTS);
  // `sunken-captain` also hosts the Drake field MVP encounter, and the legacy row
  // for that map records `drake` as the previous species. Be explicit about which
  // instance this test is mutating rather than relying on "the only one of kind".
  const miniOf=mapId=>s.maps[mapId].monsters.find(m=>m.isMiniBoss);
  delete s.fieldMinibossVersion;
  s.inventory.minibossTokens=Object.fromEntries(entries.map(([id],i)=>[id,i+1]));
  // Derived from the table, not hardcoded, so retiring or adding a variant does
  // not break this test. A forest-ridge token/milestone deliberately survives
  // even though that field no longer places a miniboss.
  s.inventory.minibossTokens['forest-ridge']=9;
  s.milestones.miniBossMaps=Object.fromEntries(entries.map(([id])=>[id,3]));
  s.milestones.miniBossMaps['forest-ridge']=3;
  s.milestones.miniBossKills=3*entries.length+3;
  const ref={};
  for (const [i,[mapId,r]] of entries.entries()) {
    const m=miniOf(mapId);
    m.kind=r.previous; m.hp=i===1?0:MONSTERS[r.previous].hp*.4; m.respawn=i===1?12:0;
    m.rewarded=i===1; m.targetId='c1';m.contributors={c1:1};m.statuses={burning:{remaining:2,potency:1,sourceId:'c1'}};
    ref[mapId]={id:m.id,x:m.x,y:m.y};
  }
  const [mapId,r]=entries[0], c=s.characters[0],m=miniOf(mapId);
  assert.equal(command(s,{type:'deploy',ids:['c1'],mapId}),null);
  c.order='focus'; c.targetId=m.id; c.cast={remaining:1,total:2,targetId:m.id,skill:'Attack'};
  c.autoBattle.target=r.previous;
  const loaded=decodeSave(encodeSave(s)).state;
  assert.equal(loaded.fieldMinibossVersion,1);
  assert.deepEqual(loaded.inventory.minibossTokens,s.inventory.minibossTokens);
  assert.deepEqual(loaded.milestones.miniBossMaps,s.milestones.miniBossMaps);
  assert.equal(loaded.milestones.miniBossKills,3*entries.length+3);
  assert.equal(loaded.inventory.minibossTokens['forest-ridge'],9,'retired field keeps its earned tokens');
  assert.equal(loaded.milestones.miniBossMaps['forest-ridge'],3,'and its earned milestone');
  assert.equal(loaded.characters[0].targetId,null);assert.equal(loaded.characters[0].order,'farm');assert.equal(loaded.characters[0].cast,null);
  assert.equal(loaded.characters[0].autoBattle.target,r.kind);
  for (const [i,[id,rep]] of entries.entries()) {
    const got=loaded.maps[id].monsters.find(e=>e.id===ref[id].id);
    assert.equal(got.kind,rep.kind); assert.equal(got.x,ref[id].x); assert.equal(got.y,ref[id].y);
    assert.equal(got.targetId,null);assert.deepEqual(got.statuses,{});assert.equal(got.contributors,undefined);
    if (i===1) {assert.equal(got.hp,0);assert.equal(got.respawn,12);assert.equal(got.rewarded,true);}
    else assert.ok(Math.abs(got.hp/monsterMaxHp(got)-.4)<1e-10,id);
  }
  assert.deepEqual(decodeSave(encodeSave(loaded)).state,loaded);
  loaded.fieldMinibossVersion=2;assert.throws(()=>decodeSave(encodeSave(loaded)),/invalid/);
});

test('replacement kills award the same map token and milestone live and offline',()=>{
  for (const [mapId,r] of Object.entries(FIELD_MINIBOSS_REPLACEMENTS)) {
    const s=createGame(), c=s.characters[0];
    c.level=150;c.hp=stats(c).hp;c.tactics.autoSkill=false;
    assert.equal(command(s,{type:'deploy',ids:['c1'],mapId}),null);
    const mini=s.maps[mapId].monsters.find(m=>m.isMiniBoss);
    Object.assign(mini,{x:c.x,y:c.y,hp:1,timer:100});s.maps[mapId].monsters=[mini];
    const offline=structuredClone(s);
    advance(s,5,{effects:false});settleOffline(offline,5);
    assert.equal(mini.kind,r.kind);assert.equal(s.inventory.minibossTokens[mapId],1,mapId);
    assert.equal(s.milestones.miniBossMaps[mapId],1);assert.equal(s.milestones.miniBossKills,1);
    assert.equal(s.inventory.materials[MONSTERS[r.previous].material],1);
    assert.deepEqual(offline.inventory.minibossTokens,s.inventory.minibossTokens);
    assert.deepEqual(offline.milestones.miniBossMaps,s.milestones.miniBossMaps);
  }
});
