import {onFloor, clearFloorLine, snapToFloor, planManualRoute} from './dungeon-navigation.js';

const PYRAMID='pyramid-dungeon';
const cache=new WeakMap();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const ordinary=m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp;
const home=m=>m.spawnHome||m.home;

// A displayed hunting marker follows an existing, reachable pack; it never
// mutates the roster, authored landmarks, simulation or checkpoint.
export function fieldHuntMarkers(map,field) {
  if(map?.id!==PYRAMID||!Array.isArray(field?.monsters))return map?.zones||[];
  const roster=field.monsters;
  if(cache.has(roster))return cache.get(roster);
  const zones=map.zones||[];
  const marker=zones.find(zone=>zone.kind==='isis');
  if(!marker)return zones;
  const entry=snapToFloor(map.id,map.deploy);
  const candidates=roster.filter(m=>m.kind===marker.kind&&ordinary(m)&&home(m)&&onFloor(map.id,home(m)))
    .map(m=>{
      const p=home(m);
      // Prefer a quieter pack near the original marker over a slightly
      // closer pull that overlaps another group or a special encounter.
      const nearby=roster.filter(v=>v!==m&&home(v)&&distance(p,home(v))<9&&clearFloorLine(map.id,p,home(v)));
      const pressure=nearby.reduce((sum,v)=>sum+(ordinary(v)?1:3),0);
      return {m,score:distance(p,marker)+pressure*13};
    }).sort((a,b)=>a.score-b.score);
  const chosen=candidates.find(({m})=>{
    const p=home(m);
    const path=planManualRoute(map.id,entry,p);
    return path?.length&&distance(path.at(-1),p)<.1;
  });
  const p=chosen&&home(chosen.m);
  const target=p?zones.map(z=>z===marker?{...z,x:p.x,y:p.y,r:3}:z):zones;
  cache.set(roster,target);
  return target;
}
