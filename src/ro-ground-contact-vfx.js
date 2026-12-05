// Canvas projection of original client effect components. No mechanics here:
// EF 16 on the Archer + EF 0 on the victim, and EF 718 + EF 152 for Judex.
const TAU=Math.PI*2;
const clamp=(v)=>Math.max(0,Math.min(1,v));

function casterFlash({route,ctx,layer,x,y,t,camera,reduced,eventId}){
  const p=t/route.seconds,alpha=.60*clamp(.7+p*3)*(1-p)**1.45;
  ctx.globalCompositeOperation=reduced?'source-over':'lighter';
  const radius=12+28*p;
  layer(route.book,0,x,y-4*camera,9+8*p,camera,alpha*.86,2.4);
  // EF 16: two rotated rings of alpha_center strokes, 10 then 8.
  // Fixed 2D strips are the screen-space equivalent of the radial panels.
  const salt=(eventId|0)*2.39996;
  for(const [band,n] of [[0,reduced?5:10],[1,reduced?4:8]]){
    for(let i=0;i<n;i++){
      const a=i*TAU/n+salt+band*.34;
      const r=(radius+band*12)*camera;
      layer(route.layers[0],0,x+r*Math.cos(a),y-5*camera+r*.38*Math.sin(a),
        5+band+p*3,camera,alpha*(band?.65:.87),3.8,
        Math.atan2(.43*Math.sin(a),Math.cos(a)));
    }
  }
}

function contact({route,ctx,layer,x,y,t,camera,reduced,eventId}){
  const p=t/route.seconds,alpha=.78*clamp((.3+p)*4)*(1-p);
  ctx.globalCompositeOperation=reduced?'source-over':'lighter';
  // The ordinary EF 0 hit bursts locally into four original pok3 particles.
  // Neither this nor the caster flash ever interpolates across the shot path.
  for(let i=0;i<(reduced?2:4);i++){
    const a=i*TAU/4+(eventId|0)*.86,r=(2+p*21)*camera;
    layer(route.book,0,x+Math.cos(a)*r,y-12*camera+Math.sin(a)*r*.67,
      (18+i*2)*(1+.45*p),camera,alpha*(1-i*.12));
  }
}

// Piecewise affine mapping preserves the original image across tapered wall
// facets instead of sticking a glowing rectangular sprite over the target.
function cylinder(ctx,img,x,y,height,bottom,top,rotation,alpha,camera,reduced){
  const count=reduced?8:14,pieces=[];
  for(let i=0;i<count;i++){
    const a=i*TAU/count+rotation,b=(i+1)*TAU/count+rotation;
    pieces.push({a,b,i,front:Math.sin((a+b)/2)});
  }
  pieces.sort((a,b)=>a.front-b.front);
  for(const {a,b,i,front} of pieces){
    const ax=Math.cos(a),bx=Math.cos(b),ay=Math.sin(a)*.31,by=Math.sin(b)*.31;
    const lt=[x+ax*top*camera,y-height*camera+ay*top*camera];
    const rt=[x+bx*top*camera,y-height*camera+by*top*camera];
    const lb=[x+ax*bottom*camera,y+ay*bottom*camera];
    const rb=[x+bx*bottom*camera,y+by*bottom*camera];
    const dx=(rt[0]-lt[0]+rb[0]-lb[0])/2,dy=(rt[1]-lt[1]+rb[1]-lb[1])/2;
    if(Math.abs(dx)<.35)continue;
    ctx.save();ctx.beginPath();ctx.moveTo(...lt);ctx.lineTo(...rt);ctx.lineTo(...rb);ctx.lineTo(...lb);ctx.closePath();ctx.clip();
    ctx.transform(dx,dy,(lb[0]-lt[0]+rb[0]-rt[0])/2,(lb[1]-lt[1]+rb[1]-rt[1])/2,
      (lt[0]+rt[0]-dx)/2,(lt[1]+rt[1]-dy)/2);
    ctx.globalAlpha=alpha*(front>0?1:.5);
    const segment=img.naturalWidth/count;
    ctx.drawImage(img,i*segment,0,segment,img.naturalHeight,-.27,0,1.54,1);
    ctx.restore();
  }
}

function judex({route,ctx,layer,books,load,mark,x,y,t,camera,reduced}){
  const p=t/route.seconds, ring=load(route.book);
  ctx.globalCompositeOperation=reduced?'source-over':'lighter';
  if(ring?.complete&&ring.naturalWidth){
    const alpha=.46*clamp(.45+4*p)*clamp((1-p)/.24);
    // EF718 rises as three nested tapered white cylinders. Heights and
    // top/bottom ratios follow the effect row, with local projection scale.
    for(const [i,[top,bottom,height]] of [[.5,.4,3.5],[.75,.45,2.5],[1,.5,1.5]].entries()){
      cylinder(ctx,ring,x,y,20*height,24*bottom,24*top,reduced?i*.14:t*1.55+i*.14,alpha*(1-i*.13),camera,reduced);
    }
    mark(alpha>0);
  }
  // The ordinary Holy Hit (EF152) is a second layer, not the whole skill.
  const hit=route.layers[0],b=books[hit],f=Math.floor(t*b.fps);
  if(f<b.n)layer(hit,reduced?Math.min(3,b.n-1):f,x,y-9*camera,67,camera,reduced?.55:.83);
}

const modes={'contact-spark':contact,'archer-caster-flash':casterFlash,'judex-cylinders':judex};
export const isGroundContactMode=mode=>Object.hasOwn(modes,mode);
export function drawGroundContactFx(args){
  if(args.t<0||args.t>=args.route.seconds)return;
  modes[args.route.mode]?.(args);
}
