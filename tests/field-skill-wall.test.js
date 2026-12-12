import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,STEP} from '../src/data.js';
import {clearFloorLine,onFloor,sameFloorRoom} from '../src/dungeon-navigation.js';
import {command,createGame,stats,tick,manualSkillAim} from '../src/sim.js';

const mapId='labyrinth-outer';
const tiles=[];
for(const p of [MAPS[mapId].deploy,...MAPS[mapId].zones]){
 for(let x=-6;x<=6;x++)for(let y=-6;y<=6;y++){
  const at={x:p.x+x,y:p.y+y};
  if(onFloor(mapId,at))tiles.push(at);
 }
}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const sight=(a,b)=>clearFloorLine(mapId,a,b);
let fixture;
for(const caster of tiles){
 const neighbours=tiles.filter(p=>gap(caster,p)>0.8&&gap(caster,p)<2.7&&sameFloorRoom(mapId,caster,p));
 const visible=neighbours.find(p=>gap(caster,p)<1.65&&sight(caster,p));
 const hidden=neighbours.find(p=>!sight(caster,p));
 if(visible&&hidden){fixture={caster,visible,hidden};break;}
}

for(const [job,skill,skills] of [
 ['swordsman','magnum_break',{bash:5,magnum_break:5}],
 ['wizard','frost_nova',{cold_bolt:5,frost_diver:5,frost_nova:5}],
 ['guillotineCross','rolling_cutter',{rolling_cutter:5}],
]){
 for(const manual of [false,true]){
  test(`${skill}: ${manual?'Quick Skill':'Auto Skill'} damages the visible mob but not a mob behind a dungeon wall`,()=>{
   assert.ok(fixture,'use walkable tiles in the same room, separated by an actual wall');
   const s=createGame(71),c=s.characters[0],issue=(type,extra={})=>command(s,{type,ids:[c.id],mapId,...extra});
   Object.assign(c,{job,level:145,jobLevel:60,skills,activeSkill:skill,activeSkills:[skill],attributes:{dex:99},autoBuffEnabled:false});
   if(skill==='rolling_cutter')c.gear.weapon={itemId:'infiltrator_1267',refine:0,affixes:[],cards:[]};
   assert.equal(issue('deploy'),null);
   Object.assign(c,fixture.caster,{home:{...fixture.caster},hp:stats(c).hp,sp:stats(c).sp,order:'hold'});
   Object.assign(c,{tactics:{...c.tactics,autoSkill:!manual},autoBattle:{...c.autoBattle,enabled:!manual,wholeMap:true,target:'all',standing:true}});
   const mobs=s.maps[mapId].monsters.filter(m=>!m.isMiniBoss&&!m.isFieldMvp).slice(0,2);
   s.maps[mapId].monsters=mobs;
   const [a,b]=mobs;
   for(const [m,p] of [[a,fixture.visible],[b,fixture.hidden]]){
    Object.assign(m,p,{hp:1e7,timer:100,targetId:null,statuses:{stun:{remaining:15,potency:0,sourceId:c.id}}});
   }
   if(manual){
    assert.equal(issue('manual-hotbar-slot',{slot:0,skillId:skill}),null);
    assert.equal(issue('manual-skill',{skillId:skill,...(manualSkillAim(c,skill)==='enemy'?{targetId:a.id}:{})}),null);
   }
   const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
   for(let i=0;i<60&&!c.skillTimers?.[skill];i++)tick(s,STEP,{idleMaps});
   assert.equal(sight(c,b),false,'the hidden mob never stepped into view');
   assert.ok(c.skillTimers?.[skill]>0,'cast finished');
   assert.ok(a.hp<1e7,'visible enemy took the skill damage');
   assert.equal(b.hp,1e7,'wall blocked all splash damage');
   assert.deepEqual(Object.keys(b.statuses),['stun'],'wall blocked skill statuses as well');
   assert.deepEqual({x:c.x,y:c.y},fixture.caster);
  });
 }
}
