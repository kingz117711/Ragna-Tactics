import sizes from './ranger-monster-sizes.json' with {type:'json'};

export const RANGER_ARCHERY_SKILLS=new Set(['double_strafe','arrow_shower','focused_arrow_strike','focused_arrow','arrow_repel','arrow_storm','aimed_bolt']);
export const RANGER_TRAP_SKILLS=new Set(['ankle_snare','skid_trap','land_mine','claymore_trap','cluster_bomb']);
export const wargSkill=id=>id==='warg_strike'||id==='warg_bite';
export const hasWargEntitlement=c=>c.job==='ranger'&&((c.skills?.warg_mastery||c.skills?.warg_strike||0)>0);
// Previously trained Strike already represents a Warg contract. New learners
// summon with Mastery; old saves keep their working skill without an SP tax.
export const wargPresent=c=>hasWargEntitlement(c)&&(c.wargSummoned??(!c.skills?.warg_mastery&&c.skills?.warg_strike>0));
export function aimedBoltStrikes(kind,roll){
  const base=sizes[kind]==='small'?2:sizes[kind]==='large'?4:3;
  return base+Number(roll>=.5);
}
export const trapTraining=c=>c.job==='ranger'?Math.min(10,Math.max(0,Number(c.skills?.trap_research)||0)):0;
export const wargTeeth=c=>Math.min(10,Math.max(0,Number(c.skills?.warg_teeth)||0));
export function unlimitFactor(c){
  if(c.job!=='ranger'||!(c.rangerUnlimit>0))return 0;
  const rank=Math.min(5,Math.max(0,Number(c.skills?.unlimit)||0));
  return rank ? .12+.07*(rank-1) : 0;
}
const lunges=new WeakMap(),traps=new WeakMap();
export const rangerTraps=s=>traps.get(s)||[];
export function placeRangerTrap(s,c,point,rank,power){
  const records=rangerTraps(s),own=records.filter(t=>t.owner===c.id&&t.mapId===c.mapId&&t.expires>s.time);
  if(own.length>=3||own.some(t=>Math.hypot(t.x-point.x,t.y-point.y)<.65))return false;
  const trap={owner:c.id,mapId:c.mapId,x:point.x,y:point.y,rank,power,armed:s.time+.45,expires:s.time+18};
  traps.set(s,[...records,trap]);return true;
}
export function stepRangerTraps(s,keep){
  if(traps.has(s)){
    const next=traps.get(s).filter(keep);
    if(next.length)traps.set(s,next);else traps.delete(s);
  }
}
export function cueWargLunge(c,enemy,time){
  lunges.set(c,{mapId:c.mapId,x:enemy.x,y:enemy.y,at:time});
}
export function wargPose(c,now){
  if(!c.mapId||c.hp<=0||!wargPresent(c))return null;
  const theta=(c.direction||0)*Math.PI/4;
  const idle={x:c.x+.70+Math.cos(theta)*.32,y:c.y+.78+Math.sin(theta)*.32};
  const lunge=lunges.get(c),age=now-(lunge?.at??-Infinity);
  if(lunge?.mapId!==c.mapId||age<0||age>=.62)return {...idle,stance:c.stance==='walk'?'walk':'idle'};
  const t=age<.22?age/.22:age<.34?1:1-(age-.34)/.28;
  return {x:idle.x+(lunge.x-idle.x)*t,y:idle.y+(lunge.y-idle.y)*t,stance:age>=.19&&age<.39?'attack':'walk',elapsed:Math.max(0,age-.19)};
}
