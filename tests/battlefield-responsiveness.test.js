import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,manualSkillAim,stats,tick} from '../src/sim.js';
import {GEAR_ITEMS,JOBS,MAPS,SKILLS,STEP} from '../src/data.js';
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
  Object.assign(c,{level:150,gear:{footwear:{uid:'fleet',itemId:'armory_set_150_ranged_footwear',refine:0,affixes:[{id:'fleet_footwear',value:14}]}}});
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

for (const [mode, closeDistance, expectSwitch] of [
 ['farm', 2.55, true], ['farm', 12.4, false], ['focus', 2.55, false],
]) test(`chase recheck: ${mode} with alternate at ${closeDistance} units`,()=>{
 const {s,c,mobs}=field('thief'),[far,near]=mobs;
 mobAt(far,{x:c.x+13.8,y:c.y});
 mobAt(near,{x:c.x,y:c.y+closeDistance});
 Object.assign(c,{order:mode,targetId:far.id});
 c.tactics.targetPref='nearest';
 tick(s,STEP);
 assert.equal(c.targetId,(expectSwitch?near:far).id);
 assert.equal(c.attackTimer,0);
});

for (const [name,spareSp,staying] of [['ready',true,true],['out of SP',false,false]]) {
 test(`Ninja ranged opener uses skill reach before dagger reach when ${name}`,()=>{
  const {s,c,st,mobs,mapId}=field('ninja'),[m]=mobs;
  Object.assign(c,{skills:{ninja_fire:8,nj_mastery:1},activeSkill:'ninja_fire',activeSkills:['ninja_fire'],cooldown:0});
  c.sp=spareSp?stats(c).sp:0;
  c.tactics.autoSkill=true;
  const origin={x:c.x,y:c.y};
  assert.ok(st.range<6);
  mobAt(m,{x:c.x+6,y:c.y});
  s.maps[mapId].monsters=[m];
  tick(s,STEP);
  assert.equal(gap(c,origin)===0,staying);
  assert.equal(Boolean(c.cast || s.effects.some(e=>e.castName?.label==='Crimson Fire Blossom')),staying);
 });
}

for (const [job,id] of [['ninja','ninja_shuriken'],['kagerou','ninja_kunai'],['oboro','ninja_kunai']]) {
 test(`${job} can throw ${id} before entering dagger range`,()=>{
  const {s,c,st,mobs,mapId}=field(job),[m]=mobs;
  Object.assign(c,{skills:{[id]:5},activeSkill:id,activeSkills:[id],cooldown:0,sp:stats(c).sp});
  c.tactics.autoSkill=true;
  const origin={x:c.x,y:c.y};
  assert.ok(st.range<6);
  mobAt(m,{x:c.x+6,y:c.y});s.maps[mapId].monsters=[m];
  tick(s,STEP);
  assert.equal(gap(c,origin),0);
  assert.ok(c.cast || s.effects.some(e=>e.castName?.casterId===c.id));
 });
}

test('all playable jobs take basic attacks from their own legal weapon reach',()=>{
 const failed=[];
 for(const job of Object.keys(JOBS)){
  const {s,c,st,mobs,mapId}=field(job);
  const mob=mobs[0];
  s.maps[mapId].monsters=[mob];
  const start={x:c.x,y:c.y};
  mobAt(mob,{x:c.x+st.range+.2,y:c.y});
  c.autoBattle.standing=true;
  tick(s,STEP);
  if(c.attackTimer>0||gap(c,start)>0)failed.push(job+': attacked or moved outside reach');
  mobAt(mob,{x:c.x+st.range-.025,y:c.y});
  tick(s,STEP);
  if(c.attackTimer<=0||gap(c,start)>0)failed.push(job+': did not attack in reach');
 }
 assert.deepEqual(failed,[]);
});

for (const [distance, enabled, castExpected] of [[6,true,true],[7.2,true,false],[6,false,false]]) {
 test(`Stand still: Ninja at ${distance} units with auto skills ${enabled?'on':'off'}`,()=>{
  const {s,c,mobs,mapId}=field('ninja'),[m]=mobs;
  Object.assign(c,{skills:{ninja_fire:8,nj_mastery:1},activeSkill:'ninja_fire',activeSkills:['ninja_fire'],cooldown:0,sp:stats(c).sp});
  c.autoBattle.standing=true;c.tactics.autoSkill=enabled;
  const at={x:c.x,y:c.y};
  mobAt(m,{x:c.x+distance,y:c.y});
  s.maps[mapId].monsters=[m];
  tick(s,STEP);
  assert.equal(gap(c,at),0);
  assert.equal(Boolean(c.cast || s.effects.some(e=>e.castName?.casterId===c.id)),castExpected);
  assert.equal(c.attackTimer,0,'no melee swing outside dagger range');
 });
}

test('Thief Throw Stone reaches before melee without extending Sand Attack or the dagger',()=>{
 for(const [id,atRange,shouldCast] of [['th_throw_stone',6.95,true],['th_throw_stone',7.05,false],['sand_attack',6.95,false]]){
  const {s,c,mobs,mapId}=field('thief'),[m]=mobs;
  Object.assign(c,{skills:{[id]:1},activeSkill:id,activeSkills:[id],cooldown:0,sp:stats(c).sp});
  c.tactics.autoSkill=true;
  const start={x:c.x,y:c.y};
  mobAt(m,{x:c.x+atRange,y:c.y});s.maps[mapId].monsters=[m];
  tick(s,STEP);
  assert.equal(Boolean(c.cast||s.effects.some(e=>e.castName?.casterId===c.id)),shouldCast,id+' at '+atRange);
  assert.equal(gap(c,start)===0,shouldCast);
  assert.equal(c.attackTimer,0);
 }
});

const ninjaRangeCases=[
 ['ninja','nj_huuma','armory_weapon_huuma_30'], ['ninja','nj_ice_spear'], ['ninja','nj_wind_blade'], ['ninja','ninja_lightning'],
 ['kagerou','ko_kunai_explosion'], ['kagerou','ko_swirling_petal','armory_weapon_huuma_30'],
 ['oboro','ko_kunai_explosion'],['oboro','ko_swirling_petal','armory_weapon_huuma_30'],
];
for(const [job,id,weapon] of ninjaRangeCases)test(job+' '+id+' casts from range, rejects beyond reach, and does not extend weapon reach',()=>{
 const s=createGame(170), c=s.characters[0], d=SKILLS[id], mapId='meadow';
 const skills={[id]:5};
 function add(def){for(const [skill,rank] of def.prereq){skills[skill]=Math.max(rank,skills[skill]??0);add(SKILLS[skill]);}}
 add(d);
 Object.assign(c,{job,level:145,jobLevel:JOBS[job].jobLevelCap,skills,activeSkills:[id],activeSkill:id,autoBuffEnabled:false});
 if(weapon){assert.ok(GEAR_ITEMS[weapon]);c.gear.weapon={itemId:weapon,uid:'qa-weapon',refine:0,cards:[],affixes:[]};}
 const issue=(type,extra={})=>command(s,{type,ids:[c.id],mapId,...extra});
 assert.equal(issue('deploy'),null);const statsBefore=stats(c);c.hp=statsBefore.hp;c.sp=statsBefore.sp;
 c.tactics={...c.tactics,autoSkill:true}; c.autoBattle={enabled:true,wholeMap:true,target:'all',radius:32,standing:true};
 const mob=s.maps[mapId].monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
 const pos={x:c.x,y:c.y},reach=d.renewal?.reach??d.reach;
 assert.ok(reach>statsBefore.range);
 s.maps[mapId].monsters=[mob];
 const place=distance=>Object.assign(mob,{x:pos.x+distance,y:pos.y,hp:1e7,timer:1e6,targetId:null,statuses:{stun:{remaining:15,potency:0,sourceId:c.id}}});
 place(reach+1);
 assert.equal(issue('manual-hotbar-slot',{slot:0,skillId:id}),null);
 const aim=manualSkillAim(c,id)==='ground'?{point:{x:mob.x,y:mob.y}}:{targetId:mob.id};
 assert.match(issue('manual-skill',{skillId:id,...aim}),/out of range/i);
 assert.equal(c.sp,statsBefore.sp);
 place(reach-.4);
 const idleMaps=new Set(Object.keys(MAPS).filter(v=>v!==mapId));
 // Wait through the genuine cast and any resolution ticks.
 for(let i=0;i<75&&!(c.skillTimers?.[id]>0&&mob.hp<1e7);i++)tick(s,STEP,{idleMaps});
 assert.ok(c.skillTimers?.[id]>0,'skill used automatically while standing still');
 assert.ok(mob.hp<1e7,'target was hit');
 assert.deepEqual({x:c.x,y:c.y},pos);
 const hp=mob.hp; c.tactics.autoSkill=false; c.attackTimer=0; tick(s,STEP,{idleMaps});
 assert.equal(mob.hp,hp); assert.equal(c.attackTimer,0);
 assert.equal(stats(c).range,statsBefore.range);
});

test('Nearest switches promptly during attack cooldown when a mob moves into reach',()=>{
 const {s,c,st,mobs,mapId}=field('swordsman'),[far,near]=mobs;
 c.tactics.targetPref='nearest';
 mobAt(far,{x:c.x+st.range+10,y:c.y});
 mobAt(near,{x:c.x+st.range+.5,y:c.y});
 c.targetId=far.id; c.attackTimer=1.4;
 const start={x:c.x,y:c.y};
 near.x=c.x+st.range-.2;
 tick(s,STEP);
 assert.equal(c.targetId,near.id);
 assert.ok(c.attackTimer>0,'this is not a ready swing');
 assert.equal(far.hp,9999);
 assert.ok(gap(c,start)<=st.speed*STEP+.001);
});

test('Nearest keeps a nearly tied in-progress chase during attack cooldown',()=>{
 const {s,c,st,mobs}=field('swordsman'),[far,near]=mobs;
 c.tactics.targetPref='nearest';c.attackTimer=1.4;c.targetId=far.id;
 mobAt(far,{x:c.x+st.range+10,y:c.y});
 mobAt(near,{x:c.x+st.range+9.8,y:c.y});
 tick(s,STEP);
 assert.equal(c.targetId,far.id);
});

test('Lowest HP mode does not use the new Nearest pursuit preference',()=>{
 const {s,c,st,mobs}=field('swordsman'),[far,near]=mobs;
 c.tactics.targetPref='lowest';c.attackTimer=1.4;c.targetId=far.id;
 mobAt(far,{x:c.x+st.range+10,y:c.y});
 mobAt(near,{x:c.x+st.range-.2,y:c.y});
 far.hp=50;
 tick(s,STEP);
 assert.equal(c.targetId,far.id);
});
