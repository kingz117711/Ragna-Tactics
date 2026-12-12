// Field motifs share a four-step colour ramp and the same blade lighting as GX.
export {glow,cut,arc,spark,spray} from './assassin-light.js';
export const tones={
  blue:['#071836','#1458c2','#54ceff','#efffff'],
  wind:['#002439','#02878c','#56ffe1','#f0ffcf'],
  fire:['#320821','#e41b28','#ff8b19','#fffbab'],
  red:['#29052b','#9e1145','#ff3266','#fff1c8'],
  ice:['#161963','#156bea','#40f3ff','#f8ffff'],
  storm:['#16104b','#5833db','#907bff','#ceffff'],
  soul:['#130625','#6710c4','#d257ff','#fff2ff'],
  gold:['#331222','#c55810','#ffb934','#fff8b5'],
  holy:['#401f44','#e6892b','#ffdf7b','#fffff6'],
  life:['#043538','#03987d','#58ffc4','#fcffb6'],
  song:['#360932','#b42485','#ff79da','#fff5ca'],
  earth:['#27142a','#934428','#ec9841','#ffedaf'],
  acid:['#102732','#258944','#b7fa42','#ffffc9']
};
export const {PI,sin,cos}=Math;
export const tau=2*PI;
export const unit=x=>Math.min(1,Math.max(0,x));
export const ease=x=>1-(1-unit(x))**3;
export function poly(c,paint,...pts){
  c.fillStyle=paint;c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath();c.fill();
}
export function ring(c,x,y,r,h,paint,w=1,a=0,b=tau){
  c.beginPath();c.ellipse(x,y,r,h,0,a,b);
  c.strokeStyle=paint;c.lineWidth=w;c.stroke();
}
export function line(c,paint,w,...pts){
  c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.lineWidth=w;c.strokeStyle=paint;c.stroke();
}
export function ramp(c,top,bottom,a,b,d){
  const g=c.createLinearGradient(0,top,0,bottom);
  g.addColorStop(0,a);g.addColorStop(.56,b);g.addColorStop(1,d);
  return g;
}
export function mirror(c,draw){
  for(const side of [-1,1]){
    c.save();c.scale(side,1);draw(side);c.restore();
  }
}
// A narrow two-tone bevel along a curved ribbon with pointed ends.
export function ribbon(c,x,y,bx,by,ex,ey,w,ink){
  const dx=ey-y,dy=x-ex,k=w/(Math.hypot(dx,dy)||1);
  for(const [size,color] of [[1.45,ink[0]+'9c'],[1,ink[2]],[.46,ink[3]]]){
    c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(bx+dx*k*size,by+dy*k*size,ex,ey);
    c.quadraticCurveTo(bx-dx*k*size,by-dy*k*size,x,y);
    c.fillStyle=color;c.fill();
  }
}
export function seal(c,r,angle,ink,n){
  c.save();c.scale(1,.46);c.rotate(angle);
  ring(c,0,0,r,r,ink[2],2.4);ring(c,0,0,r*.91,r*.91,ink[3],1.2);
  for(let j=0;j<n;j++){
    c.rotate(tau/n);
    const u=2*tau/n;
    line(c,ink[2]+'ad',1.6,r*.9,0,r*.9*cos(u),r*.9*sin(u));
    poly(c,ink[3],r-8,0,r,4,r+9,0,r,-4);
  }
  c.restore();
}
