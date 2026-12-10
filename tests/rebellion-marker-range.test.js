import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,stats,tick} from '../src/sim.js';
import {MAPS,STEP} from '../src/data.js';
const marker='rl_crimson_marker',finisher='rl_dragon_tail';
function init(dist,auto){
 const s=createGame(71),c=s.characters[0],mapId='meadow';
 Object.assign(c,{job:'rebellion',level:145,jobLevel:70,buildId:null,
  skills:{[marker]:5,[finisher]:5,gun_tracking:2},activeSkills:[finisher,marker],activeSkill:finisher,autoBuffEnabled:false});
 c.gear.weapon={itemId:'armory_weapon_grenade_150',uid:'test-grenade',cards:[],refine:0,affixes:[]};
 const issue=(type,extra={})=>command(s,{type,ids:[c.id],mapId,...extra});
 assert.equal(issue('deploy'),null);const st=stats(c);c.hp=st.hp;c.sp=st.sp;
 c.tactics={...c.tactics,autoSkill:auto};c.autoBattle={...c.autoBattle,enabled:true,wholeMap:true,target:'all',standing:true};
 const mobs=s.maps[mapId].monsters.filter(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp).slice(0,2);
 const origin=[c.x,c.y];s.maps[mapId].monsters=mobs;
 for(const [i,m] of mobs.entries())Object.assign(m,{x:c.x+dist,y:c.y+i*1.8,hp:1e6,timer:100,targetId:null,statuses:{stun:{remaining:25,potency:0,sourceId:c.id}}});
 const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
 return {c,mobs,issue,origin,tick:()=>tick(s,STEP,{idleMaps})};
}
test('Rebellion opens with Crimson Marker before Dragon Tail hits the marked group',()=>{
 const f=init(7.6,true), [a,b]=f.mobs,order=[];
 for(let i=0;i<60&&!f.c.skillTimers?.[finisher];i++){
  f.tick();
  for(const id of [marker,finisher])if(f.c.skillTimers?.[id]&&!order.includes(id))order.push(id);
 }
 assert.deepEqual(order,[marker,finisher]);
 assert.ok(a.hp<1e6&&b.hp<1e6);
 assert.deepEqual([f.c.x,f.c.y],f.origin);
});
test('Rebellion cannot mark a target beyond the eight-tile skill range',()=>{
 const f=init(8.4,false),sp=f.c.sp;
 assert.equal(f.issue('manual-hotbar-slot',{slot:0,skillId:marker}),null);
 assert.match(f.issue('manual-skill',{skillId:marker,targetId:f.mobs[0].id}),/out of range/i);
 assert.equal(f.c.sp,sp);
});
