import {areaSlotPoint} from './hunt-density.js';
import oldFields from './dungeon-fields.json' with {type:'json'};
import {AUTHORED_WORLD_SCALE} from './authored-scale.js';
import {runtimeImportedFields} from './native-world-scale.js';
import {snapToFloor} from './dungeon-navigation.js';

export const NATIVE_SECTION_SAVE_VERSION=2;
export const isNativeSection=id=>Boolean(id&&runtimeImportedFields[id]?.section);

// Old saves used a different authored coordinate grid. Transfer the local
// offset from the closest corresponding entrance or hunting area, and then
// clamp onto the verified source floor. Preserve the encounter and loot state.
export function migrateNativeSections(state,authoredScaled,populatedOnLoad) {
  const already=state.nativeSectionSaveVersion??0;
  const needsMigration=id=>isNativeSection(id)&&(runtimeImportedFields[id].sectionSaveVersion??1)>already;
  const move=(id,p)=>{
    if(!p||!needsMigration(id))return p;
    const old=oldFields[id],next=runtimeImportedFields[id];
    const s=authoredScaled?(AUTHORED_WORLD_SCALE[id]??1):1;
    const a=[old.deploy,...old.zones],b=[next.entry,...next.zones];
    let best=0, d=Infinity;
    for(let i=0;i<a.length;i++){
      const q=Math.hypot(p.x-a[i].x*s,p.y-a[i].y*s);
      if(q<d){best=i;d=q;}
    }
    const target={x:b[best].x+Math.max(-4,Math.min(4,p.x-a[best].x*s)),
                  y:b[best].y+Math.max(-4,Math.min(4,p.y-a[best].y*s))};
    return {...p,...snapToFloor(id,target)};
  };
  for(const c of state.characters){
    if(!needsMigration(c.mapId))continue;
    Object.assign(c,move(c.mapId,c));
    for(const key of ['home','farmCenter','destination'])if(c[key])c[key]=move(c.mapId,c[key]);
  }
  for(const [id,field] of Object.entries(state.maps)){
    if(!needsMigration(id)||populatedOnLoad.has(id))continue;
    if(field.telegraph)field.telegraph=move(id,field.telegraph);
    for(const m of field.monsters){
      const position=m.areaMob && id==='prontera-culvert-2f' ? areaSlotPoint(id,m.huntPackSlot) : null;
      if(position){
        const [x,y]=position;
        Object.assign(m,{x,y,home:{x,y},spawnHome:{x,y}});
        continue;
      }
      Object.assign(m,move(id,m));
      for(const key of ['home','spawnHome'])if(m[key])m[key]=move(id,m[key]);
    }
  }
}
