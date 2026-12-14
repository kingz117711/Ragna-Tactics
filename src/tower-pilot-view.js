import {towerLayout,halls} from './challenger-tower/layout.js';

const take={positioner:['x','y','hp','sp','order','status','stance','direction','cast','targetId','attackFlash','moveGlow'],
  enemy:['hp','x','y','kind','stance','direction','statuses','attackFlash']};
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));

// Renderer-only overlay, like the existing solo-MVP view. Never hand this
// view to the account saver; the selected characters live in the server fight.
export function towerPilotView(field,frame){
  if(!field||!frame||!Object.hasOwn(halls,frame.hall))return null;
  const mapId=towerLayout(frame.hall).id;
  const crew=new Map(frame.characters.map(c=>[c.id,c]));
  return {mapId,view:{
    ...field,time:frame.time,
    characters:field.characters.map(c=>{
      const live=crew.get(c.id);
      return live?{...c,...pick(live,take.positioner),mapId}:c;
    }),
    maps:{...field.maps,[mapId]:{id:mapId,telegraph:frame.warning,monsters:frame.enemies.map(m=>({
      ...pick(m,take.enemy),id:m.key,towerId:m.key,towerMaxHp:m.maxHp,mapId
    }))}},
    effects:frame.effects?.filter(e=>e.mapId===mapId)??[]
  }};
}
