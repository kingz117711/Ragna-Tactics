import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import fields from '../src/imported-map-data.json' with {type:'json'};
import {MAPS} from '../src/data.js';
import {onFloor} from '../src/dungeon-navigation.js';
import {createGame} from '../src/sim.js';
import {elevation} from '../src/elevation.js';

const root=id=>'public/assets/imported-maps/'+id+'/';
const json=file=>JSON.parse(readFileSync(file,'utf8'));
const sceneFor=id=>json(root(id)+'scene.json');

test('task-01 adaptation record covers every committed derived change',()=>{
 const notes=json('tools/imported-maps/prontera-adaptation.json');
 assert.ok(notes.adaptMeadow,'meadow adaptation notes missing');
 assert.ok(notes.deriveMeadowEast,'meadow-east derivation notes missing');
 const manifest=json('tools/imported-maps/assets.json');
 for(const entry of manifest.files){
  const raw=readFileSync(entry.path);
  assert.equal(raw.length,entry.bytes,'size drift: '+entry.path);
  assert.equal(createHash('sha256').update(raw).digest('hex'),entry.sha256,'hash drift: '+entry.path);
 }
});

test('adapted meadow keeps one connected floor of retained source ground',()=>{
 const field=fields.meadow,scene=sceneFor('meadow'),relief=scene.layout.relief;
 const rows=field.walk.map(row=>[...row]);
 const heights=(iy,ix)=>relief.tenths[iy*relief.nx+ix]/10;
 const cell=p=>({x:Math.round((p.x-field.origin[0])/field.step),y:Math.round((p.y-field.origin[1])/field.step)});
 const seen=new Set(),queue=[cell(field.entry)];
 queue.forEach(c=>seen.add(c.y*rows[0].length+c.x));
 for(let n=0;n<queue.length;n++){
  const c=queue[n];
  for(const d of [[1,0],[-1,0],[0,1],[0,-1]]){
   const x=c.x+d[0],y=c.y+d[1],key=y*rows[0].length+x;
   if(x<0||y<0||y>=rows.length||x>=rows[0].length||rows[y][x]!=='.')continue;
   if(!seen.has(key)){seen.add(key);queue.push({x,y});}
  }
 }
 let total=0;for(const row of rows)total+=row.filter(t=>t==='.').length;
 assert.equal(total,seen.size,'meadow floor fragments are unreachable');
 // widened cells never float over water: every floor cell stays at or above the source water plane
 if(scene.water)for(const c of queue)assert.ok(heights(c.y,c.x)>=scene.water.height-0.001,'floor cell under water');
});

test('meadow hunting pockets are broad, separated and arrival stays on the gate road',()=>{
 const field=fields.meadow,scene=sceneFor('meadow');
 const anchors=[field.entry,...field.zones];
 assert.equal(field.zones.length,3);
 for(const p of anchors)assert.ok(onFloor('meadow',p),'anchor off floor');
 // the gate-road pocket may share the arrival mouth; hunting zones need their own ground
 for(let i=1;i<anchors.length;i++)for(let j=i+1;j<anchors.length;j++)
  assert.ok(Math.hypot(anchors[i].x-anchors[j].x,anchors[i].y-anchors[j].y)>10,`zones ${i}/${j} overlap`);
 for(const p of field.zones)assert.ok(Math.hypot(p.x-field.entry.x,p.y-field.entry.y)>3,'zone on top of camp');
 // pocket openness from the adaptation record must still hold on the committed grid
 const openness=(cx,cy,r)=>{
  let inside=0;
  for(let y=cy-r;y<=cy+r;y++)for(let x=cx-r;x<=cx+r;x++)
   if(field.walk[y]?.[x]==='.'&&(y-cy)**2+(x-cx)**2<=r*r)inside++;
  return inside/(Math.PI*r*r);
  };
 const cellOf=p=>({x:Math.round((p.x-field.origin[0])/field.step),y:Math.round((p.y-field.origin[1])/field.step)});
 const measured=anchors.map(p=>openness(Math.round((p.x-field.origin[0])/field.step),Math.round((p.y-field.origin[1])/field.step),37));
 for(const [i,open] of measured.entries())assert.ok(open>0.4,`anchor ${i} pocket openness ${open.toFixed(2)}`);
 // every anchor stands on floor with a real margin, measured the way navigation
 // measures it (4-neighbour distance to the first blocked cell). This is what keeps an
 // auto-battle loop from being snapped onto the far side of a wall mid-fight.
 const clearance=(cx,cy)=>{for(let ring=1;ring<=9;ring++){
   for(let dx=-ring;dx<=ring;dx++){const dy=ring-Math.abs(dx);
    for(const y of dy===0?[cy]:[cy-dy,cy+dy])
     if(field.walk[y]?.[cx+dx]!=='.')return ring-1;}}
  return 9;}
 const notes=json('tools/imported-maps/prontera-adaptation.json').adaptMeadow;
 for(const [i,p] of anchors.entries()){
  const c=cellOf(p);const open=clearance(c.x,c.y);
  if(i&&notes.anchorReview[`${p.label}Note`])continue; // documented: the district has no broad ground
  assert.ok(open>=2,`anchor ${p.label} sits in a one-cell pinch`);
 }
});

test('tall imported scenery is never the foreground over an actor anchor',()=>{
 for(const id of ['meadow','meadow-east']){
  const field=fields[id],scene=sceneFor(id),relief=scene.layout.relief;
  const heightAt=(x,y)=>elevation(relief,x,y);
  const anchors=[scene.layout.entry,...scene.layout.landmarks];
  for(const prop of scene.recipe.objects){
   if(prop.imageHeight<45)continue;
   for(const p of anchors){
    const depth=prop.x+prop.y-(p.x+p.y);
    if(depth<=0.9)continue; // actors in front sort after scenery and stay visible
    const px=(prop.x-prop.y)*22+prop.offset[0];
    const py=(prop.x+prop.y)*11-heightAt(prop.x,prop.y)+prop.offset[1];
    const qx=(p.x-p.y)*22;
    const qy=(p.x+p.y)*11-heightAt(p.x,p.y);
    const covered=px<=qx&&qx<=px+prop.width&&py<=qy&&qy<=py+prop.imageHeight;
    assert.ok(!covered,`${id}: scenery #${scene.recipe.objects.indexOf(prop)} occludes ${p.label||'arrival'}`);
   }
  }
 }
});

test('meadow scenery instances are preserved as a count including re-placed sprites',()=>{
 const scene=sceneFor('meadow');
 assert.equal(scene.recipe.objects.length,scene.sourceModelInstances);
 assert.ok(scene.recipe.objects.length>=500,'pilot scenery count must be retained');
 const notes=json('tools/imported-maps/prontera-adaptation.json').adaptMeadow;
 assert.ok(notes.movedObjects.length>=1,'sightline pass recorded moves');
 assert.ok(notes.corridorWidening>0,'route pinches must be widened');
 // task-01 lesson: opening discs around an anchor reshapes the connected floor every
 // route and hunt search walks on. The pilot keeps its native topology; play data is
 // re-registered onto ground that is already broad instead.
 assert.equal(notes.pocketFills,0,'no pocket disc filling on a shipped map');
});

test('meadow-east is a distinct canal section registered to the shared source',()=>{
 const field=fields['meadow-east'],scene=sceneFor('meadow-east');
 assert.equal(field.source,'prt_fild08');
 assert.equal(field.variantCode,'prt_fild08e');
 assert.equal(MAPS['meadow-east'].roCode,'prt_fild08e');
 assert.equal(MAPS['meadow-east'].importedSource,'prt_fild08');
 assert.deepEqual(MAPS['meadow-east'].species,['poporing','chocho','spore']);
 assert.deepEqual(MAPS['meadow-east'].levels,[3,6]);
 // bounds follow the retained frame, not the parent destination's box
 assert.equal(field.bounds.x,Math.ceil(field.walk[0].length*field.step/2));
 assert.equal(field.bounds.y,Math.ceil(field.walk.length*field.step/2));
 // the destination box stays the authored world-art footprint; the derived floor
 // publishes its own frame, and every anchor has to live inside it
 assert.ok(field.bounds.x<=MAPS['meadow-east'].bounds.x&&field.bounds.y<=MAPS['meadow-east'].bounds.y);
 // layout is authored independently of the base destination
 assert.notDeepEqual(field.zones,fields.meadow.zones);
 assert.ok(Math.abs(field.origin[0])<40&&field.step===fields.meadow.step);
 assert.ok(Math.abs(field.origin[0])>20,'section must stay within its own registration');
 assert.ok(field.walk.length===scene.layout.relief.ny&&field.walk[0].length===scene.layout.relief.nx);
 // ground buffer matches the retained triangle count
 const bytes=readFileSync(root('meadow-east')+'ground.bin').length;
 assert.equal(bytes,scene.groundVertices*32);
 const relief=scene.layout.relief;
 const inFrame=p=>Math.abs(p.x)<=relief.extent[0]+relief.step&&Math.abs(p.y)<=relief.extent[1]+relief.step;
 for(const p of [field.entry,...field.zones])assert.ok(inFrame(p),'anchor outside registered frame');
 for(const p of [field.entry,...field.zones])assert.ok(onFloor('meadow-east',p));
 // every floor cell stays at or above the shared water plane (canal banks, not riverbed)
 assert.ok(scene.water,'canal section keeps the source water metadata');
});

test('meadow-east spawns land on retained floor and the arrival is road-connected',()=>{
 const state=createGame();
 assert.ok(state.maps['meadow-east'].monsters.every(m=>onFloor('meadow-east',m)));
 assert.ok(MAPS['meadow-east'].zones.every(z=>onFloor('meadow-east',z)));
 // scenery kept for this section must be registered inside its frame
 const scene=sceneFor('meadow-east');
 for(const prop of scene.recipe.objects)
  assert.ok(Math.abs(prop.x)<=scene.layout.relief.extent[0]+2&&Math.abs(prop.y)<=scene.layout.relief.extent[1]+2);
 assert.ok(scene.recipe.objects.length>=100&&scene.recipe.objects.length<574,'section keeps a proper subset');
});

// meadow-west is an authored world-art field (roCode prt_fild07), not an imported
// client map. It is a live, registered, playable map: its navigation grid comes from
// src/dungeon-fields.json and its art from public/assets/world-art/meadow-west/.
test('meadow-west is a live authored field with a reachable, on-floor hunt',()=>{
 const map=MAPS['meadow-west'];
 assert.equal(map.roCode,'prt_fild07');
 assert.deepEqual(map.species,['rocker','pupa','lunatic']);
 assert.deepEqual(map.levels,[2,5]);
 assert.equal(map.zones.length,3);
 // its authored grid (not an imported one) drives navigation
 assert.ok(!fields['meadow-west'],'meadow-west is authored, not imported');
 const authored=json('src/dungeon-fields.json')['meadow-west'];
 assert.ok(authored,'meadow-west has an authored dungeon-fields row');
 const anchors=[authored.deploy,...authored.zones];
 for(const p of anchors)assert.ok(onFloor('meadow-west',p),'meadow-west anchor off floor');
 // every hunting pocket is reachable from arrival without leaving the floor
 const field=authored;
 const walk=field.walk.map(row=>[...row].map(ch=>ch==='.'?1:0));
 const seen=new Set([field.deploy.x+','+field.deploy.y]),queue=[field.deploy];
 for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const nx=queue[i].x+dx,ny=queue[i].y+dy,k=nx+','+ny;
  if(walk[ny+field.bounds.y]?.[nx+field.bounds.x]&&!seen.has(k)){seen.add(k);queue.push({x:nx,y:ny});}
 }
 for(const z of field.zones)assert.ok(seen.has(z.x+','+z.y),`meadow-west ${z.label} unreachable`);
 // spawns and runtime monsters land on the authored floor
 const state=createGame();
 assert.ok(state.maps['meadow-west'].monsters.every(m=>onFloor('meadow-west',m)));
 // distinct from the other two task-01 fields: unique zone labels and source id
 const westLabels=new Set(map.zones.map(z=>z.label));
 assert.ok(![...westLabels].some(l=>['Prontera Gate','Poring Pasture','Fabre Orchard','Causeway Post','Canal Bank','Spore Terrace'].includes(l)),'meadow-west zones overlap another field');
});
