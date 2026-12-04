import assert from 'node:assert/strict';
import {test} from 'node:test';
import {MAPS,STEP} from '../src/data.js';
import {FIELD_MVP_ENCOUNTERS} from '../src/field-mvp.js';
import {createGame,command,tick,advance,stats,settleOffline,populateFieldMvps} from '../src/sim.js';
import {onFloor} from '../src/dungeon-navigation.js';
import {encodeSave,decodeSave} from '../src/persistence.js';

test('Eremes keeps his on-floor containment dais, retinue, interrupt and reset',()=>{
 const id='biolabs-3f', map=MAPS[id], ids=['c1','c2'],s=createGame(1807);
 assert.equal(map.importedSource,'lhz_dun03');
 assert.equal(map.boss,true);
 assert.deepEqual(map.retinue,['seyren','kathryne']);
 assert.deepEqual([map.bossSpawn.x,map.bossSpawn.y],[map.zones.at(-1).x,map.zones.at(-1).y]);
 for(const c of s.characters){
  c.level=150;c.job='knight';c.attributes={str:70,vit:90};
  c.hp=stats(c).hp;c.sp=stats(c).sp;
 }
 assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
 const runtime=s.maps[id],boss=runtime.monsters.find(m=>m.kind===map.monster);
 assert.ok(onFloor(id,boss));
 assert.ok(Math.hypot(boss.x-map.bossSpawn.x,boss.y-map.bossSpawn.y)<.1);
 assert.equal(command(s,{type:'hold',ids}),null);
 for(let i=0;i<Math.ceil(9/STEP)&&!runtime.telegraph;i++){
  tick(s,STEP,{effects:true});
  assert.ok(s.characters.every(c=>onFloor(id,c)));
 }
 assert.equal(runtime.telegraph?.radius,4);
 boss.statuses.stun={remaining:1};
 tick(s,STEP,{effects:true});
 assert.equal(runtime.telegraph,null);
 delete boss.statuses.stun;
 const offline=decodeSave(encodeSave(s)).state;
 settleOffline(offline,180);
 assert.ok(offline.characters.every(c=>c.mapId===null));
 boss.hp=1;
 assert.equal(command(s,{type:'focus',ids,targetId:boss.id}),null);
 advance(s,70);
 assert.ok(runtime.bossDefeated);
 assert.equal(command(s,{type:'retreat',ids}),null);
 advance(s,4);
 assert.ok(s.characters.every(c=>c.mapId===null));
 assert.equal(command(s,{type:'deploy',ids,mapId:id}),null);
 assert.equal(s.maps[id].bossDefeated,true,'returning early does not bypass the respawn timer');
});

for(const [name,id] of [['gloomUnderNight','rachel-inner']]){
 test(name+' remains gated with a valid native summon location',()=>{
  const map=MAPS[id],s=createGame(42);
  assert.equal(FIELD_MVP_ENCOUNTERS[name].mapId,id);
  assert.deepEqual(populateFieldMvps(s,map),[]);
  const [m]=populateFieldMvps(s,map,{enabled:[name]});
  assert.equal(m.kind,FIELD_MVP_ENCOUNTERS[name].kind);
  assert.ok(onFloor(id,m));
  assert.equal(m.mvpParticipants.length,0);
 });
}
