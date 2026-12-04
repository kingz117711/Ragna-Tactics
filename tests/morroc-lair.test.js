import {test} from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,STEP} from '../src/data.js';
import {NATIVE_WORLD_EXPANSION} from '../src/native-world-scale.js';
import {createGame,command,advance,tick,stats,settleOffline} from '../src/sim.js';
import {onFloor,clearFloorLine,snapToFloor} from '../src/dungeon-navigation.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

test('native Phreeoni arena keeps the original boss, retinue and encounter lifecycle',()=>{
 const id='lair', m=MAPS[id], s=createGame(1807), ids=['c1','c2'];
 assert.equal(m.importedSource,'moc_fild17');
 assert.equal(m.monster,'phreeoni');
 assert.deepEqual(m.retinue,['sandman','anacondaq']);
 assert.deepEqual(m.zones.map(z=>z.kind),['sandman','anacondaq','sandman']);
 assert.equal(m.bossSpawn,undefined,'keep the dedicated Phreeoni encounter');
 assert.equal(m.count,5);
 for(const c of s.characters) {
  c.level=75;c.job='knight';c.attributes={str:45,vit:45};
  c.hp=stats(c).hp;c.sp=stats(c).sp;
 }
 assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
 const field=s.maps[id],boss=field.monsters.find(e=>e.kind==='phreeoni');
 assert.deepEqual({x:boss.x,y:boss.y},snapToFloor(id,{x:0,y:0}));
 assert.ok(Math.hypot(boss.x,boss.y)<0.35*(NATIVE_WORLD_EXPANSION[id]??1));
 assert.ok(field.monsters.every(e=>onFloor(id,e)));
 assert.ok(clearFloorLine(id,m.deploy,boss),'open center leaves a dodge lane');
 for(let i=0;i<Math.ceil(8.5/STEP);i++){
  tick(s,STEP,{effects:false});
  assert.ok(s.characters.every(c=>onFloor(id,c)));
 }
 assert.ok(field.telegraph?.markedId,'the classic gather telegraph still opens the fight');
 const decoded=decodeSave(encodeSave(s)).state;
 assert.ok(decoded.maps[id].telegraph,'the saved telegraph is still valid');
 settleOffline(decoded,120);
 assert.ok(decoded.characters.every(c=>c.mapId===null),'dedicated arena does not auto-farm offline');
 boss.hp=1;
 assert.equal(command(s,{type:'focus',ids,targetId:boss.id}),null);
 advance(s,20);
 assert.ok(field.bossDefeated,'the party can defeat the boss on the native floor');
 assert.equal(command(s,{type:'retreat',ids}),null);
 advance(s,3);
 assert.ok(s.characters.every(c=>c.mapId===null));
 assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
 assert.equal(s.maps[id].bossDefeated,true,'returning early does not bypass the respawn timer');
});
