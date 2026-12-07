import {MAPS,MONSTERS} from './data.js';

export function warlockMvpFocus(job,build,skill,enemy,isPrimaryTarget) {
  if(job!=='warlock'||build!=='wl-tetra'||!isPrimaryTarget||!enemy)return 1;
  const map=Object.hasOwn(MAPS,enemy.mapId)?MAPS[enemy.mapId]:null;
  if(!enemy.isFieldMvp&&!(map?.boss&&map.monster===enemy.kind))return 1;
  // A fully prepared finisher gets a single-target pass only. No splash,
  // ordinary farming or unrelated Warlock build receives the bonus.
  const level=Object.hasOwn(MONSTERS,enemy.kind)?MONSTERS[enemy.kind].level:0;
  return warlockFocusAtLevel(skill,level);
}

function warlockFocusAtLevel(skill,level){
  const tier=Math.min(1,Math.max(0,(level-105)/30));
  const upperTier=Math.min(1,Math.max(0,(level-135)/15));
  if(skill==='wl_tetra_vortex')return 1+tier*2.4+upperTier*.85;
  if(skill==='wl_soul_expansion')return 1+tier*.65;
  return 1;
}

export function warlockBuildFocus(job,build,skill,level,isPrimaryTarget){
  if(job!=='warlock'||build!=='wl-tetra'||!isPrimaryTarget)return 1;
  return warlockFocusAtLevel(skill,level);
}
