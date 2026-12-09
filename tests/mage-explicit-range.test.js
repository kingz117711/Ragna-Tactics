import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,manualSkillAim,stats,tick} from '../src/sim.js';
import {JOBS,GEAR_ITEMS,SKILLS,MAPS,STEP} from '../src/data.js';
const cases=[
 ['wizard','storm_gust'],['wizard','lord_of_vermilion'],['wizard','meteor_storm'],
 ['highWizard','hw_gravity_field'],['highWizard','hw_stave_crasher'],
 ['warlock','wl_soul_expansion'],['warlock','wl_crimson_rock'],['warlock','wl_hell_inferno'],['warlock','wl_earth_strain'],
 ['sorcerer','so_earth_grave'],['sorcerer','so_varetyr_spear'],['sorcerer','so_cloud_kill'],
 ['royalGuard','rg_cannon_spear','armory_weapon_spear_50'],
];
for(const [job,id,weapon] of cases)test(job+' '+id+' casts from range, rejects beyond reach, and does not extend weapon reach',()=>{
 const s=createGame(170), c=s.characters[0], d=SKILLS[id], mapId='meadow';
 const skills={[id]:5};
 function add(def){for(const [skill,rank] of def.prereq){skills[skill]=Math.max(rank,skills[skill]??0);add(SKILLS[skill]);}}
 add(d);
 Object.assign(c,{job,level:145,jobLevel:JOBS[job].jobLevelCap,skills,activeSkills:[id],activeSkill:id,autoBuffEnabled:false});
 if(weapon){assert.ok(GEAR_ITEMS[weapon]);c.gear.weapon={itemId:weapon,uid:'qa-weapon',refine:0,cards:[],affixes:[]};}
 const issue=(type,extra={})=>command(s,{type,ids:[c.id],mapId,...extra});
 assert.equal(issue('deploy'),null);const statsBefore=stats(c);c.hp=statsBefore.hp;c.sp=statsBefore.sp;
 c.tactics={...c.tactics,autoSkill:true}; c.autoBattle={enabled:true,wholeMap:true,target:'all',radius:32,standing:true};
 const [mob,offLane]=s.maps[mapId].monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
 const pos={x:c.x,y:c.y},reach=d.renewal?.reach??d.reach;
 assert.ok(reach>statsBefore.range);
 const lane=d.renewal?.origin==='lane';
 Object.assign(offLane,{x:pos.x+reach-.4,y:pos.y+(d.renewal?.laneWidth??0)+1.2,hp:1e7,timer:1e6,targetId:null});
 s.maps[mapId].monsters=lane?[mob,offLane]:[mob];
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
 if(lane)assert.equal(offLane.hp,1e7,'the lane does not hit an off-axis target');
 assert.deepEqual({x:c.x,y:c.y},pos);
 const hp=mob.hp; c.tactics.autoSkill=false; c.attackTimer=0; tick(s,STEP,{idleMaps});
 // DoT may tick after auto-skill is turned off; no basic swing may start.
 assert.ok(mob.hp<=hp); assert.equal(c.attackTimer,0);
 assert.equal(stats(c).range,statsBefore.range);
});
