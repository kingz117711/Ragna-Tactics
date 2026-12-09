import test from 'node:test';
import assert from 'node:assert/strict';
import {command,createGame,tick,stats} from '../src/sim.js';
import {JOBS,MAPS,STEP} from '../src/data.js';
const drafts=[
 ['soulLinker',['sl_esma','sl_estun'],5.9],
 ['soulReaper',['sre_eswhoo','sre_espa','sre_soul_collection'],6.1],
 ['soulReaper',['sre_esha','sre_soul_collection'],6.1],
 ['soulReaper',['sre_curse_explosion','sre_soul_curse','sre_soul_collection'],6.1],
];
for(const [job,rotation,dist] of drafts)test(job+' '+rotation[0]+' finishes its full auto combo in Stand Still outside basic range',()=>{
 const s=createGame(71),c=s.characters[0],mapId='meadow';
 Object.assign(c,{job,level:125,jobLevel:JOBS[job].jobLevelCap,
 skills:Object.fromEntries(rotation.map(id=>[id,5])),activeSkill:rotation[0],activeSkills:rotation,autoBuffEnabled:false});
 assert.equal(command(s,{type:'deploy',ids:[c.id],mapId}),null);
 const st=stats(c); c.hp=st.hp;c.sp=st.sp;assert.ok(dist>st.range);
 c.tactics={...c.tactics,autoSkill:true};
 Object.assign(c.autoBattle,{enabled:true,wholeMap:true,target:'all',standing:true});
 const m=s.maps[mapId].monsters.find(m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp);
 s.maps[mapId].monsters=[m];const origin=[c.x,c.y];
 Object.assign(m,{x:c.x+dist,y:c.y,hp:1e6,timer:100,targetId:null,statuses:{stun:{remaining:30,potency:0,sourceId:c.id}}});
 const idleMaps=new Set(Object.keys(MAPS).filter(id=>id!==mapId));
 for(let i=0;i<120&&!c.skillTimers?.[rotation[0]];i++)tick(s,STEP,{idleMaps});
 assert.ok(c.skillTimers?.[rotation[0]]>0,JSON.stringify(c.skillTimers));
 assert.ok(m.hp<1e6);
 assert.deepEqual([c.x,c.y],origin);
 assert.equal(c.attackTimer,0);
});
