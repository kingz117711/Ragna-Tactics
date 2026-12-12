import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,manualSkillAim,stats,tick} from '../src/sim.js';
import {clearFloorLine,onFloor,sameFloorRoom} from '../src/dungeon-navigation.js';
import {JOBS,MAPS,SKILLS} from '../src/data.js';

const changed=['dragon_breath','magnus_exorcismus','storm_gust','lord_of_vermilion','meteor_storm'];
function arrange(id,mapId='meadow'){
 const s=createGame(71),c=s.characters[0],d=SKILLS[id];
 Object.assign(c,{job:d.job,level:145,jobLevel:JOBS[d.job].jobLevelCap,skills:{...Object.fromEntries(d.prereq),[id]:5},
  activeSkills:[id],activeSkill:id,autoBuffEnabled:false});
 const send=(type,extra={})=>command(s,{type,ids:[c.id],mapId,...extra});
 assert.equal(send('deploy'),null);c.hp=stats(c).hp;c.sp=stats(c).sp;
 Object.assign(c,{tactics:{...c.tactics,autoSkill:true},autoBattle:{enabled:true,wholeMap:true,target:'all',radius:32,standing:true}});
 const mobs=s.maps[mapId].monsters.filter(m=>!m.isMiniBoss&&!m.isFieldMvp).slice(0,3);
 const place=(m,p)=>Object.assign(m,p,{hp:99999,timer:100,targetId:null,statuses:{stun:{remaining:15,potency:0,sourceId:c.id}}});
 return {s,c,d,mobs,place,send};
}
const settleCast=(s,c,id)=>{for(let i=0;i<40&&!(c.skillTimers?.[id]>0);i++)tick(s);};
for(const id of changed){
 test(id+' can hit a distant group without moving or hitting bystanders beside the caster',()=>{
  const {s,c,mobs,place}=arrange(id),[target,nearby,bystander]=mobs;
  const pos=[c.x,c.y];
  place(target,{x:c.x+6,y:c.y});place(nearby,{x:c.x+7.5,y:c.y+1});place(bystander,{x:c.x-3,y:c.y});
  s.maps.meadow.monsters=mobs;
  // Keep the nearer bystander in the area-of-effect check, but cast at the selected foe.
  c.autoBattle.target=target.kind;bystander.kind=bystander.kind===target.kind?'lunatic':bystander.kind;
  assert.notEqual(target.kind,bystander.kind);
  settleCast(s,c,id);
  assert.ok(c.skillTimers?.[id]>0);
  assert.ok(target.hp<99999&&nearby.hp<99999);
  assert.equal(bystander.hp,99999);
  assert.deepEqual([c.x,c.y],pos);
 });
 test(id+' refuses an out-of-range hotbar target instead of moving or spending SP',()=>{
  const {s,c,mobs,place,send}=arrange(id),[target]=mobs;
  place(target,{x:c.x+9,y:c.y});s.maps.meadow.monsters=[target];
  assert.equal(send('manual-hotbar-slot',{slot:0,skillId:id}),null);
  const sp=c.sp,aim=manualSkillAim(c,id)==='ground'?{point:{x:target.x,y:target.y}}:{targetId:target.id};
  assert.match(send('manual-skill',{skillId:id,...aim}),/out of range/i);
  assert.equal(c.sp,sp);
 });
}
const mapId='labyrinth-outer', tiles=[];
for(const p of [MAPS[mapId].deploy,...MAPS[mapId].zones])for(let x=-6;x<=6;x++)for(let y=-6;y<=6;y++){
 const at={x:p.x+x,y:p.y+y};if(onFloor(mapId,at))tiles.push(at);
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const sight=(a,b)=>clearFloorLine(mapId,a,b);
const room=(a,b)=>sameFloorRoom(mapId,a,b);
let wall;
for(const a of tiles){
 const b=tiles.find(b=>gap(a,b)>1&&gap(a,b)<3.75&&room(a,b)&&!sight(a,b));
 const c=b&&tiles.find(c=>gap(a,c)>4&&gap(a,c)<6.8&&room(a,c)&&sight(a,c));
 if(c){wall={a,b,c};break;}
}
for(const id of changed)test(id+' respects native dungeon walls for direct and splash hits',()=>{
 assert.ok(wall);
 const {s,c,mobs,place,send}=arrange(id,mapId),[primary,secondary]=mobs,{a,b,c:caster}=wall;
 Object.assign(c,a,{home:{...a}});place(secondary,b);s.maps[mapId].monsters=[secondary];
 assert.equal(send('manual-hotbar-slot',{slot:0,skillId:id}),null);
 const aim=(m,p)=>manualSkillAim(c,id)==='ground'?{point:p}:{targetId:m.id};
 assert.match(send('manual-skill',{skillId:id,...aim(secondary,b)}),/no clear line/i);
 assert.equal(send('focus',{targetId:secondary.id}),null);
 tick(s);
 assert.ok(!(c.skillTimers?.[id]>0));
 assert.equal(secondary.hp,99999);
 Object.assign(c,caster,{home:{...caster},order:'hold',cast:null,targetId:null});
 c.autoBattle.enabled=false;c.tactics.autoSkill=false;
 place(primary,a);place(secondary,b);s.maps[mapId].monsters=[primary,secondary];
 assert.equal(send('manual-skill',{skillId:id,...aim(primary,a)}),null);
 settleCast(s,c,id);
 assert.ok(primary.hp<99999);
 assert.equal(secondary.hp,99999);
});

test('Magnus Exorcismus uses magic attack for Priest regardless of build',()=>{
 const run=attributes=>{
  const {s,c,mobs,place,send}=arrange('magnus_exorcismus'),target=mobs[0];
  c.buildId='priest-exorcist';c.attributes=attributes;c.sp=stats(c).sp;
  place(target,{x:c.x+4,y:c.y});s.maps.meadow.monsters=[target];
  assert.equal(send('manual-hotbar-slot',{slot:0,skillId:'magnus_exorcismus'}),null);
  s.seed=82;
  assert.equal(send('manual-skill',{skillId:'magnus_exorcismus',targetId:target.id}),null);
  settleCast(s,c,'magnus_exorcismus');
  return 99999-target.hp;
 };
 assert.equal(SKILLS.magnus_exorcismus.magic,true);
 assert.ok(run({int:100,str:1})>run({int:1,str:100}));
});

test('Arrow Storm strikes around the chosen target with the documented cooldown',()=>{
 const {s,c,mobs,place,send}=arrange('arrow_storm'),[target,nearby,bystander]=mobs;
 place(target,{x:c.x+6,y:c.y});place(nearby,{x:c.x+7,y:c.y+1});place(bystander,{x:c.x-3,y:c.y});
 s.maps.meadow.monsters=mobs;
 assert.equal(send('manual-hotbar-slot',{slot:0,skillId:'arrow_storm'}),null);
 assert.equal(send('manual-skill',{skillId:'arrow_storm',targetId:target.id}),null);
 settleCast(s,c,'arrow_storm');
 assert.ok(target.hp<99999&&nearby.hp<99999);
 assert.equal(bystander.hp,99999);
 assert.equal(c.skillTimers.arrow_storm,3.2);
});
