import assert from 'node:assert/strict';
import {createGame,command,settleOffline,stats} from '../src/sim.js';
import {GEAR_ITEMS,MAPS,MONSTERS,FORGE,MAX_AUTO_BATTLE_RADIUS,HUNT_RADII,SKILLS} from '../src/data.js';
import {onFloor,planManualRoute,snapToFloor} from '../src/dungeon-navigation.js';
const builds=[
 {job:'guillotineCross',buildId:'gc-sustain',weapon:'dagger',role:'critical',accessory:'keenstrike',attributes:{str:60,agi:80,dex:40,luk:60},ranks:{gc_dark_claw:5,cross_impact:5,gx_poisoning_weapon:5,edp:5}},
 {job:'archBishop',buildId:'ab-covenant',weapon:'rod',role:'support',accessory:'mercywell',attributes:{int:80,dex:70,vit:50},ranks:{highness_heal:5,coluceo_heal:5,ab_renovatio:5,epiclesis:5,praefatio:5,ab_oratio:5}},
];
const recipes=['volcanic_emblem','dragon_emblem'];
const wanted=new Set(recipes.flatMap(k=>Object.keys(FORGE[k].materials)));
const regular=m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp;
const cases=[];
for(const seed of [240,586]){
 const preview=createGame(seed);
 for(const [mapId,m] of Object.entries(preview.maps)){
  const groups=new Map();
  for(const enemy of m.monsters.filter(regular)){
   const mat=MONSTERS[enemy.kind]?.material;
   if(!wanted.has(mat))continue;
   const list=groups.get(mat)||[];
   list.push(enemy);groups.set(mat,list);
  }
  for(const [material,mobs] of groups){
   const entries=mobs.map(x=>x.spawnHome||x.home).filter(x=>onFloor(mapId,x));
   const spawn=snapToFloor(mapId,MAPS[mapId].deploy);
   const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
   const rally=entries.map(point=>({point,near:entries.filter(other=>dist(other,point)<10).length,dist:dist(spawn,point)}))
    .sort((a,b)=>b.near-a.near||a.dist-b.dist)
    .find(({point})=>{const route=planManualRoute(mapId,spawn,point);return route?.length&&dist(route.at(-1),point)<.1;});
   assert(rally,mapId+' '+material);
   cases.push({seed,mapId,material,points:entries.length,rally,kinds:[...new Set(mobs.map(x=>x.kind))]});
  }
 }
}
const routes={
 'magma-dungeon':['Flame Mane',3600],
 'thor-volcano':['Flame Mane',3600],
 'magma-2f':['Burning Heart',1800],
 'abyss-sanctum':['Dragon_Canine',3600],
 'abyss-shore':['Dragon_Canine',3600],
 'mjolnir-dead-pit':['Dragon Tooth',1800],
};
const [wantedSeed,wantedMap]=process.argv.slice(2);
assert(!wantedSeed||[240,586].includes(Number(wantedSeed)),'Expected seed 240 or 586');
assert(!wantedMap||Object.hasOwn(routes,wantedMap),'Unknown route');
const selected=cases.filter(c=>routes[c.mapId]?.[0]===c.material &&
 (!wantedSeed||c.seed===Number(wantedSeed))&&(!wantedMap||c.mapId===wantedMap));
assert.equal(selected.length,(wantedSeed?1:2)*(wantedMap?1:Object.keys(routes).length),'Every selected route must have a valid rally point');
for(const {seed,mapId,material,rally,kinds,points} of selected){
 const s=createGame(seed), active=s.characters.slice(0,2);
 for(const [i,c] of s.characters.entries()){
  const {job,buildId,attributes,weapon,role,accessory,ranks}=builds[i],tier=140,key=what=>`progression_${tier}_${what}`;
  const items={weapon:`progression_${weapon}_${tier}`,armor:key(role+'_armor'),garment:key(role+'_garment'),footwear:key(role+'_footwear'),accessory1:key(accessory+'_ring'),accessory2:key(accessory+'_pendant')};
  if(!i)items.offhand=items.weapon;
  Object.assign(c,{job,buildId,attributes,level:150,jobLevel:70,skills:Object.fromEntries(Object.entries(ranks).map(([id,n])=>[id,Math.min(n,SKILLS[id].maxRank)])),activeSkills:Object.keys(ranks),activeSkill:Object.keys(ranks)[0],autoBuffs:i?['praefatio']:[],
   gear:Object.fromEntries(Object.entries(items).map(([slot,itemId])=>{assert(GEAR_ITEMS[itemId],itemId);return[slot,{itemId,uid:c.id+slot,refine:GEAR_ITEMS[itemId]?.refineable?(!i&&['weapon','offhand'].includes(slot)?20:10):0}]}))});
  c.tactics={autoSkill:true,potionAt:.35,spPotionAt:.35,retreatAt:0,targetPref:'nearest'};
  c.potions=200;c.supplies={concentrated_sp:300};c.hp=stats(c).hp;c.sp=stats(c).sp;
 }
 const ids=active.map(c=>c.id);
 const issue=(type,rest={})=>assert.equal(command(s,{type,ids,mapId,...rest}),null,JSON.stringify({type,mapId,rest}));
 issue('party');
 issue('deploy');
 const radius=HUNT_RADII.filter(n=>n<=MAX_AUTO_BATTLE_RADIUS && n<=24).at(-1);
 issue('auto-battle',{enabled:true,target:'all',radius,wholeMap:false});
 issue('rally',{point:rally.point,radius});
 issue('assignment',{assignment:'materials'});
 const result=settleOffline(s,routes[mapId][1]);
 const mats=Object.fromEntries([...wanted].map(m=>[m,s.inventory.materials[m]??0]));
 console.log(JSON.stringify({type:'duo-plus20-mixed',seed,mapId,name:MAPS[mapId].name,material,kinds,points,near:rally.near,seconds:result.seconds,kills:result.kills,mats,supply:active.map(c=>({hp:Math.round(c.hp/stats(c).hp*100),hpUsed:200-c.potions,spUsed:300-(c.supplies?.concentrated_sp??0),status:c.status}))}));
}
