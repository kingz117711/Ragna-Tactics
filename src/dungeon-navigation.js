import {scaleAuthoredField} from './authored-scale.js';
import fields from './dungeon-fields.json' with {type:'json'};
import {runtimeImportedFields as importedFields} from './native-world-scale.js';
import {halls, towerLayout} from './challenger-tower/layout.js';

// Native imported cells retain their source resolution. All callers use world coordinates.
const grids=new Map();
function gridFor(id) {
  if(grids.has(id))return grids.get(id);
  // Tower masks are already in world units. The navigation grid uses cell
  // centres, whereas the authored tower origin identifies the outer corner.
  const hall=typeof id==='string' && id.startsWith('challenger-') ? id.slice('challenger-'.length) : '';
  const tower=Object.hasOwn(halls,hall) ? towerLayout(hall) : null;
  const source=tower ? {...tower, origin:tower.origin.map(n=>n+tower.step/2)}
    : importedFields[id] || (fields[id] && scaleAuthoredField(id,fields[id]));
  if(!source)return null;
  const {walk,bounds}=source,width=walk[0].length,height=walk.length;
  const step=source.step || 1, origin=source.origin || [-bounds.x,-bounds.y];
  let count=0;
  for(const row of walk)for(let i=0;i<row.length;i++)if(row[i]==='.')count++;
  const cells=new Uint32Array(count);
  let cellOffset=0;
  for(let y=0;y<height;y++)for(let x=0;x<walk[y].length;x++)if(walk[y][x]==='.')cells[cellOffset++]=y*width+x;
  if(!cells.length)throw Error('No walkable cells: '+id);
  const grid={bounds,walk,width,height,step,origin,cells,routes:new Map(),native:Boolean(source.step),paths:new Map()};
  if(source.portals?.length){
    grid.rooms=new Int16Array(width*height).fill(-1);
    const queue=new Int32Array(grid.rooms.length);
    let room=0;
    for(const tile of cells){
      if(grid.rooms[tile]>=0)continue;
      let count=1;queue[0]=tile;grid.rooms[tile]=room;
      for(let n=0;n<count;n++){
        const k=queue[n],x=k%width,y=Math.floor(k/width);
        for(const [dx,dy] of directions){
          const nx=x+dx,ny=y+dy,next=index(grid,nx,ny);
          if(open(grid,nx,ny)&&grid.rooms[next]===-1){grid.rooms[next]=room;queue[count++]=next;}
        }
      }
      room++;
    }
    grid.doors=new Map();
    grid.incomingDoors=new Map();
    for(const portal of source.portals){
      const from=index(grid,...portal.from), to=index(grid,...portal.to);
      grid.doors.set(from,to);
      const incoming=grid.incomingDoors.get(to) || [];
      incoming.push(from);grid.incomingDoors.set(to,incoming);
    }
  }
  grids.set(id,grid);return grid;
}
const cell=(g,p)=>({x:Math.round((p.x-g.origin[0])/g.step),y:Math.round((p.y-g.origin[1])/g.step)});
const world=(g,x,y)=>({x:g.origin[0]+x*g.step,y:g.origin[1]+y*g.step});
const cellPoint=(g,n)=>world(g,n%g.width,Math.floor(n/g.width));
const open=(g,x,y)=>g.walk[y]?.[x]==='.';
const index=(g,x,y)=>y*g.width+x;
export function onFloor(id,p){const g=gridFor(id);if(!g)return true;const q=cell(g,p);return open(g,q.x,q.y);}
// A door is a movement edge, never a combat line. Keep existing behavior on other maps.
export function sameFloorRoom(id,a,b){
  if(!importedFields[id]?.portals?.length)return true;
  const g=gridFor(id),p=cell(g,a),q=cell(g,b);
  return open(g,p.x,p.y)&&open(g,q.x,q.y)&&g.rooms[index(g,p.x,p.y)]===g.rooms[index(g,q.x,q.y)];
}
export function snapToFloor(id,p){
  if(onFloor(id,p))return p;
  const g=gridFor(id);let nearest,min=Infinity;
  if(g.native){
    const q={x:(p.x-g.origin[0])/g.step,y:(p.y-g.origin[1])/g.step};
    const cx=Math.max(0,Math.min(g.width-1,Math.round(q.x))),cy=Math.max(0,Math.min(g.height-1,Math.round(q.y)));
    const offset=Math.max(Math.abs(q.x-cx),Math.abs(q.y-cy));
    const consider=(x,y)=>{if(!open(g,x,y))return;const d=(q.x-x)**2+(q.y-y)**2,i=index(g,x,y);if(d<min||(d===min&&i<nearest?.index)){min=d;nearest={x,y,index:i};}};
    for(let r=0;r<=Math.max(g.width,g.height);r++){
      for(let x=cx-r;x<=cx+r;x++){consider(x,cy-r);if(r)consider(x,cy+r);}
      for(let y=cy-r+1;y<cy+r;y++){consider(cx-r,y);if(r)consider(cx+r,y);}
      // Any unvisited cell is outside this square; stop only with a proven nearer candidate.
      if(nearest&&r+.5>offset&&min<(r+.5-offset)**2)return world(g,nearest.x,nearest.y);
    }
  }
  for(const n of g.cells){const q=cellPoint(g,n),d=(p.x-q.x)**2+(p.y-q.y)**2;if(d<min){min=d;nearest=q;}}
  return {x:nearest.x,y:nearest.y};
}
export function snapToFloorInRoom(id,from,target){
  const floor=snapToFloor(id,target);
  if(sameFloorRoom(id,from,floor))return floor;
  const g=gridFor(id),a=cell(g,from);
  if(!open(g,a.x,a.y))return floor;
  const room=g.rooms[index(g,a.x,a.y)];
  let best=from, cost=Infinity;
  for(const n of g.cells){
    if(g.rooms[n]!==room)continue;
    const candidate=cellPoint(g,n);
    const d=(candidate.x-target.x)**2+(candidate.y-target.y)**2;
    if(d<cost){best=candidate;cost=d;}
  }
  return {x:best.x,y:best.y};
}
export function randomFloorCell(id,a,b,bounds={x:24,y:20}){
  const g=gridFor(id);
  if(!g)return {x:(a-.5)*bounds.x*1.45,y:(b-.5)*bounds.y*1.45};
  const q=cellPoint(g,g.cells[Math.min(g.cells.length-1,Math.max(0,Math.floor(a*g.cells.length)))]);
  return snapToFloor(id,{x:q.x+(((b*17)%1)-.5)*.55*g.step,y:q.y+(((b*53)%1)-.5)*.55*g.step});
}

// A roaming elite or miniboss can turn up in any walkable pocket reachable from entry.
// Cache floor components so repeated respawns do not run pathfinding.
const roamingReachable=new Map();
export function roamingRankedSpawnPoint(id,entry,previous,bounds,rollA,rollB){
  const g=gridFor(id), deploy=snapToFloor(id,entry);
  let points=null;
  if(g){
    const start=cell(g,deploy),first=index(g,start.x,start.y),key=id+':'+first;
    points=roamingReachable.get(key);
    if(!points){
      const seen=new Uint8Array(g.width*g.height),queue=new Uint32Array(g.cells.length);
      const add=(x,y)=>{if(!open(g,x,y))return;const i=index(g,x,y);if(!seen[i]){seen[i]=1;queue[size++]=i;}};
      let size=0;
      add(start.x,start.y);
      for(let i=0;i<size;i++){
        const n=queue[i],x=n%g.width,y=Math.floor(n/g.width);
        add(x+1,y);add(x-1,y);add(x,y+1);add(x,y-1);
        const portal=g.doors?.get(n);
        if(portal!==undefined)add(portal%g.width,Math.floor(portal/g.width));
      }
      points=queue.slice(0,size);roamingReachable.set(key,points);
    }
  }
  const entryGap=Math.min(18,Math.min(bounds.x,bounds.y)*.25);
  const hopGap=Math.min(16,Math.min(bounds.x,bounds.y)*.45);
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  let alternate=null,score=-Infinity;
  for(let i=0;i<32;i++){
    const a=(rollA+i*.618033988749895)%1,b=(rollB+i*.754877666246693)%1;
    const p=points?.length?cellPoint(g,points[Math.min(points.length-1,Math.floor(a*points.length))]):
      {x:(a-.5)*bounds.x*1.8,y:(b-.5)*bounds.y*1.8};
    const fromEntry=d(p,deploy),fromPrev=previous?d(p,previous):fromEntry;
    if((!g||onFloor(id,p))&&fromEntry>=entryGap&&fromPrev>=hopGap)return p;
    if(!g||onFloor(id,p)){
      const prior=Math.min(fromEntry/entryGap,fromPrev/hopGap);
      if(prior>score){score=prior;alternate=p;}
    }
  }
  return alternate??previous??deploy;
}
// Supercover traversal in cell coordinates. Corner cutting remains blocked.
export function clearFloorLine(id,a,b){
  const g=gridFor(id);if(!g)return true;
  const ca={x:(a.x-g.origin[0])/g.step,y:(a.y-g.origin[1])/g.step};
  const cb={x:(b.x-g.origin[0])/g.step,y:(b.y-g.origin[1])/g.step};
  let x=Math.round(ca.x),y=Math.round(ca.y);
  const ex=Math.round(cb.x),ey=Math.round(cb.y),dx=cb.x-ca.x,dy=cb.y-ca.y,sx=Math.sign(dx),sy=Math.sign(dy);
  let tx=dx?(x+sx*.5-ca.x)/dx:Infinity,ty=dy?(y+sy*.5-ca.y)/dy:Infinity;
  if(!open(g,x,y))return false;
  while(x!==ex||y!==ey){
    if(x===ex)y+=sy;
    else if(y===ey)x+=sx;
    else if(Math.abs(tx-ty)<1e-9){if(!open(g,x+sx,y)||!open(g,x,y+sy))return false;x+=sx;y+=sy;tx+=1/Math.abs(dx);ty+=1/Math.abs(dy);}
    else if(tx<ty){x+=sx;tx+=1/Math.abs(dx);}else{y+=sy;ty+=1/Math.abs(dy);}
    if(!open(g,x,y))return false;
  }
  return true;
}
const directions=[[1,0],[0,1],[-1,0],[0,-1]];
export function floorEdges(id){
  const g=gridFor(id);if(!g)return null;if(g.edges)return g.edges;
  const edges=[];
  for(const n of g.cells){const q=cellPoint(g,n),c=cell(g,q);for(const [dx,dy]of directions){
    if(open(g,c.x+dx,c.y+dy))continue;
    const mx=q.x+dx*g.step/2,my=q.y+dy*g.step/2;
    edges.push([mx-dy*g.step/2,my+dx*g.step/2,mx+dy*g.step/2,my-dx*g.step/2]);
  }}
  g.edges=edges;return edges;
}
function routesTo(g,x,y){
  const goal=index(g,x,y);if(g.routes.has(goal))return g.routes.get(goal);
  const parent=new Int32Array(g.width*g.height).fill(-1),queue=new Int32Array(parent.length);let count=1;queue[0]=goal;parent[goal]=goal;
  for(let n=0;n<count;n++){
    const current=queue[n],cx=current%g.width,cy=Math.floor(current/g.width);
    for(const from of g.incomingDoors?.get(current) || []){
      if(parent[from]===-1){parent[from]=current;queue[count++]=from;}
    }
    for(const [dx,dy]of directions){const nx=cx+dx,ny=cy+dy,next=index(g,nx,ny);if(open(g,nx,ny)&&parent[next]===-1){parent[next]=current;queue[count++]=next;}}
  }
  if(g.routes.size>=12)g.routes.delete(g.routes.keys().next().value);
  g.routes.set(goal,parent);return parent;
}
// Bounded per-map cache so frequent movement around the same corners
// doesn't force the offline worker to rerun A* on every revisit.
const NATIVE_PATH_CACHE_ENTRIES=1024, NATIVE_PATH_CACHE_CELLS=65536;
// One bounded synchronous workspace; no search calls another search.
// Epoch stamps distinguish unopened cells without filling the arrays each path.
const NATIVE_PATH_SCRATCH_CELLS=1_000_000;
let nativeScratch=null;
function beginNativeScratch(size){
  if(size>NATIVE_PATH_SCRATCH_CELLS)return null;
  if(!nativeScratch || nativeScratch.seen.length<size){
    nativeScratch={seen:new Uint32Array(size),cost:new Int32Array(size),parent:new Int32Array(size),epoch:0};
  }
  nativeScratch.epoch=(nativeScratch.epoch+1)>>>0;
  if(!nativeScratch.epoch){nativeScratch.seen.fill(0);nativeScratch.epoch=1;}
  return nativeScratch;
}
function nativePath(g,start,dest){
  const goal=index(g,dest.x,dest.y),first=index(g,start.x,start.y);
  const key=first+'/'+goal,cached=g.paths.get(key);
  if(cached)return cached;
  const size=g.width*g.height;
  const work=Number.isInteger(first)&&first>=0&&first<size&&Number.isInteger(goal)&&goal>=0&&goal<size?beginNativeScratch(size):null,heap=[];
  const width=g.width;
  if(work&&g.nativeAdjacency===undefined){
    // Store outgoing edges in the same order as directions: E, S, W, N.
    // Populate from each open destination, even if its neighbor is blocked:
    // the legacy search can begin from a blocked start and leave it.
    g.nativeAdjacency=null;
    if(g.walk.every(row=>row.length===width)){
      const neighbors=new Uint8Array(size);
      for(const n of g.cells){
        const x=n%width;
        if(x>0)neighbors[n-1]|=1;
        if(n>=width)neighbors[n-width]|=2;
        if(x+1<width)neighbors[n+1]|=4;
        if(n+width<size)neighbors[n+width]|=8;
      }
      g.nativeAdjacency=neighbors;
    }
  }
  const adjacent=work&&g.nativeAdjacency;
  const distance=work?null:new Map([[first,0]]),parent=work?null:new Map();
  const { seen, cost: costs, parent: parents, epoch }=work||{};
  if(work){seen[first]=epoch;costs[first]=0;}
  const heuristic=n=>Math.abs(n%g.width-dest.x)+Math.abs(Math.floor(n/g.width)-dest.y);
  function push(n,cost){
    const item={n,cost,score:(cost+heuristic(n))*1000000-cost};let i=heap.length;heap.push(item);
    while(i){const p=(i-1)>>1;if(heap[p].score<=item.score)break;heap[i]=heap[p];i=p;}heap[i]=item;
  }
  function pop(){
    const top=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].score<heap[c].score)c++;if(heap[c].score>=last.score)break;heap[i]=heap[c];i=c;}heap[i]=last;}return top;
  }
  push(first,0);
  while(heap.length){
    const {n,cost}=pop();if(cost!==(work?costs[n]:distance.get(n)))continue;if(n===goal)break;
    if(adjacent){
      const mask=adjacent[n],d=cost+1;
      for(let flag=1;flag<=8;flag*=2)if(mask&flag){
        const v=flag===1?n+1:flag===2?n+width:flag===4?n-1:n-width;
        if(seen[v]!==epoch||d<costs[v]){seen[v]=epoch;costs[v]=d;parents[v]=n;push(v,d);}
      }
      continue;
    }
    const x=n%g.width,y=Math.floor(n/g.width);
    for(const [dx,dy]of directions){const nx=x+dx,ny=y+dy;if(!open(g,nx,ny))continue;const v=index(g,nx,ny),d=cost+1;
      if(work){
        if(seen[v]!==epoch||d<costs[v]){seen[v]=epoch;costs[v]=d;parents[v]=n;push(v,d);}
      }else if(d<(distance.get(v)??Infinity)){distance.set(v,d);parent.set(v,n);push(v,d);}
    }
  }
  const path=[];
  if(work?seen[goal]===epoch:distance.has(goal)){
    let n=goal;path.push(n);
    while(n!==first){n=work?parents[n]:parent.get(n);if(n===undefined)break;path.push(n);}
    path.reverse();
  }
  const result=Int32Array.from(path);
  if(result.length<=NATIVE_PATH_CACHE_CELLS){
    g.cachedPathCells??=0;
    while(g.paths.size>=NATIVE_PATH_CACHE_ENTRIES || g.cachedPathCells+result.length>NATIVE_PATH_CACHE_CELLS){
      const oldest=g.paths.keys().next().value;
      g.cachedPathCells-=g.paths.get(oldest).length;
      g.paths.delete(oldest);
    }
    g.paths.set(key,result);g.cachedPathCells+=result.length;
  }
  return result;
}
export function routeStep(id,from,target){
  const g=gridFor(id);if(!g)return target;
  const to=snapToFloor(id,target);if(clearFloorLine(id,from,to))return to;
  const dest=cell(g,to),start=cell(g,from);
  if(g.doors && !sameFloorRoom(id, from, to)){
    const parents=routesTo(g,dest.x,dest.y);
    let cursor=index(g,start.x,start.y),corner=world(g,start.x,start.y);
    while(parents[cursor]>=0&&parents[cursor]!==cursor){
      const next=parents[cursor];
      if(g.doors.get(cursor)===next){
        // Walk to the entrance first; a teleport is not a clear line of sight.
        if(cursor===index(g,start.x,start.y) && Math.hypot(from.x-corner.x,from.y-corner.y)<1e-6)
          return {...corner,portalExit:world(g,next%g.width,Math.floor(next/g.width))};
        break;
      }
      const p=world(g,next%g.width,Math.floor(next/g.width));
      if(!clearFloorLine(id,from,p))break;
      corner=p;cursor=next;
    }
    return corner;
  }
  if(g.native){
    const path=nativePath(g,start,dest);let corner=world(g,start.x,start.y);
    for(let n=1;n<path.length;n++){const cursor=path[n],p=world(g,cursor%g.width,Math.floor(cursor/g.width));if(!clearFloorLine(id,from,p))break;corner=p;}
    return corner;
  }
  const parents=routesTo(g,dest.x,dest.y);
  let cursor=index(g,start.x,start.y),corner=world(g,start.x,start.y);
  while(parents[cursor]>=0&&parents[cursor]!==cursor){cursor=parents[cursor];const p=world(g,cursor%g.width,Math.floor(cursor/g.width));if(!clearFloorLine(id,from,p))break;corner=p;}
  return corner;
}

// Manual walking keeps the normal pathfinder's topology, but commits to
// visibility-checked straight legs instead of changing corners on every tick.
const SMOOTH_LOOKAHEAD_CELLS=64;
export function planManualRoute(id,from,target) {
  const to=snapToFloor(id,target),g=gridFor(id);
  if(!g)return [to];
  const start=cell(g,from),dest=cell(g,to);
  if(!open(g,start.x,start.y))return null;
  const visible=(a,b)=>sameFloorRoom(id,a,b)&&clearFloorLine(id,a,b);
  if(visible(from,to))return [to];
  const first=index(g,start.x,start.y),goal=index(g,dest.x,dest.y);
  const stepWorld=n=>world(g,n%g.width,Math.floor(n/g.width));
  const usesDoors=g.doors&&!sameFloorRoom(id,from,to);
  let path;
  if(g.native&&!usesDoors)path=nativePath(g,start,dest);
  else {
    const parents=routesTo(g,dest.x,dest.y);
    if(parents[first]<0)return null;
    path=[first];
    while(path.at(-1)!==goal)path.push(parents[path.at(-1)]);
  }
  if(!path.length)return null;

  const waypoints=[];
  let at=from,leg=[];
  const flush=()=>{
    for(let i=0;i<leg.length;){
      let j=leg.length-1;
      // Try the leg endpoint first, then look back over a bounded window to
      // skip short blind patches that otherwise produce zig-zags near walls.
      if(!visible(at,leg[j])){
        j=Math.min(j-1,i+SMOOTH_LOOKAHEAD_CELLS);
        while(j>=i&&!visible(at,leg[j]))j--;
      }
      if(j<i)return false;
      at=leg[j];
      waypoints.push(at);
      i=j+1;
    }
    leg=[];
    return true;
  };

  for(let i=0;i<path.length;i++){
    const n=path[i],next=path[i+1],point=stepWorld(n);
    leg.push(point);
    if(next!==undefined&&g.doors?.get(n)===next){
      if(!flush())return null;
      // This exact directed edge is a teleport, never a sightline shortcut.
      const portalExit=stepWorld(next);
      waypoints.push({...point,portalExit});
      at=portalExit;
    }
  }
  leg.push(to);
  if(!flush())return null;
  return waypoints;
}

// Picking steep imported terrain can have several height intersections. Resolve a
// blocked inverse against visible floor centres in screen space, only on clicks.
export function projectedFloorAt(id, project, target, radius) {
  const g=gridFor(id);if(!g?.native)return null;
  let best=null,distance=radius*radius;
  for(const n of g.cells){
    const cell={...cellPoint(g,n),index:n},at=project(cell),d=(at.x-target.x)**2+(at.y-target.y)**2;
    if(d<distance){distance=d;best={x:cell.x,y:cell.y};}
  }
  return best;
}
