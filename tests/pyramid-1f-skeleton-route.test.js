import {test} from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, GEAR_ITEMS } from '../src/data.js';
import { createGame, command, stats, advance, settleOffline, autoAllocationPlan, canEquipGear } from '../src/sim.js';
import { fieldHuntMarkers, PYRAMID_SKELETON_MARKER } from '../src/hunt-zone-markers.js';
import { snapToFloor,onFloor,clearFloorLine,planManualRoute,sameFloorRoom } from '../src/dungeon-navigation.js';
import { encodeSave,decodeSave } from '../src/persistence.js';
import { atlasRouteGuide } from '../src/atlas-route-guides.js';

const id='pyramid-1f',m=MAPS[id],z=m.zones.find(v=>v.kind==='skeleton');
const seeds=[41,5095,16061,712711];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function spot(field){return fieldHuntMarkers(m,field).find(v=>v.kind==='skeleton');}
const plain=(v)=>!v.isElite&&!v.isMiniBoss&&!v.isFieldMvp;
const run=(s,c,opts)=>assert.equal(command(s,{ids:[c.id],mapId:id,...opts}),null,JSON.stringify(opts));
const job=process.env.ROUTE_JOB||'swordsman';
const seedList=process.env.ROUTE_SEED?[Number(process.env.ROUTE_SEED)]:seeds;
const gearBy={swordsman:'paradise_sword_500032',archer:'eden_bow_i_1747'};
const skillBy={swordsman:'bash',archer:'double_strafe'};

test('Pyramid 1F authored landmark stays put; visible hunt marker points to a real reachable spawn and preserves the save',()=>{
 if(process.env.HUNT_ONLY)return;
 for(const seed of seedList){
  const s=createGame(seed),f=s.maps[id],old=encodeSave(s,100);
  const newMarker=spot(f), oldPosition={x:z.x,y:z.y,r:0,label:z.label};
  assert.ok(f.monsters.filter(plain).filter(v=>v.kind==='skeleton').every(v=>dist(v.spawnHome,z)>10||!clearFloorLine(id,z,v.spawnHome)),seed);
  assert.ok(fieldHuntMarkers(m,f).some(v=>JSON.stringify(v)===JSON.stringify(oldPosition)));
  assert.equal(newMarker.label,PYRAMID_SKELETON_MARKER);
  assert.ok(onFloor(id,newMarker));
  const direct=planManualRoute(id,snapToFloor(id,m.deploy),newMarker);
  assert.ok(direct?.length&&dist(direct.at(-1),newMarker)<.1);
  assert.ok(f.monsters.filter(plain).some(v=>v.kind==='skeleton'&&dist(v.spawnHome,newMarker)<.1&&sameFloorRoom(id,v.spawnHome,newMarker)));
  for(const oldMarker of m.zones.filter(v=>v!==z))assert.ok(fieldHuntMarkers(m,f).includes(oldMarker));
  assert.equal(encodeSave(s,100),old);
  assert.deepEqual(spot(decodeSave(old,100).state.maps[id]),newMarker);
  assert.ok(atlasRouteGuide(id).tip.includes(newMarker.label));
  console.log(JSON.stringify({seed,authored:z,marker:newMarker,entry:m.deploy,route:direct}));
 }
});
for(const seed of seedList)test(`${job} at seed ${seed} walks from entrance, then earns Skel-Bone on the real field`,()=>{
 const s=createGame(seed),c=s.characters[0];
 const itemId=gearBy[job],skill=skillBy[job],level=43;
 assert.ok(GEAR_ITEMS[itemId]&&canEquipGear(job,itemId,level));
 Object.assign(c,{level,job,jobLevel:35,activeSkills:[skill],activeSkill:skill,skills:{[skill]:6},
   gear:{weapon:{itemId,uid:'test-weapon',refine:0,affixes:[]}},potions:20,supplies:{blue_potion:12}});
 c.attributes=autoAllocationPlan(c);c.hp=stats(c).hp;c.sp=stats(c).sp;
 run(s,c,{type:'deploy'});
 const marker=process.env.USE_OLD?z:spot(s.maps[id]),point={x:marker.x,y:marker.y};
 run(s,c,{type:'move',point});
 let time=0;
 for(;time<180&&dist(c,point)>1.5&&c.hp>0;time+=2)advance(s,2,{effects:false});
 assert.ok(dist(c,point)<=1.5&&c.hp>0,JSON.stringify({time,goal:point,position:[c.x,c.y],hp:c.hp}));
 run(s,c,{type:'rally',point,radius:10});
 run(s,c,{type:'auto-battle',enabled:true,target:'skeleton',radius:10,wholeMap:false});
 const start=s.inventory.materials['Skel-Bone']||0, k=s.milestones.enemiesDefeated||0;
 if(process.env.AWAY)settleOffline(s,120);else advance(s,120,{effects:false});
 const materials=(s.inventory.materials['Skel-Bone']||0)-start,kills=(s.milestones.enemiesDefeated||0)-k,hp=Math.round(c.hp/stats(c).hp*100);
 console.log(JSON.stringify({job,seed,old:!!process.env.USE_OLD,away:!!process.env.AWAY,time,point,kills,materials,hp}));
 if(!process.env.USE_OLD){assert.ok(materials>0);assert.ok(c.hp>0);}
});
