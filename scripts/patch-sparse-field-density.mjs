// Audit the 77 non-boss maps on their connected main hunting routes. Append
// extra slots only: earlier authored/area slots keep their save identities.
import {readFileSync,writeFileSync} from 'node:fs';
import {MAPS,mapBounds} from '../src/data.js';
import {createGame} from '../src/sim.js';
import {runtimeImportedFields as imported} from '../src/native-world-scale.js';
import authored from '../src/dungeon-fields.json' with {type:'json'};
import basePlan from '../src/area-hunt-plan.json' with {type:'json'};
import {firstAreaSlot} from '../src/hunt-density.js';
import {scaleAuthoredField} from '../src/authored-scale.js';
import {clearFloorLine,onFloor,routeStep} from '../src/dungeon-navigation.js';

const root=createGame(41,{staticPopulationAnchors:true});
const d2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const round=n=>+n.toFixed(3);
const point=(x,y)=>({x,y});
const clear=(id,p,q,r)=>d2(p,q)<=r*r&&clearFloorLine(id,p,q);
const distance=(a,b)=>Math.sqrt(d2(a,b));
function floor(map){
  const b=mapBounds(map.id),src=imported[map.id]??(authored[map.id]&&scaleAuthoredField(map.id,authored[map.id]));
  if(!src)return {area:Math.round(b.x*b.y*4),sites:Array.from({length:Math.floor(2*b.x/3)},(_,i)=>i*3-Math.floor(b.x))
    .flatMap(x=>Array.from({length:Math.floor(2*b.y/3)},(_,i)=>point(x,i*3-Math.floor(b.y))))
    .filter(p=>d2(p,map.deploy)>=26**2)};
  const {walk,step=1}=src,[ox,oy]=src.origin??[-src.bounds.x,-src.bounds.y];
  const width=walk[0].length,key=(x,y)=>y*width+x,stride=Math.max(1,Math.round(3/step));
  const x=Math.round((map.deploy.x-ox)/step),y=Math.round((map.deploy.y-oy)/step);
  if(walk[y]?.[x]!=='.')return {area:0,sites:[]};
  const portals=new Map((src.portals??[]).map(p=>[key(...p.from),p.to]));
  const queue=[key(x,y)],seen=new Set(queue),sites=[];
  for(let i=0;i<queue.length;i++){
    const at=queue[i],x=at%width,y=Math.floor(at/width),p=point(round(ox+step*x),round(oy+step*y));
    if(x%stride===0&&y%stride===0&&d2(p,map.deploy)>=26**2&&
      [point(p.x-1,p.y),point(p.x+1,p.y),point(p.x,p.y-1),point(p.x,p.y+1)].every(q=>onFloor(map.id,q)))sites.push(p);
    const choices=[[x+1,y],[x-1,y],[x,y+1],[x,y-1]];
    if(portals.has(at))choices.push(portals.get(at));
    for(const [nx,ny] of choices){
      const next=key(nx,ny);
      if(walk[ny]?.[nx]==='.'&&!seen.has(next)){seen.add(next);queue.push(next);}
    }
  }
  return {area:Math.round(queue.length*step**2),sites};
}
function routeSamples(map){
  const ends=[map.deploy,...(map.zones??[])],samples=[];
  for(let i=1;i<ends.length;i++){
    let p=ends[i-1],end=ends[i];
    for(let j=0;j<150&&d2(p,end)>.04;j++){
      const q=routeStep(map.id,p,end);
      if(q.portalExit){p=q.portalExit;continue;}
      const n=distance(p,q);
      if(n<.015)break;
      for(let t=0;t<n;t+=4){
        const s=point(p.x+(q.x-p.x)*t/n,p.y+(q.y-p.y)*t/n);
        if(onFloor(map.id,s)&&!samples.some(v=>d2(v,s)<9))samples.push(s);
      }
      p=q;
    }
  }
  return samples;
}
const plans={},audit=[];
for(const [id,map] of Object.entries(MAPS)){
  if(map.boss)continue;
  const limit=firstAreaSlot(id)+(basePlan[id]?.points.length??0);
  const base=root.maps[id].monsters.filter(m=>!m.areaMob||m.huntPackSlot<limit);
  const anchors=base.filter(m=>!m.isMiniBoss&&!m.isElite&&!m.isFieldMvp).map(m=>m.spawnHome);
  const route=routeSamples(map);
  const coverage=(homes,r)=>route.filter(p=>homes.some(h=>clear(id,p,h,r))).length;
  const before12=coverage(anchors,12),before20=coverage(anchors,20),points=[];
  const low=route.length>=30&&before20/route.length<.75;
  if(id==='forest'||low){
    const {area,sites}=floor(map);
    const target=id==='forest'?84:base.length+Math.max(12,Math.min(54,Math.ceil((route.length*.84-before20)/2.3)));
    const seen12=new Set(route.filter(p=>anchors.some(h=>clear(id,p,h,12))));
    const seen20=new Set(route.filter(p=>anchors.some(h=>clear(id,p,h,20))));
    const options=sites.map(p=>({p,gap:Math.min(...anchors.map(h=>d2(p,h))),
      road12:route.filter(r=>clear(id,p,r,12)),road20:route.filter(r=>clear(id,p,r,20))}));
    for(let i=base.length;i<target;i++){
      let winner,best=-Infinity;
      for(const v of options){
        if(v.gap<3**2)continue;
        const score=v.road12.filter(r=>!seen12.has(r)).length*8+v.road20.filter(r=>!seen20.has(r)).length*14+Math.min(20,Math.sqrt(v.gap))*.36;
        if(score>best){best=score;winner=v;}
      }
      if(!winner)throw Error(id+' cannot fit requested density safely');
      const p=winner.p;points.push([p.x,p.y]);anchors.push(p);
      for(const r of winner.road12)seen12.add(r);
      for(const r of winner.road20)seen20.add(r);
      for(const v of options)v.gap=Math.min(v.gap,d2(v.p,p));
    }
    plans[id]={area,points};
  }
  audit.push({id,totalBefore:base.length,totalAfter:base.length+points.length,routeSamples:route.length,before12,before20,after12:coverage(anchors,12),after20:coverage(anchors,20)});
}
const data=JSON.stringify(plans,null,2)+'\n';
const output=new URL('../src/area-hunt-density-v2.json',import.meta.url);
if(process.argv.includes('--check')){
  if(readFileSync(output,'utf8')!==data)throw Error('Density supplement differs from native map audit.');
}else writeFileSync(output,data);
console.log(JSON.stringify(audit,null,2));
