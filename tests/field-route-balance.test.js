import test from 'node:test';
import assert from 'node:assert/strict';
import { baselineMonsterAtk, monsterAtk, monsterMaxHp, monsterHitDamage, encounterNumberUnit } from '../src/data.js';
import { fieldRouteBalance, FIELD_ROUTE_BALANCE } from '../src/field-route-balance.js';
import { COMBAT_TUNING_ROWS } from '../src/combat-tuning-rows.js';
import { createGame } from '../src/sim.js';
import { encodeSave, decodeSave } from '../src/persistence.js';

const regular=m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp;
const same=(s,m)=>s.maps[m.mapId].monsters.find(row=>row.id===m.id);
test('successive floors raise the ordinary encounter budget without changing Byalan or using one species multiplier',()=>{
 const s=createGame(71);
 for(const [mapId, table] of Object.entries(FIELD_ROUTE_BALANCE).filter(([id])=>id.startsWith('ant-hell'))){
   const field=s.maps[mapId].monsters.filter(regular);
   assert.deepEqual(new Set(field.map(m=>m.kind)),new Set(Object.keys(table)));
   for(const m of field){
     const [hp,atkBasis]=COMBAT_TUNING_ROWS[mapId]?.[m.kind]??table[m.kind];
     assert.equal(monsterMaxHp(m),Math.round(hp*encounterNumberUnit(m)));
     assert.equal(m.hp,monsterMaxHp(m));
     assert.equal(baselineMonsterAtk(m),atkBasis);
     const atk=monsterAtk(m);
     assert.ok(monsterHitDamage(m,atk,65)<monsterHitDamage(m,atk,45));
   }
 }
 const ranges=['byalan-dungeon','ant-hell','ant-hell-2f','ant-hell-hive'].map(id=>s.maps[id].monsters.filter(regular).map(monsterMaxHp));
 for(let i=1;i<ranges.length;i++) assert.ok(Math.min(...ranges[i])>=Math.max(...ranges[i-1]));
 assert.deepEqual([...new Set(ranges[0])].sort((a,b)=>a-b),[2267,2344,2525]);
 for(const map of Object.values(s.maps)) for(const m of map.monsters)
   if(!regular(m)||!Object.hasOwn(FIELD_ROUTE_BALANCE,m.mapId)) assert.equal(fieldRouteBalance(m),null);
 for(const mapId of [null, undefined,'__proto__','constructor']) assert.equal(fieldRouteBalance({mapId,kind:'andre'}),null);
});
test('full, wounded and dead field mobs keep their state on repeated saves and reloads',()=>{
 const s=createGame(92);
 for(const mapId of Object.keys(FIELD_ROUTE_BALANCE)){
   const [,wounded,dead]=s.maps[mapId].monsters.filter(regular);
   wounded.hp=monsterMaxHp(wounded)*.37;
   dead.hp=0; dead.respawn=3.75;
 }
 let out=decodeSave(encodeSave(s,1),1).state;
 out=decodeSave(encodeSave(out,2),2).state;
 for(const mapId of Object.keys(FIELD_ROUTE_BALANCE)) for(const expected of s.maps[mapId].monsters){
   const actual=same(out,expected);
   assert.equal(actual.respawn,expected.respawn);
   assert.ok(Math.abs(actual.hp-expected.hp)<1e-8,expected.kind);
 }
 assert.deepEqual(out.inventory,s.inventory);
});
