// Presentation only: no combat positions, clocks, save data or rewards change.
import {halls,toPlan,toWorld} from './layout.js';
import {towerWalkFacing} from './camera.js';

export function towerStairWalk(characters,hall,kind){
  const lip=Math.max(...halls[hall].outline.map(([,y])=>y));
  const living=characters.filter(c=>c.hp>0);
  const actors=new Map(living.map((c,i)=>{
    const lane=(i-(living.length-1)/2)*37,[u,v]=toPlan(c);
    const from=kind==='entry'?[lane,lip+218]:[u,v];
    const to=kind==='entry'?[u,v]:[lane,-lip-221];
    return [c.id,{from,to,delay:Math.min(i,4)*0.085}];
  }));
  return {actors,lip,kind,duration:kind==='entry'?1.75:2.2,time:0};
}
export function towerStairPose(walk,unit){
  const actor=walk?.actors.get(unit.id);
  if(!actor||unit.hp<=0)return null;
  const p=Math.max(0,Math.min(1,(walk.time-actor.delay)/(walk.duration-actor.delay)));
  const [a,b]=actor.from,[x,y]=actor.to;
  if(p===1&&walk.kind==='entry')return null;
  const u=a+(x-a)*p,v=b+(y-b)*p;
  const step=Math.max(0,Math.min(12,Math.floor((Math.abs(v)-walk.lip)/18)));
  const height=v>walk.lip?-step*8:v< -walk.lip?(step+1)*8:0;
  const facing=towerWalkFacing(toWorld(actor.from),toWorld(actor.to));
  return {...toWorld([u,v]),height,stance:p>0&&p<1?'walk':'idle',direction:facing};
}
