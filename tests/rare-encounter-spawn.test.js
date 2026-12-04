import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS, STEP, monsterMaxHp} from '../src/data.js';
import {onFloor,planManualRoute,snapToFloor} from '../src/dungeon-navigation.js';
import {createGame,populateField,random,tick} from '../src/sim.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

const types=['isElite','isMiniBoss'];
const sample=['meadow','labyrinth-2f','sunken-captain','thor-volcano'];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const coord=({x,y})=>({x,y});

function safe(map,m,verifyRoute=false) {
  const label=map.id+' '+m.kind,point=coord(m);
  assert.ok(onFloor(map.id,point),label);
  for(const portal of [map.deploy,map.camp,map.worldGate])if(portal)assert.ok(dist(portal,point)>=5,label);
  if(verifyRoute){
    const entry=snapToFloor(map.id,map.deploy);
    assert.ok(planManualRoute(map.id,entry,point),label+' outward');
    assert.ok(planManualRoute(map.id,point,entry),label+' return');
  }
}

test('initial rare spawns cover each destination safely, vary by seed and keep seeded layouts repeatable',()=>{
  const seeds=[1,84,885,6341,712711,923841];
  const runs=seeds.map(seed=>createGame(seed));
  const repeated=createGame(seeds[0]);
  assert.deepEqual(repeated.maps,runs[0].maps);
  for(const map of Object.values(MAPS)){
    if(map.boss)continue;
    for(const flag of types){
      const copies=runs.map(s=>s.maps[map.id].monsters.filter(m=>m[flag]));
      const expected=flag==='isMiniBoss'?+(!!map.miniBoss&&map.count>=4):+(map.count>=6);
      assert.ok(copies.every(list=>list.length===expected),map.id+' '+flag);
      if(!expected)continue;
      for(const [i,[m]] of copies.entries())safe(map,m,i<3&&sample.includes(map.id));
      assert.ok(new Set(copies.map(([m])=>m.x+','+m.y)).size>=3,map.id+' '+flag);
      assert.ok(copies.every(([m])=>m.kind===copies[0][0].kind),map.id+' '+flag);
    }
  }
});

test('respawn moves minibosses and elite outcomes, retaining species, original pack anchors and RNG draws',()=>{
  for(const id of sample){
    const map=MAPS[id];
    const s=createGame(188);
    const field=s.maps[id];
    const idleMaps=new Set(Object.keys(s.maps).filter(key=>key!==id));
    for(const flag of types){
      const m=field.monsters.find(m=>m[flag]);
      assert.ok(m,id+' '+flag);
      const kind=m.kind,anchor={...m.spawnHome};
      const starts=new Set();
      for(let i=0;i<5;i++){
        let seed=500*i+50;
        if(flag==='isElite'){
          while((random({seed})*9973)%1>=.16)seed++;
        }
        s.seed=seed;
        const baseline={seed};
        random(baseline);random(baseline);
        const before=coord(m);
        m.hp=0;m.respawn=STEP;
        tick(s,STEP,{offline:true,idleMaps});
        assert.equal(s.seed,baseline.seed,id+' consumed different RNG draws');
        assert.equal(m.kind,kind);assert.ok(m[flag]);
        assert.deepEqual(m.spawnHome,anchor);
        assert.equal(m.hp,monsterMaxHp(m));
        assert.notDeepEqual(coord(m),before,id+' moved on respawn');
        assert.deepEqual(m.home,coord(m));
        safe(map,m,i===0);
        starts.add(m.x+','+m.y);
      }
      assert.ok(starts.size>=3,id);
    }
    const m=field.monsters.find(m=>m.isElite);
    let seed=1;
    while((random({seed})*9973)%1<.16)seed++;
    s.seed=seed;
    const legacyRng={seed},a=random(legacyRng),b=random(legacyRng),old=m.spawnHome;
    const next=snapToFloor(id,{x:old.x+(a-.5)*3,y:old.y+(b-.5)*3});
    m.hp=0;m.respawn=STEP;
    tick(s,STEP,{offline:true,idleMaps});
    assert.ok(!m.isElite);assert.deepEqual(coord(m),coord(next));
  }
});

test('existing living rare positions, health and anchors survive reload',()=>{
  const s=createGame(108);
  const map=MAPS['sunken-captain'];
  const legacy=snapToFloor(map.id,map.zones.at(-1));
  for(const m of s.maps[map.id].monsters.filter(m=>m.isElite||m.isMiniBoss)){
    Object.assign(m,coord(legacy),{home:coord(legacy),spawnHome:coord(legacy),hp:2});
  }
  const restored=decodeSave(encodeSave(s)).state;
  for(const m of restored.maps[map.id].monsters.filter(m=>m.isElite||m.isMiniBoss)){
    assert.deepEqual(coord(m),coord(legacy));
    assert.deepEqual(m.home,coord(legacy));
    assert.deepEqual(m.spawnHome,coord(legacy));
    assert.equal(m.hp,2);
  }
});

test('isolated field initialization leaves global RNG and dedicated bosses alone',()=>{
  const s=createGame(43);
  const map=MAPS.arena;
  const expected=structuredClone(s.maps.arena);
  const seed=s.seed;
  const id=Number(expected.monsters[0].id.slice(1));
  s.nextId=id;
  populateField(s,map);
  assert.equal(s.seed,seed);
  assert.deepEqual(s.maps.arena,expected);
});
