import {mapBounds} from './data.js';
import {clearFloorLine,onFloor,sameFloorRoom} from './dungeon-navigation.js';

export const DARK_ILLUSION_CUE=.12;
export const VENOM_STATUS='venomExposure';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rank5=rank=>Math.max(1,Math.min(5,Math.floor(rank)||1));
export const darkIllusionRange=rank=>2+rank5(rank);
export const venomExposureAtRank=rank=>({seconds:6+2*rank5(rank),potency:5+5*rank5(rank)});
export function venomMultiplier(monster,element){
  if(element!=='poison')return 1;
  const mark=monster.statuses?.[VENOM_STATUS];
  return mark?.remaining>0?1+Math.min(30,Math.max(0,mark.potency||0))/100:1;
}
export function darkIllusionLanding(mapId,caster,target,meleeReach,rank){
  const span=distance(caster,target);
  if(!Number.isFinite(span)||span>darkIllusionRange(rank)+1e-6||
      !sameFloorRoom(mapId,caster,target)||!clearFloorLine(mapId,caster,target))return null;
  if(span<=meleeReach)return {x:caster.x,y:caster.y};
  const bounds=mapBounds(mapId);
  // Follow the same ray; never snap around a corner or past the victim.
  for(const factor of [.76,.60,.45,.30,.20]){
    const t=1-meleeReach*factor/span;
    const dest={x:caster.x+(target.x-caster.x)*t,y:caster.y+(target.y-caster.y)*t};
    if(Math.abs(dest.x)>bounds.x||Math.abs(dest.y)>bounds.y||!onFloor(mapId,dest)||
      !sameFloorRoom(mapId,caster,dest)||!sameFloorRoom(mapId,dest,target)||
      !clearFloorLine(mapId,caster,dest)||!clearFloorLine(mapId,dest,target))continue;
    return dest;
  }
  return null;
}
