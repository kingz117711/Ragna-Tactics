// Original procedural presentation. The RO references inform only the
// ground-contact / upper-effect separation; no client image or sound is used.
export const GENETIC_CART_FX=Object.freeze({
  cart_tornado:{label:'Cart Tornado',anchor:'caster',duration:.72,origin:'Custom'},
  cart_boost:{label:'Cart Boost',anchor:'caster',duration:.62,origin:'Custom'},
});
const TAU=Math.PI*2, unit=x=>Math.max(0,Math.min(1,x));
const ring=(c,x,y,rx,ry,start,length,color,width,opacity)=>{
  if(opacity<=0)return;
  c.globalAlpha=unit(opacity);c.strokeStyle=color;c.lineWidth=width;
  c.beginPath();c.ellipse(x,y,rx,ry,0,start,start+length);c.stroke();
};
const poly=(c,points,color,width,opacity)=>{
  if(opacity<=0)return;
  c.globalAlpha=unit(opacity);c.strokeStyle=color;c.lineWidth=width;
  c.beginPath();c.moveTo(...points[0]);
  for(const point of points.slice(1))c.lineTo(...point);
  c.stroke();
};
export function drawGeneticCartFx(c,id,p,opacity,reduced){
  if(id==='cart_tornado'){
    // Keep the centre open so a small phone viewport still shows the caster.
    const turn=reduced?0:p*TAU*1.7;
    ring(c,0,1,30+19*p,10+9*p,.1,TAU,'#aac1ac',1.2,opacity*.44);
    for(let i=0;i<5;i++){
      const r=20+i*6+7*p, y=-5-i*8, shift=turn+i*.73;
      ring(c,0,y,r,r*.25,shift,2.25,'#b3e7cf',3.4,opacity*.38);
      ring(c,0,y-1,r,r*.25,shift+.18,1.42,'#f4ffe9',1.5,opacity*.94);
      ring(c,0,y+1,r+2,r*.25,shift+3.28,1.54,'#82c5bd',1.85,opacity*.64);
    }
    if(!reduced)for(let i=0;i<3;i++){
      const age=p*.72-i*.11;
      if(age<0||age>.20)continue;
      const f=age/.20, shift=turn+i*TAU/3;
      ring(c,0,0,22+28*f,8+10*f,shift,1.55,'#ffe092',2.2,opacity*(1-f));
    }
  }else if(id==='cart_boost'){
    // Compact underfoot ring with paired upward slipstreams rather than a
    // party attack-buff halo; motion stays local and never masks the feet.
    ring(c,0,1,18+15*p,6+6*p,0,TAU,'#f2cf83',1.5,opacity*.72);
    for(const side of [-1,1])for(let i=0;i<3;i++){
      const f=reduced?.38:p, x=side*(17+i*7+f*8), y=3-i*7-f*22;
      poly(c,[[x+side*8,y+3],[x+side*2,y],[x,y-7],[x-side*4,y-9]],'#e3fbf3',1.5,opacity*(.92-i*.16));
      poly(c,[[x+side*7,y+8],[x+side*2,y+6],[x-side*5,y+1]],'#a0dfce',2,opacity*.45);
    }
  }
}
