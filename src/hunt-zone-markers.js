import { ordinaryHuntMarkers } from './ordinary-hunt-markers.js';
import {onFloor, clearFloorLine, snapToFloor, planManualRoute} from './dungeon-navigation.js';

const PYRAMID='pyramid-dungeon';
const OUTER_MAZE='pyramid-1f';
export const PYRAMID_SKELETON_MARKER='Skeleton Hunt';
const cache=new WeakMap();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const ordinary=m=>!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp;
const home=m=>m.spawnHome||m.home;

// A displayed hunting marker follows an existing, reachable pack; it never
// mutates the roster, authored landmarks, simulation or checkpoint.
export function fieldHuntMarkers(map,field) {
  const targeted=ordinaryHuntMarkers(map,field);
  if(targeted)return targeted;
  if(![PYRAMID,OUTER_MAZE].includes(map?.id)||!Array.isArray(field?.monsters))return map?.zones||[];
  const roster=field.monsters;
  if(cache.has(roster))return cache.get(roster);
  const zones=map.zones||[];
  const isOuter=map.id===OUTER_MAZE;
  const marker=zones.find(zone=>zone.kind===(isOuter?'skeleton':'isis'));
  if(!marker)return zones;
  const entry=snapToFloor(map.id,map.deploy);
  const candidates=roster.filter(m=>m.kind===marker.kind&&ordinary(m)&&home(m)&&onFloor(map.id,home(m)))
    .map(m=>{
      const p=home(m);
      // Prefer a quieter pack near the original marker over a slightly
      // closer pull that overlaps another group or a special encounter.
      const nearby=roster.filter(v=>v!==m&&home(v)&&distance(p,home(v))<9&&clearFloorLine(map.id,p,home(v)));
      const pressure=nearby.reduce((sum,v)=>sum+(ordinary(v)?1:3),0);
      // With no ordinary Skeletons near Obelisk Turn, use the shorter
      // accessible approach from the arrival tunnel instead of relocating terrain.
      return {m,score:distance(p,isOuter?entry:marker)+pressure*13};
    }).sort((a,b)=>a.score-b.score);
  const chosen=candidates.find(({m})=>{
    const p=home(m);
    const path=planManualRoute(map.id,entry,p);
    return path?.length&&distance(path.at(-1),p)<.1;
  });
  const p=chosen&&home(chosen.m);
  const target=p?(isOuter?[
    ...zones.map(z=>z===marker?{x:z.x,y:z.y,r:0,label:z.label}:z),
    {x:p.x,y:p.y,r:3,label:PYRAMID_SKELETON_MARKER,kind:marker.kind},
  ]:zones.map(z=>z===marker?{...z,x:p.x,y:p.y,r:3}:z)):zones;
  cache.set(roster,target);
  return target;
}
