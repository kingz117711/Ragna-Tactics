// Review-only fixture: no player save, no worker API and no live balance edits.
import {createGame,command,stats,tick} from './sim.js';
import {STEP,SKILLS} from './data.js';
import {actorPoseForFx} from './skill-actor-presentation.js';

const defaultJobs={sonic_blow:'assassin',meteor_storm:'wizard',blitz_beat:'hunter',falcon_assault:'sniper',
  envenom:'thief',th_throw_stone:'thief',sand_attack:'thief',hiding:'thief',
  enchant_poison:'assassin',edp:'assassinCross',meteor_assault_cross:'assassinCross'};
export const hasCombatReplay=id=>Object.hasOwn(defaultJobs,id);
export const falconReplay=id=>id==='blitz_beat'||id==='falcon_assault';

export function createCombatReplay(id,job){
  if(!hasCombatReplay(id))return null;
  const mapId='meadow',state=createGame(id==='sonic_blow'?1:41),caster=state.characters[0];
  job||=defaultJobs[id];
  Object.assign(caster,{job,level:70,jobLevel:45,skills:{[id]:SKILLS[id].maxRank,...(falconReplay(id)?{falconry_mastery:1}:{})},activeSkills:[id],activeSkill:id,
    tactics:{...caster.tactics,autoSkill:false},attackTimer:20});
  caster.hp=stats(caster).hp;caster.sp=stats(caster).sp;
  const deploy=command(state,{type:'deploy',ids:[caster.id],mapId});
  if(deploy)throw Error(deploy);
  const m=state.maps[mapId].monsters.find(unit=>!unit.isElite&&!unit.isMiniBoss&&!unit.isFieldMvp&&!unit.areaMob);
  Object.assign(caster,{x:-81,y:-36,home:{x:-81,y:-36}});
  Object.assign(m,{x:-80,y:-36,home:{x:-80,y:-36},hp:10000,timer:70,statuses:{stun:{remaining:7,potency:0,sourceId:caster.id}}});
  state.maps[mapId].monsters=[m];state.effects=[];
  const before=m.hp;
  const rejection=command(state,{type:'focus',ids:[caster.id],targetId:m.id})||command(state,{type:'skill',ids:[caster.id]});
  if(rejection)throw Error(rejection);
  const idleMaps=new Set(Object.keys(state.maps).filter(id=>id!==mapId)),scenes=[],seen=new Map();
  const end=id==='meteor_storm'?4:2.4;
  let swingStart=0,lastSwing=0;
  for(let i=0;i<=Math.ceil(end/STEP);i++){
    const time=i*STEP;
    if(caster.attackSwing!==lastSwing){lastSwing=caster.attackSwing;swingStart=time;}
    for(const e of state.effects)if(!seen.has(e.id))seen.set(e.id,{...e,at:time+(e.delay??0)});
    scenes.push({time:state.time,effects:state.effects.map(e=>({...e})),meteorStrikes:state.meteorStrikes?.map(e=>({...e})),
      characters:[{id:caster.id,mapId:caster.mapId,hp:caster.hp,x:caster.x,y:caster.y,direction:caster.direction,job:caster.job,skills:caster.skills}],
      cast:caster.cast?.remaining>0,swing:caster.attackFlash>0?time-swingStart:null});
    if(i<Math.ceil(end/STEP))tick(state,STEP,{idleMaps});
  }
  const events=[...seen.values()];
  const appliedBuff=caster.buffTimer>0&&SKILLS[id].shape==='buff';
  if(!events.some(e=>e.sound===id))throw Error('No completed cast was observed.');
  const slices=events.filter(e=>e.kind==='skill-slice');
  const worldToStage=({x,y})=>({x:440+(x+80)*67-(y+36)*24,y:223-(x+80)*10+(y+36)*26});
  const sceneAt=elapsed=>scenes[Math.min(scenes.length-1,Math.max(0,Math.floor(elapsed/STEP)))];
  const damage=before-m.hp;
  const summary=appliedBuff?(id==='hiding'?'Hiding applied.':SKILLS[id].name+' applied.'):Math.round(damage)+' actual target HP removed.';
  return {mapId,end,events,damage,summary,sceneAt,worldToStage,casterPoint:worldToStage({x:-81,y:-36}),
    actorFxAt(elapsed,reduced=false){const scene=sceneAt(elapsed);return actorPoseForFx(scene.effects,caster.id,mapId,Math.max(0,elapsed-scene.time),reduced);},
    targetPoint:worldToStage({x:-80,y:-36}),poseAt(elapsed){
      const scene=sceneAt(elapsed);
      if(scene.cast)return{motion:'cast',clock:elapsed};
      const hit=id==='sonic_blow'&&slices.findLast(e=>e.at<=elapsed);
      return hit&&elapsed-hit.at<.14?{motion:'attack',clock:elapsed-hit.at+.05}
        :scene.swing!==null?{motion:'attack',clock:scene.swing}:{motion:'idle',clock:0};
    }};
}
