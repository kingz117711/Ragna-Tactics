import {strict as a} from 'node:assert';
import {test} from 'node:test';
import {command,createGame,stats,tick} from '../src/sim.js';
import {SKILLS,STEP} from '../src/data.js';
function run({job='rebellion',distance=2,enabled=true,block=false}={}){
 const s=createGame(41),[c]=s.characters,id='rl_round_trip';
 Object.assign(c,{job,level:145,jobLevel:70,buildId:null,skills:{[id]:5,gun_chain_action:2},activeSkills:[id],activeSkill:id,autoBuffEnabled:false});
 c.gear.weapon={itemId:'armory_weapon_gatling_150',uid:'test-gatling',cards:[],refine:0,affixes:[]};
 const issue=a=>command(s,{ids:['c1'],...a});
 a.equal(issue({type:'deploy',mapId:'meadow'}),null);
 Object.assign(c,{x:-82,y:-36,home:{x:-82,y:-36},hp:stats(c).hp,sp:stats(c).sp,order:'hold',attackTimer:60,
   autoBattle:{...c.autoBattle,enabled:true},tactics:{...c.tactics,autoSkill:enabled}});
 if(block)c.skillTimers={[id]:3};
 const m=s.maps.meadow.monsters.find(v=>v.kind==='poring'&&!v.isElite&&!v.areaMob);
 Object.assign(m,{x:c.x+distance,y:c.y,home:{x:c.x+distance,y:c.y},hp:10000,timer:70,statuses:{stun:{remaining:7,potency:0,sourceId:c.id}}});
 s.maps.meadow.monsters=[m];
 a.equal(issue({type:'resume'}),null);
 const start={x:c.x,y:c.y,sp:c.sp,hp:m.hp};
 const idleMaps=new Set(Object.keys(s.maps).filter(k=>k!=='meadow'));
 let atCast=null;
 for(let i=0;i<9;i++){
   tick(s,STEP,{idleMaps});
   if(!atCast&&s.effects.some(e=>e.castName?.label===SKILLS[id].name))atCast={x:c.x,y:c.y};
 }
 return {atCast,moved:Math.hypot(c.x-start.x,c.y-start.y)>.01,
   hp:m.hp,sp:c.sp,start,status:c.status};
}
for(const job of ['rebellion'])test(job+' fires a ready Round Trip before leaving its valid area',()=>{
 const q=run({job});
 a.deepEqual(q.atCast,{x:q.start.x,y:q.start.y});
 a.ok(q.hp<q.start.hp&&q.sp<q.start.sp);
});
for(const opts of [{distance:3.9},{enabled:false},{block:true}])test('normal backstep remains when Round Trip cannot fire: '+JSON.stringify(opts),()=>{
 const q=run(opts);
 a.equal(q.atCast,null);
 a.equal(q.moved,true);
 a.equal(q.hp,q.start.hp);
 a.equal(q.sp,q.start.sp);
});
