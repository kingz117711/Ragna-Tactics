import '../src/challenger-tower/fight.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Renderer,fitZoom,project} from '../src/renderer.js';
import {towerBattleCamera} from '../src/challenger-tower/camera.js';
import {towerStairPose,towerStairWalk} from '../src/challenger-tower/stair-walk.js';
import {halls,towerLayout} from '../src/challenger-tower/layout.js';

test('Tower field perspective matches the authored floor and inverse picks across chambers',()=>{
 for(const hall of Object.keys(halls)){
  const mapId='challenger-'+hall, layout=towerLayout(hall), tower=towerBattleCamera();
  for(const [width,height] of [[310,500],[980,650]]){
   const zoom=fitZoom(mapId,width,height);
   const r=Object.assign(Object.create(Renderer.prototype),{mapId,width,height,
    camera:{x:0,y:-45+12/zoom,zoom},shake:0,fieldArt:{current:{id:mapId,towerCamera:tower,towerModel:{}}}});
   for(const point of Object.values(layout.anchors).flat()){
    const p=tower.project(point), q=r.surface(point.x,point.y), screen=r.screen(point), back=r.world(screen.x,screen.y);
    assert.deepEqual(q,{x:p.x-800,y:p.y-tower.cy});
    assert.ok(Math.hypot(point.x-back.x,point.y-back.y)<1e-8);
    assert.ok(screen.x>=0&&screen.x<=width&&screen.y>=0&&screen.y<=height);
   }
   const pt=layout.anchors.party[0];
   const {scale,offX,offY}=r.minimapTransform({width:220,height:180}), q=project(pt.x,pt.y);
   const back=r.minimapToWorld({width:220,height:180},offX+q.x*scale,offY+q.y*scale);
   assert.ok(Math.hypot(back.x-pt.x,back.y-pt.y)<1e-8);
   const mark=r.minimapCharacterAt({width:220,height:180},offX+q.x*scale,offY+q.y*scale,
     {characters:[{...pt,mapId,id:'athlete'}]});
   assert.equal(mark?.id,'athlete');
   // A delayed or missing plate uses the same camera as the final art, so
   // players can target immediately without an aiming jump as it loads.
   const beforePlate=r.surface(pt.x,pt.y);
   r.fieldArt.current.towerModel=null;
   assert.deepEqual(r.surface(pt.x,pt.y),beforePlate);
   const floor=r.surfaceInverse(beforePlate.x,beforePlate.y);
   assert.ok(Math.hypot(floor.x-pt.x,floor.y-pt.y)<1e-8);
  }
 }
});

test('default battle camera includes the full entry walk and visible ascent in every hall',()=>{
 for(const hall of Object.keys(halls)){
  const lip=Math.max(...halls[hall].outline.map(([,y])=>y)),camera=towerBattleCamera();
  for(const [y,z] of [[lip+218,-96],[-lip-221,104]]){
   const p=camera.point(0,y,z);
   assert.ok(p.y>0&&p.y<940,`${hall} stair is inside the rendered chamber: ${p.y}`);
  }
 }
});

test('heroes face into the chamber on entry and toward the ascent gate after a clear',()=>{
  for(const hall of Object.keys(halls)){
    const camera=towerBattleCamera(), layout=towerLayout(hall);
    const group=layout.anchors.party.map((p,i)=>({...p,id:'c'+i,hp:50}));
    for(const kind of ['entry','ascent']){
      const walk=towerStairWalk(group,hall,kind);
      for(const unit of group){
        walk.time=.65;
        const a=towerStairPose(walk,unit);
        walk.time=.85;
        const b=towerStairPose(walk,unit);
        const dy=camera.project(b,b.height).y-camera.project(a,a.height).y;
        assert.ok(dy<0,kind+' progress is upwards on screen');
        assert.ok([3,4,5].includes(b.direction),kind+' native facing is uphill');
        assert.equal(b.stance,'walk');
      }
    }
  }
});
