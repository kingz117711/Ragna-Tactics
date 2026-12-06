import {test} from 'node:test';
import assert from 'node:assert/strict';
import {atlasRouteGuide,atlasRouteSearchText,atlasMonsterRoute} from '../src/atlas-route-guides.js';
import {ATLAS_REGIONS} from '../src/atlas.js';
import {MAPS,MONSTERS,HUNT_RADII} from '../src/data.js';
import {createGame,command,stats,advance} from '../src/sim.js';
import {onFloor,planManualRoute,snapToFloor} from '../src/dungeon-navigation.js';
import {fieldHuntMarkers} from '../src/hunt-zone-markers.js';

const known=['forest','sphinx-hall','pyramid-1f','rachel-sanctuary','forest-bamboo','magma-2f'];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test('route hints are scoped to known reachable-field catalog entries and carry no reward settings',()=>{
 const atlas=new Set(ATLAS_REGIONS.flatMap(entry=>entry.destinations.map(map=>map.id)));
 assert.deepEqual(Object.keys(MAPS).filter(atlasRouteGuide).sort(),known.slice().sort());
 for(const id of known){
   assert.ok(atlas.has(id),id);
   assert.ok(!MAPS[id].boss);
   const guide=atlasRouteGuide(id);
   assert.ok(Object.isFrozen(guide));
   assert.deepEqual(Object.keys(guide),['label','tip','keywords']);
   assert.doesNotMatch(guide.tip,/\b(?:guaranteed|always|best|optimal)\b/i);
 }
 assert.equal(atlasRouteGuide('__proto__'),null);
 assert.equal(atlasRouteSearchText('thanatos-tower'),'');
 assert.match(atlasRouteSearchText('forest-bamboo'),/raccoon leaf/i);
 assert.match(atlasRouteSearchText('forest'),/early xp/i);
 assert.match(atlasRouteSearchText('pyramid-1f'),/skeleton card/i);
 assert.match(atlasRouteSearchText('sphinx-hall'),/fabric/i);
 assert.match(atlasRouteSearchText('rachel-sanctuary'),/wraith/i);
});
test('Smokie route uses its actual material and the existing Elder Hollow marker',()=>{
 const link=atlasMonsterRoute('smokie'), map=MAPS[link.mapId];
 assert.equal(link.material,MONSTERS.smokie.material);
 assert.equal(atlasMonsterRoute('woodie'),null);
 assert.ok(map.species.includes('smokie'));
 assert.ok(map.zones.some(z=>z.kind==='smokie'&&z.label===link.location));
});
test('the named Smokie location is directly reachable and the real filtered farming action earns Raccoon Leaf',()=>{
 const mapId='forest-bamboo', map=MAPS[mapId];
 for(const seed of [41,5095]){
   const state=createGame(seed),c=state.characters[0];
   const itemIdFor={weapon:'sword',armor:'cotton_shirt',garment:'muffler',footwear:'boots'};
   Object.assign(c,{level:8,job:'swordsman',jobLevel:9,attributes:{str:9,vit:5,dex:5},skills:{bash:3},activeSkill:'bash',activeSkills:['bash'],
    gear:Object.fromEntries(Object.entries(itemIdFor).map(([slot,itemId])=>[slot,{uid:'route-'+slot,itemId,refine:0,affixes:[],cards:[]}]))});
   c.hp=stats(c).hp;c.sp=stats(c).sp;
   assert.equal(command(state,{type:'deploy',ids:[c.id],mapId}),null);
   const field=state.maps[mapId], marker=fieldHuntMarkers(map,field).find(z=>z.kind==='smokie');
   assert.equal(marker.label,'Elder Hollow');
   assert.ok(onFloor(mapId,marker));
   const point={x:marker.x,y:marker.y}, path=planManualRoute(mapId,{x:c.x,y:c.y},point);
   assert.ok(path?.length&&dist(path.at(-1),point)<.1);
   assert.ok(field.monsters.some(m=>m.kind==='smokie'&&!m.isElite&&!m.isMiniBoss&&dist(m.home||m,point)<2));
   assert.equal(command(state,{type:'move',ids:[c.id],mapId,point}),null);
   for(let t=0;t<90&&dist(c,point)>1.5&&c.hp>0;t++)advance(state,1,{effects:false});
   assert.ok(dist(c,point)<=1.5&&c.hp>0);
   const radius=HUNT_RADII[2], before=state.inventory.materials['Raccoon Leaf']||0;
   assert.equal(command(state,{type:'rally',ids:[c.id],mapId,point,radius}),null);
   assert.equal(command(state,{type:'auto-battle',ids:[c.id],enabled:true,target:'smokie',radius,wholeMap:false}),null);
   advance(state,120,{effects:false});
   assert.ok(state.inventory.materials['Raccoon Leaf']>before);
   assert.ok(c.hp>0);
 }
});
test('Pyramid card examples are existing ordinary species with reachable spawn pockets',()=>{
 const mapId='pyramid-1f', map=MAPS[mapId], entry=snapToFloor(mapId,map.deploy);
 for(const seed of [41,5095]){
   const state=createGame(seed),field=state.maps[mapId];
   for(const kind of ['skeleton','familiar']){
     assert.ok(map.species.includes(kind));
     const reachable=field.monsters.some(m=>{
       if(m.kind!==kind||m.isElite||m.isMiniBoss||m.isFieldMvp)return false;
       const p=m.spawnHome||m.home||m;
       const path=planManualRoute(mapId,entry,p);
       return path?.length&&dist(path.at(-1),p)<.1;
     });
     assert.ok(reachable,`${kind} seed ${seed}`);
   }
 }
});
