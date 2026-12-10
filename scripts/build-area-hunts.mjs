import {readFileSync,writeFileSync} from 'node:fs';
import {MAPS,mapBounds} from '../src/data.js';
import {createGame} from '../src/sim.js';
import {runtimeImportedFields as imported} from '../src/native-world-scale.js';
import authored from '../src/dungeon-fields.json' with {type:'json'};
import {scaleAuthoredField} from '../src/authored-scale.js';
import {clearFloorLine,onFloor,routeStep} from '../src/dungeon-navigation.js';

const root=createGame(41,{staticPopulationAnchors:true}),plans={};
const d2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const pair=p=>[+p.x.toFixed(3),+p.y.toFixed(3)];
const point=(x,y)=>({x,y});
const radius=26, unitsPerMonster=492;
// Payon Forest has long hunt routes through a small connected-floor footprint.
const minimumPopulation={forest:48};
// On re-generation, ignore slots from the existing area plan. Old preview
// populations (including the two manually tuned maps) remain the baseline.
const preceding=id=>root.maps[id].monsters.filter(m=>m.areaMob!==true);
function grid(id){
  if(imported[id])return imported[id];
  if(authored[id])return scaleAuthoredField(id,authored[id]);
  const b=mapBounds(id),y=Math.floor(b.y),x=Math.floor(b.x);
  return {walk:Array.from({length:y*2+1},()=>'.'.repeat(x*2+1)),origin:[-x,-y],step:1};
}
function floor(map){
  const source=grid(map.id),{walk,step=1}=source,b=mapBounds(map.id);
  const [ox,oy]=source.origin??[-source.bounds?.x||-b.x,-source.bounds?.y||-b.y];
  const width=walk[0].length;
  const key=(x,y)=>y*width+x;
  const x=Math.round((map.deploy.x-ox)/step),y=Math.round((map.deploy.y-oy)/step);
  if(walk[y]?.[x]!=='.')return {area:0,sites:[]};
  const portals=new Map((source.portals??[]).map(p=>[key(...p.from),p.to]));
  const queue=[key(x,y)],seen=new Set(queue),sites=[],stride=Math.max(1,Math.round(3/step));
  for(let i=0;i<queue.length;i++){
    const at=queue[i],x=at%width,y=Math.floor(at/width),p=point(ox+step*x,oy+step*y);
    if(x%stride===0&&y%stride===0&&d2(p,map.deploy)>=radius**2&&
      [point(p.x-1,p.y),point(p.x+1,p.y),point(p.x,p.y-1),point(p.x,p.y+1)].every(q=>onFloor(map.id,q))){
      const coords=pair(p);sites.push(point(...coords));
    }
    const choices=[[x+1,y],[x-1,y],[x,y+1],[x,y-1]];
    if(portals.has(at))choices.push(portals.get(at));
    for(const [nx,ny] of choices){
      const next=key(nx,ny);
      if(walk[ny]?.[nx]==='.'&&!seen.has(next)){seen.add(next);queue.push(next);}
    }
  }
  return {area:Math.round(queue.length*step**2),sites};
}
function walkRoutes({id,deploy,zones}){
  const steps=[],ends=[deploy,...(zones??[])];
  const segments=ends.slice(1).map((p,i)=>[ends[i],p]);
  if(ends.length>3)segments.push([ends[1],ends.at(-1)]);
  for(const [start,end] of segments){
    let p=start;
    for(let i=0;i<170&&d2(p,end)>.1;i++){
      const q=routeStep(id,p,end);
      if(q.portalExit){p=q.portalExit;continue;}
      const length=Math.sqrt(d2(p,q));
      if(length<.015)break;
      for(let n=0;n<length;n+=8)steps.push(point(p.x+(q.x-p.x)*n/length,p.y+(q.y-p.y)*n/length));
      p=q;
    }
  }
  return steps.filter(p=>d2(p,deploy)>=radius**2);
}
for(const [id,map] of Object.entries(MAPS)){
  if(map.boss||!map.species?.length||['meadow-west','orc-village'].includes(id))continue;
  const {area,sites}=floor(map),base=preceding(id),target=Math.max(base.length,minimumPopulation[id]??0,Math.min(220,Math.round(area/unitsPerMonster)));
  const count=target-base.length;
  if(!count)continue;
  const road=walkRoutes(map),homes=base.map(m=>m.spawnHome);
  const seen=new Set(road.filter(p=>homes.some(q=>d2(p,q)<=12**2&&clearFloorLine(id,p,q))));
  const candidates=sites.map(p=>({p,gap:homes.reduce((d,q)=>Math.min(d,d2(p,q)),Infinity),
    road:road.filter(q=>d2(p,q)<=12**2&&clearFloorLine(id,p,q))}));
  const packCount=Math.floor(count*.4/3),points=[];
  const put=p=>{
    points.push(pair(p));
    for(const c of candidates)c.gap=Math.min(c.gap,d2(c.p,p));
    for(const q of road)if(d2(p,q)<=12**2&&clearFloorLine(id,p,q))seen.add(q);
  };
  const choose=(options,minGap)=>{
    let winning,score=-Infinity;
    for(const c of options){
      if(c.gap<minGap**2)continue;
      const weight=Math.min(50,Math.sqrt(c.gap))+7*c.road.filter(p=>!seen.has(p)).length;
      if(weight>score){winning=c.p;score=weight;}
    }
    return winning;
  };
  const packSpots=p=>{
    const spots=[p];
    for(let i=0;i<16&&spots.length<3;i++){
      const a=i*Math.PI/8,q=point(...pair(point(p.x+3*Math.cos(a),p.y+3*Math.sin(a))));
      if(d2(q,map.deploy)>=radius**2&&spots.every(v=>d2(v,q)>=2.45**2)&&onFloor(id,q)&&clearFloorLine(id,p,q))spots.push(q);
    }
    return spots;
  };
  for(let i=0;i<packCount;i++){
    const center=choose(candidates.filter(c=>c.gap>=6**2&&packSpots(c.p).length===3),6);
    if(!center)break;
    packSpots(center).forEach(put);
  }
  const firstRoamer=points.length;
  while(points.length<count){
    const single=choose(candidates,3.25)??choose(candidates,1.25);
    if(!single)break;
    put(single);
  }
  if(points.length!==count)throw Error(id+': not enough safe sites ('+points.length+'/'+count+')');
  plans[id]={area,firstRoamer,points};
}
const file=new URL('../src/area-hunt-plan.json',import.meta.url);
const json='{\n'+Object.entries(plans).map(([id,row])=>'  '+JSON.stringify(id)+': '+JSON.stringify(row)).join(',\n')+'\n}\n';
if(process.argv.includes('--check')){
  if(readFileSync(file,'utf8')!==json)throw Error('Area hunt plan differs from native floor data.');
}else writeFileSync(file,json);
console.log(Object.keys(plans).length+' maps, '+Object.values(plans).reduce((n,v)=>n+v.points.length,0)+' new regular mobs');
