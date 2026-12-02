// Species-level in-memory scaling prototype; not a recommendation ready to ship.
import {MAPS,MONSTERS} from '../../src/data.js';
const live=new Map();
for(const [mapId,map] of Object.entries(MAPS))for(const id of new Set([...(map.species||[]),map.miniBoss,map.monster].filter(Boolean))){if(!MONSTERS[id])continue;if(!live.has(id))live.set(id,[]);live.get(id).push(mapId);}
const q=x=>'"'+String(x).replaceAll('"','""')+'"';
console.log('id,name,level,kind,current_hp,current_atk,current_base_exp,prototype_hp,prototype_atk,prototype_hp_factor,prototype_atk_factor,maps');
for(const [id,maps] of [...live.entries()].sort((a,b)=>(MONSTERS[a[0]].level||0)-(MONSTERS[b[0]].level||0)||a[0].localeCompare(b[0]))){
 const m=MONSTERS[id],l=m.level||1,h=l>=120?5:l>=80?4:l>=40?3:1,a=l>=120?2.2:l>=80?2:l>=40?1.5:1;
 const type=m.mvp?'mvp':m.miniBoss?'miniboss':'normal';console.log([q(id),q(m.name),l,type,m.hp,m.atk,m.exp,m.mvp?'':Math.round(m.hp*h),m.mvp?'':Math.round(m.atk*a),m.mvp?'':h,m.mvp?'':a,q(maps.join('|'))].join(','));
}
