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

// Read-only presentation between server frames. This never alters positions
// in a command, save, receipt, or battle clock.
export function towerPilotPresentation(view,previous,mapId,{blend=1,clearAge=0}={}){
  if(!view)return view;
  const fraction=Math.min(1,Math.max(0,blend)),age=Math.max(0,clearAge);
  if(age>0){
    // The authoritative clock stops on clears. Let only onscreen feedback
    // expire and actors return to idle while the player is choosing Next.
    const effects=view.effects.flatMap(e=>{
      if(!Number.isFinite(e.life))return [];
      const life=e.life-age;
      return life>0?[{...e,life}]:[];
    });
    return {...view,time:view.time+age,effects,
      characters:age<.3?view.characters:view.characters.map(c=>c.mapId===mapId&&c.hp>0?
        {...c,stance:'idle',attackFlash:0,cast:null,targetId:null}:c)};
  }
  if(!previous||fraction>=1||!previous.maps[mapId]||!view.maps[mapId])return view;
  const soften=(actors,prior)=>{
    const byId=new Map(prior.map(u=>[u.id,u]));
    return actors.map(u=>{
      const old=byId.get(u.id);
      if(!old||u.hp<=0||old.hp<=0||u.mapId!==mapId||old.mapId!==mapId)return u;
      const dx=u.x-old.x,dy=u.y-old.y;
      if(!Number.isFinite(dx)||!Number.isFinite(dy)||dx*dx+dy*dy>25||(!dx&&!dy))return u;
      return {...u,x:old.x+dx*fraction,y:old.y+dy*fraction};
    });
  };
  return {...view,characters:soften(view.characters,previous.characters),maps:{...view.maps,[mapId]:{
    ...view.maps[mapId],monsters:soften(view.maps[mapId].monsters,previous.maps[mapId].monsters)}}};
}
