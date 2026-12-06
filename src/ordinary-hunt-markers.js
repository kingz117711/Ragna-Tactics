// Dedicated guides for verified ordinary packs. Map art, landmarks and
// simulation spawn positions remain the source of truth and are not moved.
import {onFloor, planManualRoute, snapToFloor} from './dungeon-navigation.js';

export const ORDINARY_HUNTS=Object.freeze({
  forest:Object.freeze({kind:'spore',label:'Spore Hunt'}),
  'forest-bamboo':Object.freeze({kind:'woodie',label:'Woodie Hunt'}),
  'sphinx-hall':Object.freeze({kind:'whisper',label:'Whisper Hunt'}),
  'rachel-sanctuary':Object.freeze({kind:'wraith',label:'Wraith Hunt'}),
  'magma-2f':Object.freeze({kind:'magmaring',label:'Magmaring Hunt'}),
});
const cache = new WeakMap();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function ordinaryHuntMarkers(map,field){
  const plan=map&&Object.hasOwn(ORDINARY_HUNTS,map.id)&&ORDINARY_HUNTS[map.id];
  if(!plan)return null;
  const roster=field?.monsters, zones=map.zones||[];
  if(!Array.isArray(roster))return zones;
  const prior=cache.get(roster);
  if(prior?.map===map&&prior.count===roster.length)return prior.markers;
  const landmark=zones.find(z=>z.kind===plan.kind);
  if(!landmark)return zones;
  const entry=snapToFloor(map.id,map.deploy);
  const candidates=roster
    .filter(m=>m.kind===plan.kind&&!m.isElite&&!m.isMiniBoss&&!m.isFieldMvp)
    .map(m=>m.spawnHome||m.home)
    .filter(p=>p&&onFloor(map.id,p))
    .sort((a,b)=>distance(a,landmark)-distance(b,landmark)||distance(a,entry)-distance(b,entry));
  const target=candidates.find(p=>{
    const path=planManualRoute(map.id,entry,p);
    return path?.length&&distance(path.at(-1),p)<.1;
  });
  const markers=zones.map(z=>z===landmark?{x:z.x,y:z.y,r:0,label:z.label}:z);
  if(target)markers.push({x:target.x,y:target.y,r:3,kind:plan.kind,label:plan.label});
  cache.set(roster,{map,count:roster.length,markers});
  return markers;
}
