// Bake only simulation geometry. Art plates, relief and encounter positions remain authored in world-art.
import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {elevation} from '../src/world-art.js';
const read = path => JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const designs = read('tools/world-art/dungeon-walkways.json');
function inside(x,y,polygon) {
  let hit=false;
  for (let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const [ax,ay]=polygon[i], [bx,by]=polygon[j];
    if ((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax) hit=!hit;
  }
  return hit;
}
const regionalFloors=read('tools/world-art/regional-floors.json');
const fields={};
for (const id of [...Object.keys(designs),...Object.keys(regionalFloors)]) {
  const polygons=designs[id];
  const {bounds,rect,relief,name,levels,entry,hunts,routes}=read('public/assets/world-art/'+id+'/layout.json');
  const rows=regionalFloors[id] || [];
  if (polygons) for (let y=-bounds.y;y<=bounds.y;y++) {
    let row='';
    for(let x=-bounds.x;x<=bounds.x;x++) {
      const u=((x-y)*22-rect[0])*100/rect[2];
      const v=((x+y)*11-elevation(relief,x,y)-rect[1])*100/rect[3];
      row+=polygons.some(p=>inside(u,v,p))?'.':'#';
    }
    rows.push(row);
  }
  // Keep only the component reachable from the entrance, including both hunt pockets.
  const walkable=(x,y)=>rows[y+bounds.y]?.[x+bounds.x]==='.';
  const cells=[];
  for(let y=-bounds.y;y<=bounds.y;y++) for(let x=-bounds.x;x<=bounds.x;x++) if(walkable(x,y)) cells.push({x,y});
  const nearest=point=>cells.reduce((best,p)=>Math.hypot(p.x-point.x,p.y-point.y)<Math.hypot(best.x-point.x,best.y-point.y)?p:best);
  const deploy=nearest(entry), queue=[deploy], seen=new Set([deploy.x+','+deploy.y]);
  for(let i=0;i<queue.length;i++) for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const x=queue[i].x+dx,y=queue[i].y+dy,k=x+','+y;
    if(walkable(x,y)&&!seen.has(k)) { seen.add(k); queue.push({x,y}); }
  }
  for (const h of hunts) {
    const cell=nearest(h);
    assert(seen.has(cell.x+','+cell.y),id+' disconnected '+h.label);
  }
  fields[id]={name,levels,bounds,deploy,road:routes,zones:hunts.map(h=>({...h,...nearest(h)})),
    walk:rows.map((row,j)=>[...row].map((_,i)=>seen.has((i-bounds.x)+','+(j-bounds.y))?'.':'#').join(''))};
}
const file=new URL('../src/dungeon-fields.json',import.meta.url);
const output=JSON.stringify(fields,null,2)+'\n';
if(process.argv.includes('--check')) assert.equal(readFileSync(file,'utf8').replaceAll('\r\n','\n'),output);
else writeFileSync(file,output);
