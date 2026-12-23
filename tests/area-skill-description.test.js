import test from 'node:test';
import assert from 'node:assert/strict';
import {SKILLS,JOBS} from '../src/data.js';
import {createGame,command,stats,tick} from '../src/sim.js';
import {skillRow,skillTree} from '../src/skills-ui.js';
import {clearFloorLine,onFloor,sameFloorRoom} from '../src/dungeon-navigation.js';
const cases=['arrow_storm','lord_of_vermilion'];
function setup(id,mapId='meadow'){
 const s=createGame(71),c=s.characters[0],d=SKILLS[id];
 Object.assign(c,{job:d.job,level:145,jobLevel:JOBS[d.job].jobLevelCap,skills:{...Object.fromEntries(d.prereq),[id]:5},activeSkills:[id],activeSkill:id,autoBuffEnabled:false});
 const send=(type,extra={})=>command(s,{type,ids:[c.id],mapId,...extra});
 assert.equal(send('deploy'),null);c.hp=stats(c).hp;c.sp=stats(c).sp;
 Object.assign(c,{tactics:{...c.tactics,autoSkill:false,retreatAt:0,potionAt:0,spPotionAt:0},autoBattle:{enabled:false,wholeMap:true,target:'all',radius:32,standing:true},order:'hold'});
 const mobs=s.maps[mapId].monsters.filter(m=>!m.isMiniBoss&&!m.isFieldMvp).slice(0,5);
 const place=(m,p)=>Object.assign(m,p,{hp:99999,timer:100,targetId:null,statuses:{stun:{remaining:15,potency:0,sourceId:c.id}}});
 assert.equal(send('manual-hotbar-slot',{slot:0,skillId:id}),null);
 return {s,c,d,mobs,place,send};
}
for(const id of cases){
 test(id+' skill sheet tells players the true target-centred area rather than the whole field',()=>{
  const {c,d}=setup(id);
  assert.equal(d.areaOrigin,'target');assert.equal(d.areaSight,true);
  assert.match(d.desc,/selected enemy and nearby foes/);assert.match(d.desc,/Walls block the splash/);
  assert.doesNotMatch(d.desc,/whole field/);assert.equal(d.desc,d.text);
  assert.ok(skillRow(c,id).includes(d.desc));assert.ok(skillTree(c).includes(d.desc));
 });
 test(id+' manual cast strikes a distant target and nearby enemy, not a bystander near caster or farther from the chosen target',()=>{
  const {s,c,d,mobs,place,send}=setup(id),[target,near,byCaster,far]=mobs;
  const origin={x:c.x,y:c.y};place(target,{x:c.x+4.5,y:c.y});place(near,{x:target.x+1,y:target.y});place(byCaster,{x:c.x-3,y:c.y});place(far,{x:target.x+d.radius+1,y:target.y});
  s.maps.meadow.monsters=[target,near,byCaster,far];
  const sp=c.sp;assert.equal(send('manual-skill',{skillId:id,targetId:target.id}),null);
  for(let i=0;i<30&&!(c.skillTimers?.[id]>0);i++)tick(s);
  assert.ok(target.hp<99999);assert.ok(near.hp<99999);assert.equal(byCaster.hp,99999);assert.equal(far.hp,99999);assert.ok(c.sp<sp);assert.ok(c.skillTimers[id]>0);assert.deepEqual({x:c.x,y:c.y},origin);
 });
 test(id+' a same-room obstruction blocks splash from a clear primary target',()=>{
  const mapId='labyrinth-outer', {s,c,d,mobs,place,send}=setup(id,mapId),[target,behind]=mobs;
  const pts=[];for(let y=c.y-18;y<=c.y+18;y++)for(let x=c.x-18;x<=c.x+18;x++)if(onFloor(mapId,{x,y}))pts.push({x,y});
  let pair;const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  for(const a of pts){const b=pts.find(b=>gap(a,b)>1.3&&gap(a,b)<d.radius&&sameFloorRoom(mapId,a,b)&&!clearFloorLine(mapId,a,b));const p=b&&pts.find(p=>gap(a,p)>2&&gap(a,p)<4&&sameFloorRoom(mapId,a,p)&&clearFloorLine(mapId,a,p));if(p){pair={a,b,p};break}}
  assert.ok(pair);Object.assign(c,pair.p,{home:pair.p});place(target,pair.a);place(behind,pair.b);s.maps[mapId].monsters=[target,behind];
  assert.equal(send('manual-skill',{skillId:id,targetId:target.id}),null);
  for(let i=0;i<30&&!(c.skillTimers?.[id]>0);i++)tick(s);
  assert.ok(target.hp<99999);assert.equal(behind.hp,99999);
 });
}
