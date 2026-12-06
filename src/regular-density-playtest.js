// Reversible, synthetic-preview-only field roster. Does not change live population
// or reward tables; never run this on an authenticated player's save.
import {MAPS, MONSTERS, monsterMaxHp} from './data.js';
import {clearFloorLine, onFloor, sameFloorRoom} from './dungeon-navigation.js';

export const DENSE_HUNT_MAPS=Object.freeze(['meadow','prontera-culvert-2f','sphinx-hall']);
export const DENSITY_PREVIEW_VERSION=1;
export function eligibleRegular(m) {
  return !m.isElite&&!m.isMiniBoss&&!m.isFieldMvp&&!MONSTERS[m.kind]?.mvp&&!m.previewDenseMob;
}
function extraSite(map,anchor,occupied,index) {
  let fallback=null;
  for(const r of [1.25,1.8,2.5,3.2,4.5,6,8,12]) {
    for(let j=0;j<20;j++) {
      const a=(j/20+index*0.381966011)*2*Math.PI;
      const p={x:anchor.x+r*Math.cos(a),y:anchor.y+r*Math.sin(a)};
      if (!onFloor(map.id,p)||!sameFloorRoom(map.id,anchor,p)||!clearFloorLine(map.id,anchor,p))continue;
      if (occupied.some(v=>Math.hypot(v.x-p.x,v.y-p.y)<1.05))continue;
      if(Math.hypot(p.x-map.deploy.x,p.y-map.deploy.y)>=3.5)return p;
      fallback??=p;
    }
  }
  return fallback;
}
export function addDensePreviewHunt(state,mapId) {
  if(!DENSE_HUNT_MAPS.includes(mapId)||MAPS[mapId]?.boss)throw new Error('Unsupported density playtest map');
  const map=MAPS[mapId], field=state.maps[mapId];
  if(field.monsters.some(m=>m.previewDenseMob))return 0;
  const base=field.monsters.filter(eligibleRegular);
  const occupied=field.monsters.map(m=>m.spawnHome||m.home||m);
  const additions=base.map((m,i)=>{
    const anchor=m.spawnHome||m.home||m;
    const p=extraSite(map,anchor,occupied,i);
    if(!p)throw new Error('No linked floor site for density fixture: '+map.id+' / '+m.id);
    occupied.push(p);
    const unit={id:'m'+(state.nextId+i),kind:m.kind,mapId,...p,home:{...p},spawnHome:{...p},timer:1,
      respawn:0,targetId:null,statuses:{},stance:'idle',direction:0,attackFlash:0,previewDenseMob:true};
    unit.hp=monsterMaxHp(unit);
    return unit;
  });
  state.nextId+=additions.length;
  field.monsters.push(...additions);
  field.densePreviewVersion=DENSITY_PREVIEW_VERSION;
  return additions.length;
}
