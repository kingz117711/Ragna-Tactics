import {expandSonicBlowDamage} from './sonic-blow-presentation.js';
// Review-only fixture: no player save, no worker API and no live balance edits.
import {createGame,command,stats,tick} from './sim.js';
import {STEP,SKILLS} from './data.js';
import {DARK_ILLUSION_CUE} from './gx-venom.js';
import {performancePower} from './performance-support.js';
import {createRenewalCombatReplay,hasRenewalCombatReplay} from './skill-review-renewal-combat.js';
import {actorPoseForFx} from './skill-actor-presentation.js';

const defaultJobs={comet:'warlock',diamond_dust:'sorcerer',psychic_wave:'sorcerer',focused_arrow_strike:'sniper',tk_counter:'taekwon',swing_dance:'wanderer',severe_rainstorm:'minstrel',sonic_blow:'assassin',meteor_storm:'wizard',blitz_beat:'hunter',falcon_assault:'sniper',warg_strike:'ranger',aimed_bolt:'ranger',
  envenom:'thief',th_throw_stone:'thief',sand_attack:'thief',hiding:'thief',
  enchant_poison:'assassin',grimtooth:'assassin',edp:'assassinCross',soul_destroyer:'assassinCross',meteor_assault_cross:'assassinCross',
  charge_arrow:'archer',arrow_repel:'hunter',frost_nova:'wizard',judex:'archBishop',
  cross_impact:'guillotineCross',rolling_cutter:'guillotineCross',cross_ripper_slasher:'guillotineCross',dark_illusion:'guillotineCross',venom_impression:'guillotineCross'};
export const hasCombatReplay=id=>Object.hasOwn(defaultJobs,id)||hasRenewalCombatReplay(id);
export const falconReplay=id=>id==='blitz_beat'||id==='falcon_assault';
export const companionReplay=id=>falconReplay(id)||id==='warg_strike'||id==='warg_mastery';
export const directionalAssassinReplay=id=>['grimtooth','soul_destroyer','cross_ripper_slasher','dark_illusion'].includes(id);

export function createCombatReplay(id,job,{reverseAim=false}={}){
  if(hasRenewalCombatReplay(id))return createRenewalCombatReplay(id);
  if(!hasCombatReplay(id))return null;
  const mapId='meadow',state=createGame(id==='sonic_blow'?1:41),caster=state.characters[0];
  job||=defaultJobs[id];
  Object.assign(caster,{job,level:70,jobLevel:45,skills:{[id]:SKILLS[id].maxRank,...(job==='ranger'&&companionReplay(id)?{falconry_mastery:1,warg_mastery:1}:falconReplay(id)?{falconry_mastery:1}:{})},activeSkills:[id],activeSkill:id,
    tactics:{...caster.tactics,autoSkill:false},attackTimer:20});
  if(id==='rolling_cutter')caster.gear.weapon={itemId:'infiltrator_1267',refine:0,affixes:[],cards:[]};
  caster.hp=stats(caster).hp;caster.sp=stats(caster).sp;
  const deploy=command(state,{type:'deploy',ids:[caster.id],mapId});
  if(deploy)throw Error(deploy);
  const m=state.maps[mapId].monsters.find(unit=>!unit.isElite&&!unit.isMiniBoss&&!unit.isFieldMvp&&!unit.areaMob);
  const directionCase=directionalAssassinReplay(id);
  const reversed=directionCase&&reverseAim;
  const separation=id==='dark_illusion'?4.3:id==='venom_impression'?3:id==='cross_ripper_slasher'?3.7:id==='grimtooth'?3:id==='soul_destroyer'?1.65:['charge_arrow','arrow_repel','warg_strike','falcon_assault','aimed_bolt','focused_arrow_strike','comet','diamond_dust','psychic_wave'].includes(id)?2.75:id==='th_throw_stone'?3.0:1;
  const casterStart={x:-80+(reversed?separation:-separation),y:-36};
  const targetStart={x:-80,y:-36};
  Object.assign(caster,{...casterStart,home:{...casterStart}});
  Object.assign(m,{...targetStart,home:{...targetStart},hp:10000,timer:70,statuses:{stun:{remaining:7,potency:0,sourceId:caster.id}}});
  state.maps[mapId].monsters=[m];state.effects=[];
  if(id==='cross_ripper_slasher'){
    caster.gear.weapon={itemId:'infiltrator_1267',refine:0,affixes:[],cards:[]};
    caster.skills.rolling_cutter=1;
    caster.activeSkills=['rolling_cutter'];caster.activeSkill='rolling_cutter';
    m.x=casterStart.x+(reversed?-1:1);
    state.seed=41;
    const preparatory=command(state,{type:'focus',ids:[caster.id],targetId:m.id})||command(state,{type:'skill',ids:[caster.id]});
    if(preparatory)throw Error(preparatory);
    for(let i=0;i<Math.ceil(.9/STEP);i++)tick(state,STEP);
    Object.assign(m,targetStart);
    caster.activeSkills=[id];caster.activeSkill=id;
    state.seed=0;state.effects=[];
  }
  if(id==='aimed_bolt')m.statuses.immobilize={remaining:4,potency:0,sourceId:caster.id};
  if(id==='warg_strike'){
    const issue=action=>command(state,{ids:[caster.id],...action});
    const error=issue({type:'manual-hotbar-slot',slot:0,skillId:'warg_mastery'})
      ||issue({type:'manual-skill',mapId,skillId:'warg_mastery'});
    if(error)throw Error(error);
    const idleMaps=new Set(Object.keys(state.maps).filter(key=>key!==mapId));
    for(let i=0;i<100&&caster.cast?.kind==='manual-skill';i++)tick(state,STEP,{idleMaps});
    if(!caster.wargSummoned)throw Error('Warg did not respond to the setup cast.');
    caster.cooldown=0;
    caster.sp=stats(caster).sp;
    state.effects=[];
  }
  const before=m.hp;
  const rejection=command(state,{type:'focus',ids:[caster.id],targetId:m.id})||command(state,{type:'skill',ids:[caster.id]});
  if(rejection)throw Error(rejection);
  const idleMaps=new Set(Object.keys(state.maps).filter(id=>id!==mapId)),scenes=[],seen=new Map();
  const end=id==='meteor_storm'?4:id==='psychic_wave'?3.4:2.4;
  let swingStart=0,lastSwing=0;
  for(let i=0;i<=Math.ceil(end/STEP);i++){
    const time=i*STEP;
    if(caster.attackSwing!==lastSwing){lastSwing=caster.attackSwing;swingStart=time;}
    for(const e of expandSonicBlowDamage(state.effects))if(!seen.has(e.id))seen.set(e.id,{...e,at:time+(e.delay??0)});
    scenes.push({time,effects:state.effects.map(e=>({...e})),meteorStrikes:state.meteorStrikes?.map(e=>({...e})),
      characters:[{id:caster.id,mapId:caster.mapId,hp:caster.hp,x:caster.x,y:caster.y,direction:caster.direction,job:caster.job,skills:caster.skills,activeSkills:caster.activeSkills,buildId:caster.buildId}],
      cast:caster.cast?.remaining>0,swing:caster.attackFlash>0?time-swingStart:null});
    if(i<Math.ceil(end/STEP))tick(state,STEP,{idleMaps});
  }
  const events=[...seen.values()];
  const appliedBuff=(caster.buffTimer>0||performancePower(caster,id)>0)&&SKILLS[id].shape==='buff';
  // Some casts have no cast audio; a contextual status cue is not a cast marker.
  if(!events.some(e=>(e.castName?.casterId===caster.id&&e.castName.label===SKILLS[id].name)||
    e.sound===id||e.pronteraFxId===id))throw Error('No completed cast was observed.');
  const slices=events.filter(e=>e.kind==='skill-slice');
  const targetStageX=reversed?200:id==='meteor_assault_cross'?390:440;
  const pitch=id==='soul_destroyer'?118:67;
  const worldToStage=({x,y})=>({x:targetStageX+(x-targetStart.x)*pitch-(y-targetStart.y)*24,
    y:223-(x-targetStart.x)*10+(y-targetStart.y)*26});
  const sceneAt=elapsed=>scenes[Math.min(scenes.length-1,Math.max(0,Math.floor(elapsed/STEP)))];
  const damage=before-m.hp;
  const summary=id==='venom_impression'&&m.statuses?.venomExposure?'Poison Vulnerable applied. No direct damage.':appliedBuff?(id==='hiding'?'Hiding applied.':SKILLS[id].name+' applied.'):Math.round(damage)+' actual target HP removed.';
  return {mapId,end,events,damage,summary,sceneAt,worldToStage,casterPoint:worldToStage(casterStart),direction:reversed?2:6,
    casterPointAt(elapsed,reduced=false){
      if(id!=='dark_illusion')return worldToStage(casterStart);
      const point=sceneAt(elapsed).characters[0],phase=reduced?1:Math.min(1,elapsed/DARK_ILLUSION_CUE);
      return worldToStage({x:casterStart.x+(point.x-casterStart.x)*phase,y:casterStart.y+(point.y-casterStart.y)*phase});
    },
    actorFxAt(elapsed,reduced=false){const scene=sceneAt(elapsed);return actorPoseForFx(scene.effects,caster.id,mapId,Math.max(0,elapsed-scene.time),reduced);},
    targetPoint:worldToStage(targetStart),poseAt(elapsed){
      const scene=sceneAt(elapsed);
      if(scene.cast)return{motion:'cast',clock:elapsed};
      const hit=id==='sonic_blow'&&slices.findLast(e=>e.at<=elapsed);
      return hit&&elapsed-hit.at<.14?{motion:'attack',clock:elapsed-hit.at+.05}
        :scene.swing!==null?{motion:'attack',clock:scene.swing}:{motion:'idle',clock:0};
    }};
}
