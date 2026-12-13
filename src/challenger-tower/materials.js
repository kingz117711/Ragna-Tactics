// The same world-art textures used by the authored fields. Each chamber
// bakes a new stone course, ornament and light map over them at load time.
export const palettes={
  vesper:{stone:'#afa08e',joint:'#4d4146',rim:'#ede1c6',ink:'#433344',metal:'#e6b45c',glow:'#ffca61',cloth:'#92283b',light:'#fff4c8',sky:'#1c3357',deep:'#0d1429',texture:'limestone'},
  garden:{stone:'#809b88',joint:'#2a5557',rim:'#d6dfae',ink:'#173e42',metal:'#caaa63',glow:'#67ffde',cloth:'#166059',light:'#c7ffe2',sky:'#438884',deep:'#0b2635',texture:'moss'},
  forge:{stone:'#64606a',joint:'#241f2c',rim:'#b5997a',ink:'#2d2432',metal:'#d18b50',glow:'#ff621b',cloth:'#632d26',light:'#ffe496',sky:'#6c2422',deep:'#180f1d',texture:'basalt'},
  orrery:{stone:'#65658a',joint:'#202039',rim:'#bfbfdb',ink:'#27204c',metal:'#dcac61',glow:'#70d8ff',cloth:'#4c3281',light:'#c4edff',sky:'#473990',deep:'#110f2d',texture:'slate'},
  crown:{stone:'#645565',joint:'#211a2c',rim:'#cea790',ink:'#2c1933',metal:'#e5ac64',glow:'#f34268',cloth:'#8f153d',light:'#ffe99e',sky:'#882d52',deep:'#120d21',texture:'worn'}
};
export function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
export function sheet(w,h,scale=1){
  const c=document.createElement('canvas');
  c.width=Math.round(w*scale);c.height=Math.round(h*scale);
  const ctx=c.getContext('2d');
  ctx.scale(scale,scale);ctx.translate(w/2,h/2);
  ctx.lineJoin='round';
  return ctx;
}
export function tint(hex,k){
  const rgb=parseInt(hex.slice(1),16);
  return 'rgb('+[rgb>>16,rgb>>8&255,rgb&255].map(c=>Math.round(Math.min(255,c*k))).join(',')+')';
}
export const TAU=2*Math.PI;
export function paint(ctx){
  function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
  function finish(fill,stroke,w=1){
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function poly(points,fill,stroke,w,open=false){
    ctx.beginPath();
    for(const [x,y] of points)ctx.lineTo(x,y);
    if(!open)ctx.closePath();
    finish(fill,stroke,w);
  }
  const line=(points,c,w=1)=>poly(points,null,c,w,true);
  function disc(x,y,r,fill,stroke,w=1,ry=r){
    ctx.beginPath();ctx.ellipse(x,y,r,ry,0,0,TAU);finish(fill,stroke,w);
  }
  function gradient(x,y,a,b,...colors){
    const g=ctx.createLinearGradient(x,y,a,b);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function mist(x,y,r,c,ry=r){
    ctx.save();ctx.translate(x,y);ctx.scale(1,ry/r);
    const g=ctx.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');
    rect(-r,-r,2*r,2*r,g);ctx.restore();
  }
  function radial(n,fn,offset=0){
    ctx.save();ctx.rotate(offset);
    for(let i=0;i<n;i++){fn(i);ctx.rotate(TAU/n);}
    ctx.restore();
  }
  return {rect,finish,poly,line,disc,gradient,mist,radial};
}
export async function materials(id){
  const palette=palettes[id];
  const [stone,accent]=await Promise.all(['stone',palette.texture].map(async key=>{
    const image=new Image();image.src='/assets/world-art/materials/'+key+'.webp';
    await image.decode();return image;
  }));
  return {stone,accent};
}
