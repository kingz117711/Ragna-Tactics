import fields from './dungeon-fields.json' with {type:'json'};

// Derived geometry and destination distance fields are shared by local simulation and the offline worker.
// Save files contain positions and commands only.
const grids=new Map();
function gridFor(id) {
  const field=fields[id];
  if (!field) return null;
  if (grids.has(id)) return grids.get(id);
  const {bounds,walk}=field, width=walk[0].length;
  const cells=[];
  walk.forEach((row,j)=>[...row].forEach((tile,i)=>{
    if(tile==='.') cells.push({x:i-bounds.x,y:j-bounds.y,index:j*width+i});
  }));
  const grid={bounds,walk,width,cells,routes:new Map()};
  grids.set(id,grid);
  return grid;
}
const open=(g,x,y)=>g.walk[y+g.bounds.y]?.[x+g.bounds.x]==='.';
const index=(g,x,y)=>(y+g.bounds.y)*g.width+x+g.bounds.x;

export function onFloor(id,p) {
  const g=gridFor(id);
  return !g || open(g,Math.round(p.x),Math.round(p.y));
}
export function snapToFloor(id,p) {
  if(onFloor(id,p)) return p;
  const g=gridFor(id);
  let nearest, min=Infinity;
  for(const cell of g.cells) {
    const d=(p.x-cell.x)**2+(p.y-cell.y)**2;
    if(d<min) { min=d; nearest=cell; }
  }
  return {x:nearest.x,y:nearest.y};
}
export function randomFloorCell(id, rollA, rollB, bounds = { x: 24, y: 20 }) {
  const g = gridFor(id);
  if (!g || !g.cells.length) {
    return {
      x: (rollA - 0.5) * bounds.x * 1.45,
      y: (rollB - 0.5) * bounds.y * 1.45,
    };
  }
  const idx = Math.min(g.cells.length - 1, Math.max(0, Math.floor(rollA * g.cells.length)));
  const cell = g.cells[idx];
  const jx = (((rollB * 17) % 1) - 0.5) * 0.55;
  const jy = (((rollB * 53) % 1) - 0.5) * 0.55;
  return snapToFloor(id, { x: cell.x + jx, y: cell.y + jy });
}

// Traverse every crossed grid boundary. A diagonal through the corner of two
// blocked cells is blocked too, even at a large simulation timestep.
export function clearFloorLine(id,a,b) {
  const g=gridFor(id);
  if(!g) return true;
  let x=Math.round(a.x),y=Math.round(a.y);
  const endX=Math.round(b.x),endY=Math.round(b.y);
  const dx=b.x-a.x,dy=b.y-a.y,stepX=Math.sign(dx),stepY=Math.sign(dy);
  let tx=dx?(x+stepX*.5-a.x)/dx:Infinity;
  let ty=dy?(y+stepY*.5-a.y)/dy:Infinity;
  if(!open(g,x,y)) return false;
  while(x!==endX || y!==endY) {
    if(x===endX) { y+=stepY; }
    else if(y===endY) { x+=stepX; }
    else if(Math.abs(tx-ty)<1e-9) {
      if(!open(g,x+stepX,y) || !open(g,x,y+stepY)) return false;
      x+=stepX; y+=stepY; tx+=1/Math.abs(dx); ty+=1/Math.abs(dy);
    }
    else if(tx<ty) { x+=stepX; tx+=1/Math.abs(dx); }
    else { y+=stepY; ty+=1/Math.abs(dy); }
    if(!open(g,x,y)) return false;
  }
  return true;
}
const directions=[[1,0],[0,1],[-1,0],[0,-1]];
// Exterior cell edges are shared by the field grid and the enlarged minimap.
export function floorEdges(id) {
  const g=gridFor(id);
  if(!g) return null;
  if(g.edges) return g.edges;
  const edges=[];
  for(const {x,y} of g.cells) {
    for(const [dx,dy] of directions) {
      if(open(g,x+dx,y+dy)) continue;
      const mx=x+dx/2, my=y+dy/2;
      edges.push([mx-dy/2,my+dx/2,mx+dy/2,my-dx/2]);
    }
  }
  g.edges=edges;
  return edges;
}
function routesTo(g,x,y) {
  const goal=index(g,x,y), cached=g.routes.get(goal);
  if(cached) return cached;
  const parent=new Int32Array(g.width*g.walk.length).fill(-1);
  const queue=[goal]; parent[goal]=goal;
  for(let n=0;n<queue.length;n++) {
    const current=queue[n], cx=current%g.width-g.bounds.x,cy=Math.floor(current/g.width)-g.bounds.y;
    for(const [dx,dy] of directions) {
      const nx=cx+dx,ny=cy+dy, next=index(g,nx,ny);
      if(open(g,nx,ny)&&parent[next]===-1) { parent[next]=current; queue.push(next); }
    }
  }
  if(g.routes.size>=24) g.routes.delete(g.routes.keys().next().value);
  g.routes.set(goal,parent);
  return parent;
}
export function routeStep(id,from,target) {
  const g=gridFor(id);
  if(!g) return target;
  const to=snapToFloor(id,target);
  if(clearFloorLine(id,from,to)) return to;
  const parents=routesTo(g,Math.round(to.x),Math.round(to.y));
  let cursor=index(g,Math.round(from.x),Math.round(from.y));
  let corner={x:Math.round(from.x),y:Math.round(from.y)};
  while(parents[cursor]>=0 && parents[cursor]!==cursor) {
    cursor=parents[cursor];
    const p={x:cursor%g.width-g.bounds.x,y:Math.floor(cursor/g.width)-g.bounds.y};
    if(!clearFloorLine(id,from,p)) break;
    corner=p;
  }
  return corner;
}
