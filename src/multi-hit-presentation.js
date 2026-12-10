import {DOUBLE_STRAFE_TRAVEL,DOUBLE_STRAFE_HIT_GAP} from './double-strafe-timing.js';
import {sonicBlowDamageFloats} from './sonic-blow-presentation.js';

export const isDoubleStrafe=id=>id==='double_strafe'||id==='rogue_double_strafe';
const lanes=[-1.65,1.65,0,-1.65,1.65,0];
const hitLife=.31,totalLife=.93;
function contact(id,index){
  if(isDoubleStrafe(id))return DOUBLE_STRAFE_TRAVEL+index*DOUBLE_STRAFE_HIT_GAP;
  if(id==='fire_bolt'||id==='cold_bolt')return .28+index*.20;
  if(id==='soul_strike')return .29+index*.055;
  return .055+index*.12;
}

// Collected only after combat accepts a hit. Cap each packet by remaining HP,
// and round cumulative HP so the displayed individual numbers add to the total.
export function recordVolleyDamage(volley,target,amount,critical=false,index=0){
  if(!volley||!(amount>0))return;
  let row=volley.get(target.id);
  if(!row){
    row={x:target.x,y:target.y,damage:0,packets:[]};volley.set(target.id,row);
  }
  const before=Math.round(row.damage);
  row.damage+=amount;
  const delta=Math.round(row.damage)-before;
  if(delta>0)row.packets.push({damage:delta,critical,index});
  row.lethal=amount>=target.hp;
}
export function damageVolleyCue(volley,id,splitSingle=false){
  const targets=[...volley.values()].filter(row=>row.packets.length).map(({x,y,packets,lethal})=>{
    // Low ranks historically resolve one damage calculation for Double
    // Strafe. Split its visual only, keeping both arrows without buffing it.
    if(splitSingle&&!lethal&&packets.length===1&&packets[0].damage>=2){
      const hit=packets[0],first=Math.floor(hit.damage/2);
      packets=[{...hit,index:0,damage:first},{...hit,index:1,damage:hit.damage-first}];
    }
    return {x,y,packets};
  });
  if(!targets.length)return null;
  return {skillId:id,targets};
}
export function damageVolleyDuration(cue){
  return Math.max(...cue.targets.map(t=>contact(cue.skillId,t.packets.at(-1).index)))+.18+totalLife;
}
export function volleyDamageFloats(effect){
  const volley=effect?.damageVolley;
  if(!volley||!(effect.life>0))return [];
  const elapsed=(effect.life0??1.1)-effect.life;
  return volley.targets.flatMap((target,t)=>{
    const make=(suffix,kind,text,delay,duration,extras={})=>({
      id:`volley:${effect.id}:${t}:${suffix}`,mapId:effect.mapId,x:target.x,y:target.y,
      text:String(text),kind,delay,life0:delay+duration,life:delay+duration-elapsed,...extras,
    });
    const hits=target.packets.map((hit,i)=>make(i,'skill-slice',hit.damage,contact(volley.skillId,hit.index),hitLife,
      {lane:lanes[i%lanes.length],skillCrit:hit.critical}));
    const total=target.packets.reduce((sum,hit)=>sum+hit.damage,0);
    return [...hits,make('total','skill-total',total,contact(volley.skillId,target.packets.at(-1).index)+.18,totalLife)]
      .filter(e=>e.life>0);
  });
}

export function expandCombatDamageVolleys(effects){
  return effects.some(e=>e.sonicDamage||e.damageVolley)
    ?effects.flatMap(e=>[e,...sonicBlowDamageFloats(e),...volleyDamageFloats(e)]):effects;
}
