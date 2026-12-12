import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,SKILLS,STEP} from '../src/data.js';
import {clearFloorLine,onFloor,sameFloorRoom} from '../src/dungeon-navigation.js';
import {command,createGame,manualGroundReviewTarget,stats,tick} from '../src/sim.js';
const mapId='labyrinth-outer';
test('Ground preview rejects a real floor wall and agrees with actual Meteor Storm damage',()=>{
 const tiles=[];
 for(const p of [MAPS[mapId].deploy,...MAPS[mapId].zones])
  for(let x=-6;x<=6;x++)for(let y=-6;y<=6;y++){const at={x:p.x+x,y:p.y+y};if(onFloor(mapId,at))tiles.push(at);}
 const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), sight=(a,b)=>clearFloorLine(mapId,a,b);
 let fit;
 for(const c of tiles){
  const near=tiles.filter(p=>gap(c,p)>.7&&gap(c,p)<2.7&&sameFloorRoom(mapId,c,p));
  const yes=near.find(p=>gap(c,p)<1.6&&sight(c,p)),no=near.find(p=>!sight(c,p)&&yes&&!sight(yes,p));
  if(yes&&no){fit={c,yes,no};break;}
 }
 assert.ok(fit,'needs an actual sight-blocking corner between walkable spots');
 const s=createGame(71),c=s.characters[0];
 const issue=(type,extra={})=>command(s,{type,ids:[c.id],mapId,...extra});
 Object.assign(c,{job:'wizard',level:60,jobLevel:45,skills:{meteor_storm:5},activeSkill:'meteor_storm',activeSkills:['meteor_storm'],attributes:{dex:99},autoBuffEnabled:false});
 assert.equal(issue('deploy'),null);
 Object.assign(c,fit.c,{home:{...fit.c},hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:60});
 c.tactics={...c.tactics,autoSkill:false};c.autoBattle={...c.autoBattle,enabled:false};
 assert.equal(issue('manual-hotbar-slot',{slot:0,skillId:'meteor_storm'}),null);
 const mobs=s.maps[mapId].monsters.filter(m=>!m.isMiniBoss&&!m.isFieldMvp).slice(0,2);
 s.maps[mapId].monsters=mobs;
 for(const [m,pt] of [[mobs[0],fit.yes],[mobs[1],fit.no]])Object.assign(m,pt,{hp:1e6,timer:95,targetId:null,statuses:{stun:{remaining:15,potency:0,sourceId:c.id}}});
 const copy=JSON.stringify(s);
 assert.match(manualGroundReviewTarget(s,c,'meteor_storm',fit.no).error,/clear line/i);
 const preview=manualGroundReviewTarget(s,c,'meteor_storm',fit.yes);
 assert.deepEqual(preview,{kind:"attack",point:{...fit.yes,mapId},radius:SKILLS.meteor_storm.radius+.4,ids:[mobs[0].id]});
 assert.equal(JSON.stringify(s),copy,'read-only preview must not change resources or animation');
 assert.equal(issue('manual-skill',{skillId:'meteor_storm',point:fit.yes}),null);
 const idleMaps=new Set(Object.keys(MAPS).filter(x=>x!==mapId));
 for(let i=0;i<100&&!c.skillTimers?.meteor_storm;i++) tick(s,STEP,{idleMaps});
 assert.equal(c.cast,null);
 assert.deepEqual(mobs.filter(m=>m.hp<1e6).map(m=>m.id),preview.ids);
});
