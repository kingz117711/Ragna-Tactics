import {AUTHORED_WORLD_SCALE,scalePoint,scaleAuthoredArt} from '../src/authored-scale.js';
import {NATIVE_WORLD_EXPANSION,runtimeImportedFields} from '../src/native-world-scale.js';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import{MAPS}from'../src/data.js';import{createGame}from'../src/sim.js';import{encodeSave,decodeSave}from'../src/persistence.js';import{onFloor}from'../src/dungeon-navigation.js';
const json=f=>JSON.parse(readFileSync(f,'utf8'));
test('playable dimensions retain the PR25 baseline scale except the approved native expansions',()=>{
 const reviewed={...json('tools/imported-maps/byalan-mjolnir.json').maps,...json('tools/imported-maps/payon.json').maps,...json('tools/imported-maps/alberta-islands.json').maps,...json('tools/imported-maps/sunken-ship.json').maps,...json('tools/imported-maps/morroc.json').maps,...json('tools/imported-maps/ant-hell-pyramid.json').maps,...json('tools/imported-maps/geffen-orc.json').maps,...json('tools/imported-maps/aldebaran-glast.json').maps,...json('tools/imported-maps/juno-hugel.json').maps,...json('tools/imported-maps/rachel-lighthalzen.json').maps,...json('tools/imported-maps/west-prontera.json').maps};
 const baseline=json('tools/world-art/pr25-map-baseline.json'),routes=new Set();
 for(const [id,map]of Object.entries(MAPS)){
  const multiplier=['labyrinth-outer','labyrinth-2f','prontera-culvert-4f'].includes(id) ? 3 : reviewed[id] && map.importedSource ? 2*reviewed[id].scale : 2*(AUTHORED_WORLD_SCALE[id]??1);
  const sector=runtimeImportedFields[id]?.section;
  if(sector){
   const [x0,y0,x1,y1]=sector,k=runtimeImportedFields[id].step;
   assert.ok(Math.abs(map.bounds.x-(x1-x0)*k/2)<1e-4,id+' cropped width');
   assert.ok(Math.abs(map.bounds.y-(y1-y0)*k/2)<1e-4,id+' cropped height');
  }else{
   assert.ok(Math.abs(map.bounds.x-baseline[id].bounds.x*multiplier*(NATIVE_WORLD_EXPANSION[id]??1))<1e-6,id+' width');
   assert.ok(Math.abs(map.bounds.y-baseline[id].bounds.y*multiplier*(NATIVE_WORLD_EXPANSION[id]??1))<1e-6,id+' height');
  }
  assert.ok(onFloor(id,map.deploy),id+' portal');
  const layout=map.importedSource?json('public/assets/imported-maps/'+id+'/scene.json').layout:json('public/assets/world-art/'+id+'/layout.json');
  assert.deepEqual(scalePoint(layout.entry,map.importedSource?(NATIVE_WORLD_EXPANSION[id]??1):(AUTHORED_WORLD_SCALE[id]??1)),map.deploy);
  routes.add(JSON.stringify(layout.routes));
 }
 assert.equal(routes.size,81);
});
test('v1 guild coordinates migrate onto the rebuilt floor once and preserve progress',()=>{
 const s=createGame();delete s.geometryVersion;
 s.characters[0].mapId='mjolnir-dead-pit';s.characters[0].x=39;s.characters[0].y=29;
 s.characters[0].home={x:39,y:29};
 const loaded=decodeSave(encodeSave(s)).state;
 assert.equal(loaded.seed,s.seed);assert.deepEqual(loaded.inventory,s.inventory);
 assert.ok(onFloor('mjolnir-dead-pit',loaded.characters[0]));
 assert.ok(onFloor('mjolnir-dead-pit',loaded.characters[0].home));
 assert.deepEqual(decodeSave(encodeSave(loaded)).state.characters,loaded.characters);
});

// Reviewed destinations keep their focal landmark off a hunt pocket's combat
// floor. A tall silhouette inside the pocket hides the monsters the pocket exists
// to farm, and the generator used to accept an anchor whenever `is_walk` was false
// on the notch between two lobes of the floor. Un-reviewed maps keep their
// committed art, so this only asserts the destinations listed here.
const LANDMARK_CLEAR_OF_HUNTS = ['prontera-culvert-2f'];
test('reviewed landmarks stand off the hunt pockets they frame', () => {
  for (const id of LANDMARK_CLEAR_OF_HUNTS) {
    const dir='public/assets/world-art/'+id+'/';
    const {layout}=scaleAuthoredArt(id,json(dir+'layout.json'),json(dir+'surface.json'));
    const focal = new Set(['sluice', 'grate', 'valve', 'arch', 'pavilion', 'mine', 'gears', 'altar']);
    for (const point of layout.landmarks) {
      if (!focal.has(point.prop)) continue;
      for (const pocket of layout.hunts) {
        const distance = Math.hypot(point.x - pocket.x, point.y - pocket.y);
        assert.ok(distance >= pocket.r, `${id}: ${point.name} stands inside ${pocket.label}`);
        assert.ok(!onFloor(id, { x: point.x, y: point.y }), `${id}: ${point.name} is drawn on walkable floor`);
      }
    }
  }
});
test('reviewed landmarks stay outside the pocket even by their drawn footprint', () => {
  // Half the drawn sprite's width, converted back to world units with the
  // renderer's 22-unit horizontal scale, must also clear the pocket edge.
  for (const id of LANDMARK_CLEAR_OF_HUNTS) {
    const dir='public/assets/world-art/'+id+'/';
    const {layout}=scaleAuthoredArt(id,json(dir+'layout.json'),json(dir+'surface.json'));
    const props = json('public/assets/index.json').terrain.props;
    for (const p of layout.props) {
      const rec = props[p.id];
      if (!rec) continue;
      const halfWidth = (p.height * (rec.w / rec.h)) / 44;
      for (const pocket of layout.hunts) {
        const distance = Math.hypot(p.x - pocket.x, p.y - pocket.y);
        assert.ok(distance >= pocket.r + halfWidth * 0.5,
          `${id}: ${p.id} at ${p.x},${p.y} intrudes on ${pocket.label}`);
      }
    }
  }
});

test('the previous authored art is preserved separately from the native sectors',()=>{
 const ids=['arena','ant-hell-hive','orc-altar','biolabs-arcane','biolabs-vanguard','biolabs-crucible'];
 const navigation=json('src/dungeon-fields.json'),signatures=new Set(),palettes=new Set();
 for(const id of ids){
  const base='public/assets/world-art/'+id+'/',art=json(base+'surface.json'),layout=json(base+'layout.json');
  assert.equal(typeof MAPS[id].importedSource,'string');
  assert.equal(typeof art.signature,'string');
  assert.ok(art.signature.length>12);
  signatures.add(art.signature);palettes.add(art.materials.join('/'));
  assert.deepEqual(layout.entry,navigation[id].deploy);
  assert.deepEqual(layout.routes,navigation[id].road);
  assert.deepEqual(layout.hunts.map(({kind,...z})=>z),navigation[id].zones.map(({kind,...z})=>z));
  assert.ok(art.objects.some(o=>o.height>125));
  const scaled=scaleAuthoredArt(id,layout,art).layout;
  for(const landmark of scaled.landmarks){
   assert.ok(scaled.hunts.every(z=>Math.hypot(z.x-landmark.x,z.y-landmark.y)>z.r),id+' open hunting pockets');
  }

  assert.ok(MAPS[id].zones.every(p=>onFloor(id,p)));
  const mask=readFileSync(base+'surface-mask.png');
  assert.equal(mask.toString('hex',0,8),'89504e470d0a1a0a');
 }
 assert.equal(signatures.size,ids.length);
 assert.equal(palettes.size,ids.length);
});

test('all six replacement maps use genuine native sectors, with one simple Labyrinth route',async()=>{
 const {clearFloorLine,routeStep}=await import('../src/dungeon-navigation.js');
 const pairs={arena:'prt_maze03','ant-hell-hive':'anthell02','orc-altar':'orcsdun02',
  'biolabs-arcane':'lhz_dun02','biolabs-vanguard':'lhz_dun03','biolabs-crucible':'lhz_dun03'};
 const seen=new Set();
 for(const [id,source] of Object.entries(pairs)){
  const f=runtimeImportedFields[id],map=MAPS[id];
  const prefix='public/assets/imported-maps/'+id+'/';
  const proof=json(prefix+'provenance.json'),scene=json(prefix+'scene.json');
  assert.equal(map.importedSource,source);
  assert.equal(scene.source,source);
  assert.equal(f.variantCode,map.roCode);
  assert.deepEqual(f.section,proof.section.cells);
  assert.equal(proof.connectedPlayableCells,f.walk.join('').replaceAll('#','').length);
  assert.equal(f.portals,undefined,'simple, connected native sector');
  assert.equal(scene.recipe.objects.length,scene.sourceModelInstances);
  assert.ok(scene.recipe.objects.length>0);
  assert.ok(proof.verifiedSourceFiles.length>=10);
  assert.equal(readFileSync(prefix+'ground.bin').byteLength,scene.groundVertices*32);
  for(const [a,b] of map.zones.flatMap(z=>[[map.deploy,z],[z,map.deploy]])){
   let at=a;
   for(let i=0;i<500&&Math.hypot(at.x-b.x,at.y-b.y)>.01;i++){
    const next=routeStep(id,at,b);
    assert.ok(!next.portalExit&&clearFloorLine(id,at,next)&&onFloor(id,next),id);
    assert.notDeepEqual(at,next,id);
    at=next;
   }
   assert.ok(Math.hypot(at.x-b.x,at.y-b.y)<.02,id+' reached its own hunt');
  }
  seen.add(JSON.stringify(f.walk));
 }
 assert.equal(seen.size,6);
 const sections=['biolabs-vanguard','biolabs-crucible'].map(id=>runtimeImportedFields[id].section);
 assert.ok(sections[0][3]<=sections[1][1],'the two Biolabs 3F sectors must not overlap');
 assert.ok(runtimeImportedFields.arena.walk.join('').replaceAll('#','').length<1000);
 const arena=MAPS.arena;
 const boss=createGame(42).maps.arena.monsters.find(m=>m.kind===arena.monster);
 assert.equal(arena.bossSpawn,undefined,'the new seat must not force combat on deploy');
 assert.equal(arena.importedBossSeat,arena.zones.at(-1));
 assert.ok(onFloor('arena',boss));
 assert.ok(Math.hypot(boss.x-arena.deploy.x,boss.y-arena.deploy.y)<30);
});

test('save from the authored Forge migrates on-floor without resetting its mobs, inventory or encounter progress',()=>{
 const id='orc-altar',s=createGame(42),old=json('src/dungeon-fields.json')[id],hero=s.characters[0];
 delete s.nativeSectionSaveVersion;
 s.milestones.expeditionStep=1;
 const p=scalePoint(old.deploy,AUTHORED_WORLD_SCALE[id]);
 Object.assign(hero,p,{mapId:id,home:p,destination:p,farmCenter:p});
 const m=s.maps[id].monsters[0];
 Object.assign(m,p,{home:p,spawnHome:p,hp:0,rewarded:true,respawn:4.5});
 const loaded=decodeSave(encodeSave(s)).state;
 assert.equal(loaded.nativeSectionSaveVersion,1);
 const c=loaded.characters[0],oldMob=loaded.maps[id].monsters[0];
 assert.ok(Math.hypot(c.x-MAPS[id].deploy.x,c.y-MAPS[id].deploy.y)<1e-5);
 for(const t of [c,c.home,c.destination,c.farmCenter,oldMob,oldMob.home,oldMob.spawnHome])assert.ok(onFloor(id,t));
 assert.deepEqual({id:oldMob.id,hp:oldMob.hp,respawn:oldMob.respawn,rewarded:oldMob.rewarded},{id:m.id,hp:0,respawn:4.5,rewarded:true});
 assert.deepEqual(loaded.inventory,s.inventory);assert.deepEqual(loaded.milestones,s.milestones);
 assert.deepEqual(decodeSave(encodeSave(loaded)).state.maps[id],loaded.maps[id]);
});
