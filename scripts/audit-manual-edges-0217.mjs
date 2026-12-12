import {JOBS,SKILLS,STEP,skillCatalog,isActiveSkill} from '../src/data.js';
import {command,createGame,stats,tick,manualSkillAim,manualGroundReviewTarget} from '../src/sim.js';
const base=createGame(21),mapId='meadow';
const pairing={active:0,passive:0,failures:[]};
for(const job of Object.keys(JOBS))for(const [id] of skillCatalog(job)){
 const c={...base.characters[0],job,level:150,jobLevel:70,skills:{[id]:1},manualHotbar:Array(8).fill(null)};
 const r=command({...base,characters:[c]},{type:'manual-hotbar-slot',ids:[c.id],slot:0,skillId:id});
 const active=isActiveSkill(id);pairing[active?'active':'passive']++;
 if(active?Boolean(r)||c.manualHotbar[0]!==id:!r||manualSkillAim(c,id)!=null)pairing.failures.push({job,id,result:r});
}
function fixture(id){
 const def=SKILLS[id],s=createGame(41),[c,ally]=s.characters;
 Object.assign(c,{job:def.job,level:90,jobLevel:55,skills:{[id]:5,...(id==='ranger_warg_dash'?{warg_mastery:1}:{})},manualHotbar:Array(8).fill(null),activeSkills:[],activeSkill:null});
 const send=(type,extra={})=>command(s,{type,ids:[c.id],...extra});
 let reason=send('party',{ids:[c.id,ally.id]})||send('deploy',{mapId});
 if(reason)throw Error(reason);
 const start={x:-81,y:-36};
 for(const unit of [c,ally])Object.assign(unit,{...start,home:{...start},attackTimer:90,order:'hold',hp:Math.floor(stats(unit).hp*.6),sp:stats(unit).sp,
   autoBuffEnabled:false,autoBattle:{...unit.autoBattle,enabled:false},tactics:{...unit.tactics,autoSkill:false,potionAt:0,spPotionAt:0,retreatAt:0}});
 const m=s.maps[mapId].monsters.find(v=>!v.isElite&&!v.isMiniBoss&&!v.isFieldMvp&&!v.areaMob);
 Object.assign(m,{x:-80,y:-36,hp:50000,timer:85,statuses:{stun:{remaining:20,potency:0,sourceId:c.id}}});s.maps[mapId].monsters=[m];
 const idleMaps=new Set(Object.keys(s.maps).filter(k=>k!==mapId));
 if(id==='ranger_warg_dash'){
  c.wargSummoned=false;
  reason=send('manual-hotbar-slot',{slot:0,skillId:'warg_mastery'})||send('manual-skill',{mapId,skillId:'warg_mastery'});
  if(reason)throw Error(reason);
  for(let j=0;j<25;j++)tick(s,STEP,{idleMaps});
  c.cooldown=0;c.sp=stats(c).sp;
 }
 reason=send('manual-hotbar-slot',{slot:0,skillId:id});
 if(reason)throw Error(reason);
 return {def,s,c,m,start,idleMaps,send};
}
const cases=[];
for(const [id,nearSelf,empty] of [['ranger_warg_dash',true,false],['sc_dimensional_door',true,false],
 ['ranger_detonator',false,false],['so_vacuum',false,true],['gen_illusion_doping',false,true],['so_warmer',false,false],['epiclesis',false,false],
 ['cultivate_plant',false,false],['frost_nova',false,false],['rolling_cutter',false,false]]){
 const f=fixture(id),{s,c,m,start,def,send,idleMaps}=f;
 if(id==='rolling_cutter')c.gear.weapon={itemId:'infiltrator_1267',refine:0,affixes:[],cards:[]};
 if(empty)s.maps[mapId].monsters=[];
 const point=nearSelf?{x:start.x+.1,y:start.y}:{x:m.x,y:m.y};
 const mode=manualSkillAim(c,id), preview=mode==='ground'?manualGroundReviewTarget(s,c,id,point):null;
 s.effects=[];
 const oldHp=m.hp,oldSp=c.sp;
 const error=send('manual-skill',{mapId,skillId:id,...(mode==='ground'?{point}:{})});
 const messages=new Set();
 for(let i=0;i<55;i++){for(const e of s.effects)messages.add(String(e.text||''));tick(s,STEP,{idleMaps});}
 cases.push({id,mode,cells:def.cells,radius:def.radius,explicitOrigin:def.areaOrigin??def.renewal?.origin??null,preview,error,
   changedPosition:Math.hypot(c.x-start.x,c.y-start.y)>.005,hpRemoved:oldHp-m.hp,spConsumed:oldSp-c.sp,
   messages:[...messages].filter(v=>v)});
}
console.log(JSON.stringify({pairing,cases},null,2));
