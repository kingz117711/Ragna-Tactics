import test from 'node:test';
import assert from 'node:assert/strict';
import {FORGE,GEAR_SHOP,GEAR_ITEMS,reservedGear,MONSTERS,MAPS,STEP,monsterMaxHp} from '../src/data.js';
import {advance,command,createGame,stats,tick} from '../src/sim.js';
import {onFloor,planManualRoute} from '../src/dungeon-navigation.js';
import {currentMapIntel,currentMapIntelMarkup} from '../src/current-map-intel.js';
import {FIELD_MVP_GEAR_POOLS,fieldGearResidents,fieldGearTier,fieldSpeciesGearPool,regionalGearPool,miniGearFor} from '../src/field-loot-policy.js';
import {armoryLootItem,armoryLootPool,armoryDraw} from '../src/armory.js';
import {codexIndexPage} from '../src/codex-index.js';
import {decodeSave,encodeSave} from '../src/persistence.js';

function indexedItem(id,options){
 const first=codexIndexPage(id,'items',0,options);
 for(let page=0;page<first.pages;page++){
  const result=page===0?first:codexIndexPage(id,'items',page,options);
  const match=result.entries.find(entry=>entry.id===id);
  if(match)return match;
 }
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test('Payon gets 56 walkable ordinary enemies, without moving or duplicating existing saved monsters',()=>{
  const s=createGame(41),old=structuredClone(s),id='forest',field=old.maps[id],entry=MAPS[id].deploy;
  field.monsters=field.monsters.filter(m=>!m.areaMob);
  assert.equal(field.monsters.length,28);
  const saved=decodeSave(encodeSave(old)).state;
  assert.equal(saved.maps[id].monsters.length,84);
  assert.deepEqual(saved.maps[id].monsters.slice(0,28),field.monsters);
  const added=saved.maps[id].monsters.filter(m=>m.areaMob);
  assert.equal(added.length,56);
  for(const m of added){
    assert.ok(!m.isElite&&!m.isMiniBoss&&distance(m,entry)>=26);
    assert.ok(onFloor(id,m)&&planManualRoute(id,entry,m));
  }
  assert.deepEqual(decodeSave(encodeSave(saved)).state.maps[id].monsters,saved.maps[id].monsters);
});

test('a Payon elite retains its cooldown through save, then reappears across walkable map quadrants',()=>{
  let s=createGame(66);
  const id='forest', map=MAPS[id], entry=map.deploy;
  const elite=s.maps[id].monsters.find(m=>m.isElite);
  let c=s.characters[0];
  Object.assign(c,{job:'swordsman',level:150,jobLevel:50,skills:{bash:10}});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:id}),null);
  Object.assign(c,{order:'hold',attackTimer:80,hp:stats(c).hp,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
  Object.assign(elite,{x:c.x,y:c.y,hp:1,timer:80,statuses:{poison:{remaining:3,potency:30,sourceId:c.id}}});
  tick(s,STEP);
  assert.equal(elite.rewarded,true);
  assert.ok(elite.respawn>=60&&elite.respawn<=90);
  s=decodeSave(encodeSave(s)).state;
  const field=s.maps[id],mobile=field.monsters.find(m=>m.id===elite.id);
  assert.equal(mobile.respawn,elite.respawn);
  const options={offline:true,effects:false,idleMaps:new Set(Object.keys(MAPS).filter(x=>x!==id))};
  advance(s,mobile.respawn-.15,options);
  assert.ok(mobile.hp<=0);
  advance(s,.3,options);
  assert.ok(mobile.hp>0);
  const quadrants=new Set();
  for(let i=0;i<24;i++){
    const former=mobile.spawnHome;
    Object.assign(mobile,{hp:0,respawn:0,rewarded:true});
    tick(s,STEP,options);
    assert.equal(field.monsters.filter(m=>m.isElite).length,1);
    assert.ok(mobile.isElite&&mobile.hp===monsterMaxHp(mobile));
    assert.ok(distance(former,mobile.spawnHome)>=16);
    assert.ok(distance(entry,mobile.spawnHome)>=18);
    assert.ok(onFloor(id,mobile)&&planManualRoute(id,entry,mobile));
    quadrants.add([Math.sign(mobile.x),Math.sign(mobile.y)].join(','));
  }
  assert.ok(quadrants.size>=3);
});

test('each ordinary Prontera species has a capped, repeatable pool and Map Data uses those exact drops',()=>{
  const map='meadow',s=createGame(1),tier=10;
  const intel=currentMapIntel(map,s.maps[map],{armory:true});
  for(const row of intel.mobs.filter(x=>x.kind==='normal')){
    const pool=fieldSpeciesGearPool(map,row.id,{armory:true});
    assert.ok(pool.length>=2&&pool.length<=3);
    assert.deepEqual(row.loot,[{title:'Field equipment',note:'Random from this monster’s pool, regardless of your roster.',items:pool,keys:[row.key]}]);
    const key=Array.from({length:1000},(_,i)=>row.id+i).find(k=>armoryDraw(k+':chance')<.012);
    assert.ok(key);
    const a=armoryLootItem({tier,rank:'normal',key,fieldPool:pool,compatible:()=>false,owned:()=>new Set(pool)});
    const b=armoryLootItem({tier,rank:'normal',key,fieldPool:pool,compatible:()=>true,owned:()=>new Set()});
    assert.ok(pool.includes(a));assert.equal(a,b);
  }
  assert.match(currentMapIntelMarkup(map,s.maps[map],{armory:true}),/regardless of your roster/);
  assert.doesNotMatch(currentMapIntelMarkup(map,s.maps[map],{armory:true}),/Relic drops|Items depend/);
  assert.ok(!FORGE.guard&&!FORGE.iron);
  assert.ok(!codexIndexPage('Guard insignia','items').entries.some(x=>x.id==='guard'));
});

test('actual monster deaths cannot grant a starter relic but do grant per-species armory drops',()=>{
  const s=createGame(77),id='meadow',[c]=s.characters,field=s.maps[id],m=field.monsters.find(m=>m.kind==='poring'&&!m.isElite);
  Object.assign(c,{level:150,jobLevel:50,job:'swordsman',skills:{bash:5}});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:id}),null);
  Object.assign(c,{order:'hold',attackTimer:999,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
  field.monsters=[m];
  const options={effects:true,idleMaps:new Set(Object.keys(MAPS).filter(x=>x!==id))};
  for(let i=0;i<550;i++){
    Object.assign(m,{x:c.x,y:c.y,hp:1,timer:999,rewarded:false,respawn:0,statuses:{poison:{remaining:1,potency:40,sourceId:c.id}}});
    tick(s,STEP,options);assert.equal(m.rewarded,true);
  }
  assert.equal(s.inventory.equipment.iron,undefined);
  assert.equal(s.inventory.equipment.guard,undefined);
  const dropped=s.inventory.gearItems.filter(x=>x.itemId.startsWith('armory_'));
  assert.ok(dropped.length>0);assert.ok(dropped.every(x=>fieldSpeciesGearPool(id,m.kind,{armory:true}).includes(x.itemId)));
});

test('resident monsters show their 2–3 field rewards and any named miniboss specialty',()=>{
  const s=createGame(33);
  for(const options of [{armory:true,forgeGear:true},{armory:true},{}]){
    const shared=new Map();
    const old=new Set(), available=new Set([...GEAR_SHOP.filter(x=>options.armory||!x.startsWith('armory_')),...Object.values(FIELD_MVP_GEAR_POOLS).flat()]);
    for(const [id,map] of Object.entries(MAPS)){
      if(id==='camp')continue;
      const intel=currentMapIntel(id,s.maps[id],options);
      if(map.boss){
        for(const row of intel.mobs)for(const g of row.loot)for(const item of g.items)available.add(item);
        continue;
      }
      for(const kind of fieldGearResidents(map)){
        const row=intel.mobs.filter(m=>m.id===kind&&m.kind!=='fieldMvp');
        assert.ok(row.length,[id,kind]);
        const pool=fieldSpeciesGearPool(id,kind,options), key=fieldGearTier(id,kind)+':'+kind;
        const label=id+' '+kind;
        assert.ok(pool.length===2||pool.length===3,label);
        assert.equal(new Set(pool).size,pool.length,label);
        assert.deepEqual(pool,shared.get(key)??pool,label);
        shared.set(key,pool);
        for(const m of row){
          const specialty=options.armory&&m.kind==='miniboss'&&miniGearFor(id,kind);
          assert.deepEqual(m.loot.flatMap(x=>x.items),specialty?[...pool,specialty]:pool,label);
          if(specialty)assert.equal(GEAR_ITEMS[specialty].hunt,'Miniboss',label);
        }
        const place=`Drop: ${MONSTERS[kind].name} (${map.name})`;
        for(const item of pool){
          available.add(item);
          const entry=indexedItem(item,{armory:!!options.armory,forge:!!options.forgeGear});
          assert.ok(entry?.sources.includes(place),label+' '+item);
        }
        for(const item of [...regionalGearPool(id),...(MONSTERS[kind].gearDrop?.pool??[])])old.add(item);
      }
    }
    assert.deepEqual([...old].filter(id=>!available.has(id)&&!reservedGear(id)),[],'All ordinary legacy equipment retains a source');
    if(options.armory)for(const tier of new Set([...shared.keys()].map(k=>+k.split(':')[0]))){
      for(const item of armoryLootPool(tier,options)){
        const entry=indexedItem(item,{armory:true,forge:!!options.forgeGear});
        assert.ok(entry?.sources.length,item);
      }
    }
  }
});

test('real elite and miniboss kills with old extra monster drops cannot bypass the shortlist',()=>{
  const s=createGame(31),id='pyramid-crypt', [c]=s.characters, field=s.maps[id];
  const [elite,mini]=[field.monsters.find(x=>x.isElite),field.monsters.find(x=>x.isMiniBoss)];
  assert.ok(MONSTERS[elite?.kind]?.gearDrop&&MONSTERS[mini?.kind]?.gearDrop);
  Object.assign(c,{level:150,jobLevel:50,job:'swordsman'});
  assert.equal(command(s,{type:'deploy',ids:[c.id],mapId:id}),null);
  Object.assign(c,{order:'hold',attackTimer:999,autoBattle:{...c.autoBattle,enabled:false},tactics:{...c.tactics,autoSkill:false}});
  const options={effects:true,idleMaps:new Set(Object.keys(MAPS).filter(x=>x!==id))};
  for(const m of [elite,mini]){
    const start=s.inventory.gearItems.length;
    field.monsters=[m];
    for(let i=0;i<260;i++){
      Object.assign(m,{x:c.x,y:c.y,hp:1,timer:999,rewarded:false,respawn:0,statuses:{poison:{remaining:1,potency:40,sourceId:c.id}}});
      tick(s,STEP,options);
      assert.equal(m.rewarded,true);
    }
    const dropped=s.inventory.gearItems.slice(start);
    assert.ok(dropped.length>=4,m.kind);
    const allowed=fieldSpeciesGearPool(id,m.kind,{armory:true});
    const specialty=m.isMiniBoss&&miniGearFor(id,m.kind);
    assert.ok(dropped.every(x=>allowed.includes(x.itemId)||(specialty&&x.itemId===specialty)),m.kind);
    if(specialty)assert.ok(dropped.some(x=>x.itemId===specialty),'the miniboss can award its advertised specialty');
  }
});
