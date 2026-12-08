// QA driver: observes a native telegraph and emits ordinary legal controls.
// It never changes combat values, actor position, elapsed time or victory.
import {fieldMvpZoneContains,fieldMvpZones} from '../../src/field-mvp.js';
import {onFloor,clearFloorLine} from '../../src/dungeon-navigation.js';
export function endgameDriver(mapId,{retrySeals=false}={}){
 const moved=new Set();let warned=false,taunted=false,assigned=false,attempted=false;
 let sealOrderAt=-Infinity,sealProgressAt=-Infinity,lastOccupied=0;
 return function plan(snapshot){
  const {s,bossId,seconds=0}=snapshot,field=s.maps[mapId],telegraph=field.telegraph,crew=s.characters;
  const out=[];
  const focus=(id)=>({type:'focus',ids:[id],individual:true});
  const active=c=>c.hp>0&&c.mapId===mapId&&c.order!=='retreat';
  const alive=crew.filter(active);
  if(!attempted){
   attempted=true;
   for(const member of alive)out.push(focus(member.id));
  }
  if(!telegraph&&warned){
   for(const id of moved)if(alive.some(c=>c.id===id))out.push(focus(id));
   moved.clear();warned=false;taunted=false;assigned=false;
  }
  if(telegraph){
   warned=true;
   if(telegraph.cleaveTarget&&!telegraph.cleaveIntercepted&&!taunted){
    const tank=alive.find(c=>c.job==='royalGuard'&&c.id!==telegraph.cleaveTarget);
    if(tank){out.push({type:'manual-skill',ids:[tank.id],skillId:'provoke'});taunted=true;}
   }
   const zones=fieldMvpZones(telegraph);
   for(const actor of alive){
    if(moved.has(actor.id)||!zones.some(z=>fieldMvpZoneContains(z,actor)))continue;
    const safe=[];
    for(const r of [telegraph.innerRadius?Math.max(.2,telegraph.innerRadius-.8):0,telegraph.radius+.65])if(r)
    for(let i=0;i<24;i++){
     const angle=i*Math.PI*2/24,to={x:telegraph.x+Math.cos(angle)*r,y:telegraph.y+Math.sin(angle)*r};
     if(onFloor(mapId,to)&&clearFloorLine(mapId,actor,to)&&!zones.some(z=>fieldMvpZoneContains(z,to)))safe.push(to);
    }
    const d=p=>Math.hypot(p.x-actor.x,p.y-actor.y);
    const point=safe.sort((a,b)=>d(a)-d(b))[0];
    if(point){out.push({type:'move',ids:[actor.id],individual:true,point});moved.add(actor.id);}
   }
  }
  const seals=snapshot.runtime?.seals;
  if(seals?.phase==='shielded'){
   if(seals.occupied>lastOccupied)sealProgressAt=seconds;
   lastOccupied=seals.occupied;
   // Keep the original assignment trigger. The experiment only adds a
   // retry when the group has stalled and can safely re-enter the seals.
   const stalled=retrySeals&&!telegraph&&seals.occupied<seals.required&&
     seconds-Math.max(sealOrderAt,sealProgressAt)>=10;
   if((!assigned||stalled)&&!moved.size&&alive.length>=4){
    out.push({type:'thanatos-assign-seals',ids:[alive[0].id]});
    assigned=true;sealOrderAt=seconds;
   }
  }
  return out;
 };
}
