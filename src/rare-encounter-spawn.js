import {encounterFloorCells,onFloor} from './dungeon-navigation.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pools=new WeakMap();

function spawnPool(map){
  const entry=map.deploy||map.camp||{x:0,y:0};
  const safe=[entry,map.camp,map.worldGate,map.exit].filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y));
  const {x,y}=map.bounds;
  const buffer=Math.max(7,Math.min(15,Math.min(x,y)*.22));
  const grid=encounterFloorCells(map.id,entry);
  const cells=grid??Array.from({length:625},(_,i)=>({x:(i%25-12)*x/14,y:(Math.floor(i/25)-12)*y/14}));
  const inside=(p,margin)=>safe.every(point=>distance(p,point)>=margin);
  const far=cells.filter(p=>inside(p,buffer));
  // Narrow or unusual maps may have too little terrain beyond the preferred
  // buffer. Keep the actual protected arrival ring even in that case.
  const candidates=far.length>=24?far:cells.filter(p=>inside(p,5));
  // Prefer several cells' worth of floor around the encounter, but don't
  // exclude all narrow sections or choose a position against a wall.
  const open=candidates.filter(p=>[[-.65,0],[.65,0],[0,-.65],[0,.65]].every(([dx,dy])=>onFloor(map.id,{x:p.x+dx,y:p.y+dy})));
  return open.length>=24?open:candidates;
}

export function rareEncounterPosition(map,seed,slot,monsters,returning){
  if(!pools.has(map))pools.set(map,spawnPool(map));
  const pool=pools.get(map);
  if(!pool.length)return null;
  let state=((seed>>>0)^Math.imul(slot+1,0x9e3779b9))>>>0;
  for(const letter of map.id)state=Math.imul(state^letter.charCodeAt(0),0x01000193)>>>0;
  const next=()=>{
    state=(state+0x9e3779b9)>>>0;
    let x=state;
    x=Math.imul(x^(x>>>16),0x21f0aaad);
    x=Math.imul(x^(x>>>15),0x735a2d97);
    return ((x^(x>>>15))>>>0)/0x100000000;
  };
  const old=returning?.home;
  const others=monsters.filter(m=>m!==returning&&m.hp>0&&(m.isMiniBoss||m.isElite||m.isFieldMvp));
  const gap=Math.max(5,Math.min(14,Math.min(map.bounds.x,map.bounds.y)*.18));
  let fallback=null,best=-Infinity;
  for(let i=0;i<48;i++){
    const point=pool[Math.floor(next()*pool.length)];
    const previous=old?distance(point,old):Infinity;
    const neighbors=others.reduce((near,m)=>Math.min(near,distance(point,m.home||m)),Infinity);
    if(previous>=gap&&neighbors>=5)return {x:point.x,y:point.y};
    const score=Math.min(previous,gap)+Math.min(neighbors,5);
    if(score>best){best=score;fallback=point;}
  }
  return fallback&&{x:fallback.x,y:fallback.y};
}
