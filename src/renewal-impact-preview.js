// Original preview-only accent art. Ages are relative to the real skill
// completion event; neither the sample trail nor the flash creates a hit.
export const CLOUD_KILL_PREVIEW_LEAD=.17;
const TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const ease=x=>1-(1-x)**3;
const point=(a,r,squash)=>[Math.cos(a)*r,Math.sin(a)*r*squash];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const turn=(a,s=1)=>[-Math.sin(a)*s,Math.cos(a)*s];
const rgba=(hex,alpha)=>hex+Math.round(clamp(alpha)*255).toString(16).padStart(2,'0');
function fill(ctx,color,...vertices){
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...vertices[0]);
  for(let i=1;i<vertices.length;i++)ctx.lineTo(...vertices[i]);
  ctx.closePath();ctx.fill();
}
function flare(ctx,color,a,r0,r1,w,squash=.54,twist=0){
  const start=point(a,r0,squash), tip=point(a+twist,r1,squash),base=point(a,r0+(r1-r0)*.24,squash);
  fill(ctx,color,start,add(base,turn(a,w)),tip,add(base,turn(a,-w*.65)));
}
function core(ctx,{x,y},radius,low,high,strength){
  const g=ctx.createRadialGradient(x,y,1,x,y,radius);
  g.addColorStop(0,rgba(high,.88*strength));g.addColorStop(.3,rgba(low,.52*strength));g.addColorStop(1,rgba(low,0));
  ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
}
function band(ctx,angle,length,r,thickness,squash,color){
  const outer=[],inner=[];
  for(let i=0;i<=10;i++){
    const u=i/10,a=angle+u*length,taper=.08+.92*Math.sin(Math.PI*u);
    outer.push(point(a,r+thickness*taper,squash));
    inner.unshift(point(a,r-thickness*.22*taper,squash));
  }
  fill(ctx,color,...outer,...inner);
}
function frost(ctx,age,reduced){
  const p=reduced?.48:ease(clamp(age/.30)),strength=reduced?.55*(1-age/.23):1-age/.34;
  ctx.save();ctx.scale(1,.9);
  core(ctx,{x:0,y:0},44+30*p,'#46bfff','#ecffff',strength*.86);
  // An irregular ground flash: broad cold wedges, topped by narrow bright
  // knife-edges inset from the tips. Each is anchored to the floor.
  const rays=[[-.19,1.16,9],[.26,.81,6],[.72,1.03,7],[1.25,.65,6],[1.79,.94,8],[2.35,1.14,10],[2.70,.74,6],[3.19,1.07,8],[3.68,.86,7],[4.40,1.04,8],[5.00,.72,6],[5.52,1.13,8]];
  for(const [a,l,w] of rays){
    const r=(19+96*p)*l;
    flare(ctx,rgba('#1765ba',strength*.86),a,r*.06,r*1.11,w*1.45,.57,.07);
    flare(ctx,rgba('#42dfff',strength),a-.018,r*.06,r,w,.57,.03);
    flare(ctx,rgba('#e5fcff',strength),a-.026,r*.08,r*.8,Math.max(1,w*.42),.55);
    if(p>.38&&!reduced)flare(ctx,rgba('#aef6ff',strength*.88),a+(.04+Math.sin(a)*.05),r*.85,r*1.11,1.65,.58);
  }
  ctx.restore();
}
function solar(ctx,age,reduced){
  const p=reduced?.40:ease(clamp(age/.25)),strength=reduced?.58*(1-age/.23):1-age/.39;
  core(ctx,{x:0,y:-6},44+37*p,'#ef4509','#fff2a8',strength*.92);
  // Hot bloom in broad swept sectors, with pale gold pressure edges and a
  // small number of fast sparks. This is an outward eruption, not a fire ring.
  for(let k=0;k<7;k++){
    const a=(k+.22)*TAU/7, r=20+108*p, length=.66+(.07*(k%3));
    band(ctx,a,length,r,12*(1-p)+5,.53,rgba('#ff4f16',strength*.9));
    band(ctx,a+.03,length*.92,r+2,4.7,.53,rgba('#ffb343',strength));
    band(ctx,a+.10,length*.72,r+4,2.15,.53,rgba('#fff6bb',strength));
    flare(ctx,rgba('#ff6c17',strength*.86),a+.24,r*.15,r*1.20,11*(1-p)+3,.60,.20);
    if(!reduced) {
      flare(ctx,rgba('#fff5bc',strength),a+.18,r*.91,r*1.23,2.8,.58,.04);
      if(k%2===0)flare(ctx,rgba('#ffce3b',strength),a+.34,r*.83,r*1.18,2,.64,-.07);
    }
  }
}
function cloudDelivery(ctx,from,to,age){
  const t=clamp(1+age/CLOUD_KILL_PREVIEW_LEAD);
  if(t<=0)return;
  // The wick travels from the caster's hand to the ground. It becomes a
  // vapor split before touching down, rather than a separate attack.
  const start={x:from.x+Math.sign(to.x-from.x)*12,y:from.y-33};
  const travel=t=>{const u=t*t*(1.9-.9*t);return [start.x+(to.x-start.x)*u,start.y+(to.y-start.y)*u-32*Math.sin(Math.PI*u)];};
  const head=travel(t),tail=travel(Math.max(0,t-.31)),mid=travel(Math.max(0,t-.13));
  const angle=Math.atan2(head[1]-mid[1],head[0]-mid[0]),wide=turn(angle,6+3*Math.sin(Math.PI*t));
  core(ctx,{x:head[0],y:head[1]},22,'#a8d31a','#f5ffad',.76);
  fill(ctx,'#561d6acd',tail,add(mid,wide),head,add(mid,wide.map(x=>-x)));
  fill(ctx,'#c6f342eb',tail,add(mid,turn(angle,3.7)),head,add(mid,turn(angle,-3.7)));
  const noseLength=9*Math.min(1,(1-t)*7);
  const nose=add(head,[Math.cos(angle)*noseLength,Math.sin(angle)*noseLength]);
  fill(ctx,'#faffc7',nose,add(head,turn(angle,3.6)),add(head,[-Math.cos(angle)*16,-Math.sin(angle)*16]),add(head,turn(angle,-3.6)));
  for(let i=0;i<3;i++){
    const chip=travel(Math.max(0,t-(.31+i*.07)));
    if(chip[0]===start.x&&chip[1]===start.y)continue;
    fill(ctx,rgba(i%2?'#caeb54':'#a73bdd',.8-i*.18),add(chip,[-6,2+i]),add(chip,[8,-4-i]),add(chip,[2,3+i]));
  }
}
function cloudIgnition(ctx,age,reduced){
  const p=reduced?.37:ease(clamp(age/.24)),strength=reduced?.57*(1-age/.23):1-age/.32;
  core(ctx,{x:0,y:-3},37+31*p,'#a2de30','#f8ffb9',strength*.81);
  const count=8;
  for(let i=0;i<count;i++){
    const a=i*TAU/count+.10,r=(19+63*p)*(1+Math.sin(i*7.4)*.18);
    band(ctx,a,.49,r*.78,6,.50,rgba('#702286',strength*.86));
    flare(ctx,rgba('#632783',strength*.82),a,r*.18,r,8,.56,.11);
    flare(ctx,rgba('#b8ea37',strength),a+.07,r*.10,r*.89,4.8,.56,.10);
    flare(ctx,rgba('#f9ffae',strength*.90),a+.08,r*.12,r*.60,2.5,.56);
  }
}
export function drawRenewalImpact(ctx,id,{point:at,from,age,reduced=false}){
  if(!at||!Number.isFinite(age))return null;
  if(id==='so_cloud_kill'&&age<0){
    if(reduced||age < -CLOUD_KILL_PREVIEW_LEAD||!from)return null;
    ctx.save();
    cloudDelivery(ctx,from,at,age);
    ctx.restore();
    return 'delivery';
  }
  const painter=id==='wl_frost_misty'?frost:id==='se_solar_explosion'?solar:id==='so_cloud_kill'?cloudIgnition:null;
  const lifetime=reduced?.22:id==='wl_frost_misty'?.34:id==='se_solar_explosion'?.39:.32;
  if(!painter||age<0||age>=lifetime)return null;
  ctx.save();ctx.translate(at.x,at.y);painter(ctx,age,reduced);ctx.restore();
  return 'impact';
}
