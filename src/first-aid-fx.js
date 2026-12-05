// Shared heal-shimmer motion for the preview and the field. The latter only
// loads the single published texture, not the full preview FX atlas and code.
export function drawAidGlow({x,y,t,camera,reduced,layer}){
  for(let i=0;i<(reduced?2:5);i++){
    const age=reduced?.35:t-i*.055;
    if(age<0||age>.48)continue;
    const direction=(i%2===0?1:-1), drift=direction*(8+i*2)*camera;
    layer(x+drift,y-(8+age*65+i*2)*camera,9+(i%3)*3,Math.sin(Math.PI*age/.48)*.8);
  }
}

export class FieldFirstAidVfx {
  constructor(){ this.image=null; }
  draw(ctx,point,t,zoom,reduced){
    if(t<0||t>=.72||typeof globalThis.Image!=='function')return false;
    if(!this.image){
      const image=new Image();
      image.src='/assets/ro-skill-fx/first-aid-glow.webp';
      image.decoding='async';
      this.image=image;
    }
    const image=this.image;
    if(!image.complete||!image.naturalWidth)return false;
    const camera=Math.max(.55,Math.min(1.55,zoom/.42));
    let drew=false;
    ctx.save();
    ctx.imageSmoothingEnabled=true;
    ctx.globalCompositeOperation=reduced?'source-over':'lighter';
    drawAidGlow({...point,t,camera,reduced,layer(x,y,size,alpha){
      const scaled=size*camera;
      ctx.globalAlpha=alpha;
      ctx.drawImage(image,x-scaled/2,y-scaled/2,scaled,scaled);
      drew=true;
    }});
    ctx.restore();
    return drew;
  }
}
