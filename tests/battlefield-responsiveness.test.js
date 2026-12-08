import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,stats,tick} from '../src/sim.js';
import {JOBS,STEP} from '../src/data.js';
import {clearFloorLine,onFloor,sameFloorRoom} from '../src/dungeon-navigation.js';

function field(job='archer',mapId='meadow',seed=9042){
 const s=createGame(seed), c=s.characters[0];
 Object.assign(c,{job,level:25,jobLevel:15,skills:{},attributes:{dex:20},activeSkills:[],autoBuffEnabled:false});
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
 const st=stats(c);
 Object.assign(c,{
  hp:st.hp,sp:st.sp,order:'farm',cast:null,attackTimer:0,attackFlash:0,
  tactics:{...c.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0},
  autoBattle:{enabled:true,wholeMap:true,target:'all',radius:32,standing:false},
 });
 const mobs=s.maps[mapId].monsters.filter(m=>!m.isMiniBoss&&!m.isFieldMvp).slice(0,2);
 assert.equal(mobs.length,2);
 s.maps[mapId].monsters=mobs;
 return {s,c,st,mobs,mapId};
}
function mobAt(m,position){Object.assign(m,position,{hp:9999,timer:120,targetId:null});}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

for(const [job,mode] of [['archer','close'],['archer','edge'],['swordsman','edge']]){
 test(job+' takes a ready basic attack before walking at '+mode+' legal range',()=>{
  const {s,c,st,mobs,mapId}=field(job),[mob]=mobs;
  s.maps[mapId].monsters=[mob];
  const at={x:c.x,y:c.y};
  mobAt(mob,{x:c.x+(mode==='close'?2:st.range-.025),y:c.y});
  assert.ok(clearFloorLine(mapId,c,mob));
  tick(s,STEP);
  assert.equal(gap(c,at),0);
  assert.ok(c.attackTimer>0);
  assert.equal(c.status,'fighting');
 });
}
test('archer still creates space while an attack is cooling down',()=>{
 const {s,c,mobs,mapId}=field(),[mob]=mobs;
 s.maps[mapId].monsters=[mob];const at={x:c.x,y:c.y};
 mobAt(mob,{x:c.x+2,y:c.y});c.attackTimer=1;
 tick(s,STEP);
 assert.ok(gap(c,at)>.01);
 assert.equal(mob.hp,9999);
});
test('Stand still can attack without changing position',()=>{
 const {s,c,mobs,mapId}=field(),[mob]=mobs;
 s.maps[mapId].monsters=[mob];const at={x:c.x,y:c.y};
 mobAt(mob,{x:c.x+2,y:c.y});c.autoBattle.standing=true;
 tick(s,STEP);
 assert.equal(gap(c,at),0);
 assert.ok(c.attackTimer>0);
});

for(const job of ['hunter','thief']) test(job+' resumes pursuit after finishing a manual Move only when explicitly requested',()=>{
 const {s,c,st,mobs,mapId}=field(job),[mob]=mobs;
 const point={x:c.x+1,y:c.y};
 assert.equal(command(s,{type:'move',ids:[c.id],point}),null);
 s.maps[mapId].monsters=[mob];
 const position={x:c.x+st.range+7,y:c.y};
 mobAt(mob,position);
 mob.statuses={stun:{remaining:30,potency:0,sourceId:c.id}};
 for(let i=0;i<30&&c.order==='move';i++)tick(s,STEP);
 assert.equal(c.order,'hold');
 const arrived={x:c.x,y:c.y};
 assert.ok(gap(c,mob)>st.range+2);
 const settings={type:'auto-battle',ids:[c.id],enabled:true,standing:false,target:'all',wholeMap:true,radius:32};
 assert.equal(command(s,settings),null);
 for(let i=0;i<20;i++)tick(s,STEP);
 assert.equal(gap(c,arrived),0,'configuration alone respects Hold');
 assert.equal(mob.hp,9999);
 assert.equal(command(s,{...settings,resumeHeld:true}),null);
 assert.equal(c.order,'farm');
 for(let i=0;i<50&&mob.hp===9999;i++)tick(s,STEP);
 assert.ok(gap(c,arrived)>2,'adventurer followed the target');
 assert.ok(mob.hp<9999,'adventurer dealt damage');
});

test('Resume is explicit and does not release Manual Move, disabled targeting, or Stand still',()=>{
 const {s,c}=field('hunter');
 const settings={type:'auto-battle',ids:[c.id],enabled:true,standing:false,target:'all',wholeMap:true,radius:32,resumeHeld:true};
 assert.equal(command(s,{type:'move',ids:[c.id],point:{x:c.x+2,y:c.y}}),null);
 assert.equal(command(s,settings),null);
 assert.equal(c.order,'move');
 assert.equal(command(s,{type:'hold',ids:[c.id]}),null);
 assert.equal(command(s,{...settings,enabled:false}),null);
 assert.equal(c.order,'hold');
 assert.equal(command(s,{...settings,standing:true}),null);
 assert.equal(c.order,'hold');
 assert.match(command(s,{...settings,resumeHeld:'yes'}),/valid/);
 assert.equal(c.order,'hold');
});

function obstructed(focus=false){
 const {s,c,st,mobs,mapId}=field('archer','byalan-grotto',1777),[wall,visible]=mobs;
 const points=[];
 for(let y=c.y-20;y<=c.y+20;y++)for(let x=c.x-20;x<=c.x+20;x++)if(onFloor(mapId,{x,y}))points.push({x,y});
 for(const origin of points){
  const pointsInRange=points.filter(p=>gap(origin,p)>1.3&&gap(origin,p)<st.range-.15&&sameFloorRoom(mapId,origin,p));
  const behindWall=pointsInRange.find(p=>!clearFloorLine(mapId,origin,p));
  const withLine=pointsInRange.find(p=>clearFloorLine(mapId,origin,p));
  if(!behindWall||!withLine)continue;
  mobAt(wall,behindWall);mobAt(visible,withLine);
  Object.assign(c,origin,{home:origin,targetId:wall.id,order:focus?'focus':'farm'});
  return {s,c,wall,visible};
 }
 throw new Error('No blocked and visible targets on the Byalan fixture');
}
test('Byalan auto-battle takes a clear shot rather than chasing an obstructed lock',()=>{
 const {s,c,wall,visible}=obstructed();
 tick(s,STEP);
 assert.equal(c.targetId,visible.id);
 assert.ok(c.attackTimer>0);
 assert.equal(wall.hp,9999);
});
test('Byalan manual focus does not retarget or damage through a wall',()=>{
 const {s,c,wall,visible}=obstructed(true);
 tick(s,STEP);
 assert.equal(c.targetId,wall.id);
 assert.equal(c.attackTimer,0);
 assert.equal(wall.hp,9999);
 assert.equal(visible.hp,9999);
});
test('an explicit monster target filter does not switch to a different species just to fire',()=>{
 const {s,c,wall,visible}=obstructed();
 if(wall.kind===visible.kind)visible.kind=wall.kind==='crab'?'kukre':'crab';
 c.autoBattle.target=wall.kind;
 tick(s,STEP);
 assert.equal(c.targetId,wall.id);
 assert.equal(c.attackTimer,0);
 assert.equal(visible.hp,9999);
});


test('every playable job attacks before moving when the ready target is already in range',()=>{
 for(const job of Object.keys(JOBS)){
  const {s,c,mobs,mapId}=field(job,'meadow',1701);
  Object.assign(c,{level:150,gear:{footwear:{uid:'fleet',itemId:'progression_140_ranged_footwear',refine:0,affixes:[{id:'fleet_footwear',value:14}]}}});
  c.hp=stats(c).hp;c.sp=stats(c).sp;
  const [enemy]=mobs,at={x:c.x,y:c.y};
  mobAt(enemy,{x:c.x+Math.min(2,stats(c).range-.05),y:c.y});
  enemy.hp=1e9;
  s.maps[mapId].monsters=[enemy];
  const idleMaps=new Set(Object.keys(s.maps).filter(id=>id!==mapId));
  tick(s,STEP,{idleMaps});
  assert.ok(c.attackTimer>0,job+' should attempt the attack on the ready step');
  assert.equal(gap(c,at),0,job+' should not move before attacking');
 }
});
