// Authoring plane: east is screen right, north is the ascent gate. V is
// unforeshortened. Runtime positions always use the field's x,y world units.
export const toWorld=([u,v])=>({x:(u+v)/44,y:(v-u)/44});
export const toPlan=({x,y})=>[(x-y)*22,(x+y)*22];
const chamfer=(w,h,dx,dy)=>[[-w+dx,-h],[w-dx,-h],[w,-h+dy],[w,h-dy],[w-dx,h],[-w+dx,h],[-w,h-dy],[-w,-h+dy]];
const oval=(n,w,h)=>Array.from({length:n},(_,i)=>{
  const a=(i+.5)*2*Math.PI/n;
  return [Math.sin(a)*w,-Math.cos(a)*h];
});
export const halls={
  vesper:{name:'Vesper Basilica',outline:chamfer(632,470,182,185),seed:610},
  garden:{name:'Rainfall Cloister',outline:[[-290,-480],[290,-480],[548,-315],[642,-96],[642,96],[548,315],[290,480],[-290,480],[-548,315],[-642,96],[-642,-96],[-548,-315]],seed:727},
  forge:{name:'Cinderworks',outline:chamfer(661,465,314,286),seed:867},
  orrery:{name:'Astral Archive',outline:oval(20,647,493),seed:182},
  crown:{name:'Eclipse Throne',outline:oval(12,664,498),seed:411}
};
export function contains(plan,u,v,margin=0){
  return plan.every(([x,y],i)=>{
    const [a,b]=plan[(i+1)%plan.length],dx=a-x,dy=b-y;
    return dx*(v-y)-dy*(u-x)>=margin*Math.hypot(dx,dy);
  });
}
const coordinates=points=>points.map(toWorld);
const layouts=new Map();
export function towerLayout(id){
  if(layouts.has(id))return layouts.get(id);
  const hall=halls[id];
  if(!hall?.outline)throw RangeError('Unknown chamber '+id);
  const step=.5,bounds={x:26,y:26},origin=[-26,-26];
  // One cell of clearance plus a half-body radius against every parapet.
  const walk=Array.from({length:104},(_,j)=>Array.from({length:104},(_,i)=>{
    const xy={x:origin[0]+(i+.5)*step,y:origin[1]+(j+.5)*step};
    return contains(hall.outline,...toPlan(xy),38)?'.':'#';
  }).join(''));
  const anchors={
    party:coordinates([[-70,220],[70,220],[-140,318],[0,318],[140,318]]),
    entry:toWorld([0,362]),gate:toWorld([0,-367]),boss:toWorld([0,-144]),
    north:coordinates([[-102,-300],[102,-300],[-215,-246],[215,-246],[0,-324],[-282,-201],[282,-201]]),
    west:coordinates([[-364,-76],[-435,4],[-358,95],[-492,-98],[-292,23],[-488,106],[-360,-180]]),
    east:coordinates([[364,-76],[435,4],[358,95],[492,-98],[292,23],[488,106],[360,-180]])
  };
  const layout={id:'challenger-'+id,name:hall.name,step,bounds,origin,walk,anchors,
    outline:coordinates(hall.outline),rect:[-700,-300,1400,600]};
  layouts.set(id,layout);
  return layout;
}
export function walkable(layout,{x,y}){
  return layout.walk[Math.floor((y-layout.origin[1])/layout.step)]?.[Math.floor((x-layout.origin[0])/layout.step)]==='.';
}
