const {PI,cos,sin}=Math;
const ease=t=>1-(1-Math.max(0,Math.min(1,t)))**3;

export function glow(c,x,y,w,h,color,opacity){
  if(w<.1||h<.1||opacity<=0)return;
  c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha*=opacity;
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.18,color+'d9');
  g.addColorStop(.49,color+'62');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}

// A hard white thread inside a tapered soft wake. The gradient runs across
// the cut, leaving a narrow bright edge and an asymmetric strip of shadow.
export function cut(c,x,y,angle,r,bow,width,ink,opacity=1){
  if(opacity<=0)return;
  c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=opacity;
  const [dark,deep,mid,high]=ink;
  function blade(w,offset,paint){
    c.beginPath();c.moveTo(-r,bow);
    c.quadraticCurveTo(r*.09,-bow+offset-w,r,bow);
    c.quadraticCurveTo(r*.09,-bow+offset+w,-r,bow);
    c.closePath();c.fillStyle=paint;c.fill();
  }
  blade(width*4.5,width*.82,dark+'33');
  blade(width*2.7,width*.46,deep+'84');
  blade(width*1.26,0,mid+'cc');
  blade(width*.58,0,high);
  blade(Math.max(.85,width*.28),0,'#ffffff');
  c.globalCompositeOperation='lighter';
  glow(c,0,0,r*.84,2.65*width,mid,.48);
  c.restore();
}

export function spark(c,x,y,r,angle,ink){
  if(r<1)return;
  glow(c,x,y,r*1.44,r*1.18,ink[2],.63);
  c.save();c.translate(x,y);c.rotate(angle);c.globalCompositeOperation='lighter';
  glow(c,0,0,r*.73,r*.64,ink[3],.94);
  glow(c,0,0,r*.33,r*.37,'#ffffff',1);
  for(let i=0;i<4;i++){
    const l=r*(i%2?1.28:1.85);
    c.beginPath();c.moveTo(0,-r*.076);c.lineTo(l,0);c.lineTo(0,r*.076);
    c.fillStyle='#ffffff';c.fill();c.rotate(PI*.5);
  }
  c.restore();
}

// Moving crescent. Both tips taper to zero and each stroke has a separate
// angular velocity, bank angle and trail length. Never draw a complete ring.
export function arc(c,r,head,span,tilt,width,ink,opacity){
  if(opacity<=0)return;
  c.save();c.rotate(tilt);c.scale(1,.48);c.globalAlpha*=opacity;
  const n=32;
  const radii=[],xs=[],ys=[];
  for(let j=0;j<=n;j++){
    const t=j/n,a=head-span*(1-t);
    xs.push(cos(a));ys.push(sin(a));radii.push(width*sin(PI*t)*(.2+t));
  }
  for(const [inner,outer,paint] of [[5.4,1.25,ink[0]+'29'],[3.35,1.03,ink[1]+'51'],[2.25,.72,ink[2]+'5a'],[1.44,.34,ink[2]+'a1'],[.68,.13,ink[3]],[.26,.04,'#ffffff']]){
    c.fillStyle=paint;c.beginPath();
    for(let j=0;j<=n;j++){
      const a=r+outer*radii[j];
      if(j===0)c.moveTo(xs[j]*a,ys[j]*a);else c.lineTo(xs[j]*a,ys[j]*a);
    }
    for(let j=n;j>=0;j--){
      const a=r-inner*radii[j];c.lineTo(xs[j]*a,ys[j]*a);
    }
    c.closePath();c.fill();
  }
  if(width>6){
    c.globalCompositeOperation='lighter';
    for(let j=16;j<31;j+=3)glow(c,xs[j]*r,ys[j]*r,13,14,ink[2],.33);
  }
  c.restore();
}

export function spray(c,t,ink,small){
  if(t>=1)return;
  c.save();c.globalAlpha*=1-t*t;c.globalCompositeOperation='lighter';
  for(let i=0;i<(small?6:21);i++){
    const a=i*2.4,d=(42+(i*39)%121)*ease(t);
    const x=d*cos(a),y=d*.6*sin(a)+t*t*28;
    c.beginPath();c.moveTo(x,y);c.lineTo(x-(1-t)*cos(a)*(8+i%4*7),y-(1-t)*sin(a)*13);
    c.strokeStyle=ink[2+i%2];c.lineWidth=1+i%3*.44;c.stroke();
    if(i%4===0)glow(c,x,y,6,6,ink[3],.83);
  }
  c.restore();
}
