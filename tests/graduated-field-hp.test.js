import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,MONSTERS,monsterLevel,monsterMaxHp,ordinaryFieldDurability} from '../src/data.js';
import {createGame} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

const ordinary=m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&!MONSTERS[m.kind]?.mvp&&!MAPS[m.mapId].boss;

test('onboarding HP stays the same and ordinary field durability graduates without gear input',()=>{
 const s=createGame(112), byLevel=new Map();
 for(const map of Object.values(s.maps)) for(const m of map.monsters){
   const ratio=ordinaryFieldDurability(m),hp=monsterMaxHp(m);
   if(!ordinary(m)){
     assert.equal(ratio,1,m.mapId+'/'+m.kind);continue;
   }
   assert.equal(m.hp,hp);
   const lv=monsterLevel(m);
   assert.equal(ordinaryFieldDurability({...m,gear:{enchanted:true},partySize:5}),ratio);
   if(['biolabs-arcane','clock-tower'].includes(m.mapId)){assert.equal(ratio,1,m.kind);continue;}
   if(lv<=50)assert.equal(ratio,1);
   else assert.ok(ratio>1&&ratio<=1.065);
   if(byLevel.has(lv))assert.equal(ratio,byLevel.get(lv));
   byLevel.set(lv,ratio);
 }
 const ratios=[...byLevel].sort(([a],[b])=>a-b).map(([,n])=>n);
 assert.ok(ratios.every((n,i)=>n>=ratios[i-1]||i===0));
 assert.ok(Math.max(...ratios)>=1.058);
});

test('Arcane and Clock Tower keep their original HP while adjacent high-level lanes use the gradual ramp',()=>{
 const {maps}=createGame(112);
 assert.ok(maps['biolabs-arcane'].monsters.filter(ordinary).length>0);
 assert.ok(maps['biolabs-arcane'].monsters.filter(ordinary).every(m=>ordinaryFieldDurability(m)===1));
 assert.ok(maps['clock-tower'].monsters.filter(ordinary).every(m=>ordinaryFieldDurability(m)===1));
 assert.ok(maps['biolabs-crucible'].monsters.filter(ordinary).some(m=>ordinaryFieldDurability(m)>1.05));
});

test('ordinary HP increase does not overtake an actual same-species elite',()=>{
 const s=createGame(112);
 let pairs=0;
 for(const map of Object.values(s.maps)) for(const m of map.monsters){
  if(!m.isElite||MAPS[m.mapId].boss)continue;
  const peer=map.monsters.find(n=>n.kind===m.kind&&ordinary(n));
  if(!peer)continue;
  pairs++;
  assert.ok(monsterMaxHp(m)>monsterMaxHp(peer),m.mapId+'/'+m.kind);
 }
 assert.ok(pairs>=70);
});

test('save reload preserves full, wounded and dead high-level ordinary mobs',()=>{
 const s=createGame(92);
 for(const id of ['magma-dungeon','biolabs-1f','biolabs-crucible']){
  const [,hurt,dead]=s.maps[id].monsters.filter(ordinary);
  hurt.hp=monsterMaxHp(hurt)*.37;
  dead.hp=0;dead.respawn=3.75;
 }
 let r=decodeSave(encodeSave(s,1000),1000).state;
 r=decodeSave(encodeSave(r,2000),2000).state;
 for(const id of ['magma-dungeon','biolabs-1f','biolabs-crucible']) for(const m of s.maps[id].monsters.filter(ordinary)){
  const actual=r.maps[id].monsters.find(n=>n.id===m.id);
  assert.ok(Math.abs(actual.hp-m.hp)<1e-6,id+'/'+m.kind);
  assert.equal(actual.respawn,m.respawn);
 }
 assert.deepEqual(r.inventory,s.inventory);
});
