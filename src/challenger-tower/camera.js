import {toPlan,toWorld} from './layout.js';

// Coordinates in the masonry model are unforeshortened plan pixels with Z up.
// The same basis feeds the GPU, sprite foot points and inverse ground picking.
export function towerCamera({yaw=-16,pitch=36,zoom=1,distance=2650,centerY=470+90/zoom}={}){
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
  const c=Math.cos(a),s=Math.sin(a),f=Math.sin(b),g=Math.cos(b);
  const basis=[c,s,f,g],scale=.84*zoom,cy=centerY;
  function point(x,y,z=0){
    const right=c*x-s*y,forward=s*x+c*y;
    const depth=g*forward+f*z,k=scale/(1-depth/distance);
    return {x:800+k*right,y:cy+k*(f*forward-g*z),depth,k};
  }
  function pick(x,y){
    const forward=(y-cy)/(scale*f+g*(y-cy)/distance);
    const right=(x-800)*(1-g*forward/distance)/scale;
    return toWorld([c*right+s*forward,-s*right+c*forward]);
  }
  return {basis,scale,distance,cy,point,pick,project:(unit,z=0)=>point(...toPlan(unit),z)};
}

// A near-frontal, slightly lower view for the live battle. The #269 tour
// retains its original angle and optional orbit.
export const towerBattleCamera = () => towerCamera({yaw:-6,pitch:31,zoom:.82,centerY:530});

export function towerWalkFacing(from,to,fromHeight=0,toHeight=0){
  const camera=walkCamera;
  const a=camera.project(from,fromHeight),b=camera.project(to,toHeight);
  // Native sprite directions: 0 down, 2 left, 4 up, 6 right.
  return (Math.round(Math.atan2(a.x-b.x,b.y-a.y)/(Math.PI/4))+8)%8;
}
const walkCamera=towerBattleCamera();
