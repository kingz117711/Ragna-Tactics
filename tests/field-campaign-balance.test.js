import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,MONSTERS,monsterMaxHp,monsterAtk,baselineMonsterAtk,ordinaryFieldDurability,encounterNumberUnit} from '../src/data.js';
import {createGame} from '../src/sim.js';
import {encodeSave,decodeSave} from '../src/persistence.js';
import {FIELD_ROUTE_BALANCE,fieldRouteBalance,fieldVariantFloor} from '../src/field-route-balance.js';
import {COMBAT_TUNING_ROWS} from '../src/combat-tuning-rows.js';

const regular=m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&!MONSTERS[m.kind]?.mvp;
test('the campaign baseline covers every ordinary species; tuned rows layer on it without replacing bosses',()=>{
 const state=createGame(131), fields=Object.keys(MAPS).filter(id=>!MAPS[id].boss);
 assert.equal(fields.length,77);
 assert.deepEqual(new Set(Object.keys(FIELD_ROUTE_BALANCE)),new Set(fields));
 let pairs=0;
 for(const id of fields){
  const species=[...new Set(state.maps[id].monsters.filter(regular).map(m=>m.kind))];
  assert.deepEqual(new Set(Object.keys(FIELD_ROUTE_BALANCE[id])),new Set(species));
  if(COMBAT_TUNING_ROWS[id])assert.deepEqual(new Set(Object.keys(COMBAT_TUNING_ROWS[id])),new Set(species));
  assert.equal(species.length,3,id);pairs+=species.length;
  for(const m of state.maps[id].monsters){
    if(regular(m)){
      assert.ok(Number.isSafeInteger(monsterMaxHp(m))&&monsterMaxHp(m)>0,id);
      assert.ok(Number.isSafeInteger(monsterAtk(m))&&monsterAtk(m)>0,id);
      const [hp,atk]=COMBAT_TUNING_ROWS[id]?.[m.kind]??fieldRouteBalance(m);
      assert.deepEqual([monsterMaxHp(m),baselineMonsterAtk(m)],[Math.round(hp*encounterNumberUnit(m)*ordinaryFieldDurability(m)),atk],id);
      assert.equal(m.hp,monsterMaxHp(m),id);
    }else assert.equal(fieldRouteBalance(m),null,id);
  }
 }
 assert.equal(pairs,231);
 for(const id of Object.keys(MAPS).filter(id=>MAPS[id].boss)) for(const m of state.maps[id].monsters) assert.equal(fieldRouteBalance(m),null,id);
});
test('full, wounded and respawning rows survive a save cycle in all 77 fields',()=>{
 const s=createGame(211), snapshots=[];
 for(const id of Object.keys(FIELD_ROUTE_BALANCE)){
  const [full,injured,down]=s.maps[id].monsters.filter(regular);
  injured.hp=monsterMaxHp(injured)*.3675;
  down.hp=0;down.respawn=3.75;
  snapshots.push(full,injured,down);
 }
 const initial=encodeSave(s,14400000);
 const loaded=decodeSave(initial,14400000).state;
 const verify=cur=>{for(const a of snapshots){
   const m=cur.maps[a.mapId].monsters.find(row=>row.id===a.id);
   assert.ok(Math.abs(a.hp-m.hp)<1e-7,a.mapId);
   assert.equal(m.respawn,a.respawn,a.mapId);
  }
  assert.deepEqual(cur.inventory,s.inventory);
 };
 verify(loaded);
 verify(decodeSave(encodeSave(loaded,14500000),14500000).state);
});

test('elite and roaming mini floors preserve encounter roles without applying to field MVPs or dedicated bosses',()=>{
 const s=createGame(71); let protectedCount=0;
 for(const [id,field] of Object.entries(s.maps))for(const m of field.monsters){
  const floor=fieldVariantFloor(m);
  if(m.isFieldMvp||MAPS[id].boss){assert.equal(floor,null,id);continue;}
  if(floor&&!MONSTERS[m.kind]?.mvp){
   assert.ok(m.isElite||m.isMiniBoss,id);
   assert.ok(monsterMaxHp(m)>=floor[0]&&baselineMonsterAtk(m)>=floor[1],id);
   if(COMBAT_TUNING_ROWS[id]){
    const peers=field.monsters.filter(v=>regular(v)&&(m.isMiniBoss||v.kind===m.kind));
    for(const peer of peers){
     assert.ok(monsterMaxHp(m)>monsterMaxHp(peer),`${id}: ${m.kind} health`);
     assert.ok(monsterAtk(m)>monsterAtk(peer),`${id}: ${m.kind} attack`);
    }
   }
   assert.equal(m.hp,monsterMaxHp(m),id);protectedCount++;
  }
 }
 assert.ok(protectedCount>45);
});
