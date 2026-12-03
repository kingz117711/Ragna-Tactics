// Asset-backed skill presentation. Casting, stats, crits and rewards do not
// read this module; the cue only tells the renderer what to display.
import atlas from './ro-skill-vfx.json' with {type:'json'};

export const NATIVE_SKILLS=Object.freeze(atlas.skills);
export const NATIVE_BOOKS=Object.freeze(atlas.books);
export const nativeSkill=id=>Object.hasOwn(NATIVE_SKILLS,id)?NATIVE_SKILLS[id]:null;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const EPS=1e-5;

const BOLT_GAP=.20, BOLT_TRAVEL=.28;
export function nativeFxCue(id,caster,impact=null,hitCount=1){
  const route=nativeSkill(id);
  if(!route)return null;
  const at=(route.anchor==='target'?impact:caster)||caster;
  const b=NATIVE_BOOKS[route.book];
  if(route.mode==='fire-bolt'){
    const hits=clamp(Math.floor(hitCount)||1,1,10);
    return {id,x:at.x,y:at.y,hits,duration:BOLT_TRAVEL+(hits-1)*BOLT_GAP+.47};
  }
  const duration=route.seconds??b.n/Math.max(1,b.fps);
  return {id,x:at.x,y:at.y,duration};
}

export function nativeFrameAt(book,route,elapsed,eventId=0,reduced=false){
  const seconds=route.seconds??book.n/Math.max(1,book.fps);
  if(elapsed>=seconds||elapsed<0)return -1;
  if(route.mode==='card')return Math.abs(Number(eventId)||0)%book.n;
  if(route.mode==='glyphs')return reduced?book.n-1:Math.min(book.n-1,Math.floor(elapsed/.13));
  if(reduced)return Math.floor((book.n-1)*.44);
  const at=Math.floor(elapsed*book.fps+EPS);
  return route.loop ? at%book.n : Math.min(book.n-1,at);
}

export class RoSkillVfx {
  constructor(ImageType=globalThis.Image){this.ImageType=ImageType;this.images=new Map();}
  load(key){
    if(this.images.has(key))return this.images.get(key);
    if(!this.ImageType||!NATIVE_BOOKS[key])return null;
    const img=new this.ImageType();
    img.decoding='async';
    img.src='/assets/ro-skill-fx/'+NATIVE_BOOKS[key].file;
    this.images.set(key,img);
    return img;
  }
  warm(ids=Object.keys(NATIVE_SKILLS)){
    for(const id of ids){
      const route=nativeSkill(id);if(!route)continue;
      for(const book of [route.book,...(route.layers??[])])this.load(book);
    }
  }
  layer(ctx,key,frame,x,y,height,camera,alpha=1,widthScale=1,rotation=0){
    const b=NATIVE_BOOKS[key],img=this.load(key);
    if(!img?.complete||!img.naturalWidth||!b||frame<0||frame>=b.n)return false;
    const h=height*camera,w=h*b.w/b.h*widthScale;
    ctx.globalAlpha=clamp(alpha,0,1);
    if(rotation){
      ctx.save();ctx.translate(x,y);ctx.rotate(rotation);x=0;y=0;
    }
    ctx.drawImage(img,(frame%b.cols)*b.w,Math.floor(frame/b.cols)*b.h,b.w,b.h,x-w*b.ox,y-h*b.oy,w,h);
    if(rotation)ctx.restore();
    return true;
  }
  drawLayers(ctx,route,point,t,zoom,reduced,eventId,hits){
    if(t<0)return false;
    const camera=clamp(zoom/.42,.55,1.55),{x,y}=point;
    let drew=false;
    const layer=(...args)=>{drew=this.layer(ctx,...args)||drew;};
    ctx.save();ctx.imageSmoothingEnabled=true;
    if(route.mode==='fire-bolt'){
      const count=reduced?1:clamp(Math.floor(hits)||1,1,10);
      for(let i=0;i<count;i++){
        const time=t-i*BOLT_GAP;
        if(time<0)continue;
        const dx=reduced?0:(i%2===0?-1:1)*(7+i%3*4)*camera;
        if(time<BOLT_TRAVEL&&!reduced){
          const f=Math.min(NATIVE_BOOKS[route.book].n-1,Math.floor(time/BOLT_TRAVEL*NATIVE_BOOKS[route.book].n));
          // Original missile sheet points right; rotate the nose straight down.
          layer(route.book,f,x+dx,y-(8+120*(1-time/BOLT_TRAVEL))*camera,30,camera,1,1,Math.PI/2);
          continue;
        }
        const hit=route.layers[(Math.abs(eventId|0)+i)%route.layers.length];
        const b=NATIVE_BOOKS[hit], since=Math.max(0,time-(reduced?0:BOLT_TRAVEL));
        layer(hit,reduced?Math.min(2,b.n-1):Math.floor(since*b.fps+EPS),x+dx,y-9*camera,42,camera,reduced?clamp(1-t/.48,0,1):1);
      }
    }else if(t<route.seconds){
      const phase=t/route.seconds,dwell=reduced?.43:phase;
      if(route.mode==='heal'){
        // RO's Heal layers the original white ring texture and pok3 sparks.
        // Keep the target centered; adapt cylinder height to this camera.
        ctx.globalCompositeOperation=reduced?'source-over':'lighter';
        for(const [i,level] of [0,10,22].entries())
          layer(route.book,0,x,y-(level+dwell*19)*camera,17+i*2,camera,.60*(1-phase*.65),2.6);
      }else{
        const b=NATIVE_BOOKS[route.book];
        layer(route.book,reduced?Math.floor(b.n/2):Math.floor(Math.max(0,t-.3)*b.fps+EPS),
          x,y-22*camera,67,camera,1);
      }
      if(!reduced){
        ctx.globalCompositeOperation='lighter';
        const spark=route.layers[0],count=14,offset=Number(eventId)%7;
        for(let i=0;i<count;i++){
          const age=t-(i%7)*.064;
          if(age<0||age>.98)continue;
          const theta=i*2.399963+offset,rad=9+(i%4)*6;
          const opacity=Math.sin(Math.PI*age/.98)*.8;
          layer(spark,0,x+Math.cos(theta)*rad*camera,y-(8+age*49+Math.sin(theta)*rad*.4)*camera,
            7+(i%3)*3,camera,opacity);
        }
      }
    }
    ctx.restore();
    return drew;
  }
  draw(ctx,id,point,elapsed,zoom,reduced=false,eventId=0,hits=1){
    const route=nativeSkill(id);
    if(!route)return false;
    if(['fire-bolt','heal','blessing'].includes(route.mode))
      return this.drawLayers(ctx,route,point,elapsed,zoom,reduced,eventId,hits);
    const b=NATIVE_BOOKS[route.book],index=nativeFrameAt(b,route,elapsed,eventId,reduced);
    if(index<0)return false;
    const img=this.load(route.book);
    if(!img?.complete||!img.naturalWidth)return false;
    const camera=clamp(zoom/.42,.55,1.55);
    const y=point.y-(route.lift??15)*camera;
    ctx.save();
    // Sprite sheets already contain the source colours and alpha layers.
    ctx.imageSmoothingEnabled=true;
    const duration=route.seconds??b.n/Math.max(1,b.fps);
    const still=route.mode==='card'||route.mode==='glyphs'||reduced;
    ctx.globalAlpha=still?clamp((duration-elapsed)*5,0,1):1;
    const blit=(i,x,y,w,h)=>ctx.drawImage(img,(i%b.cols)*b.w,Math.floor(i/b.cols)*b.h,b.w,b.h,x,y,w,h);
    if(route.mode==='glyphs'){
      // PG's Asura book is six real, separate calligraphy textures, not
      // six frames of an impact. Lay them out in source order.
      const h=33*camera,w=h*b.w/b.h,step=w*.77;
      const left=point.x-((b.n-1)*step+w)/2;
      for(let i=0;i<=index;i++)blit(i,left+i*step,y-h,w,h);
    }else{
      const height=(route.size??Math.max(49,Math.min(142,b.u*61)))*camera;
      const width=height*b.w/b.h;
      blit(index,point.x-width*b.ox,y-height*b.oy,width,height);
    }
    ctx.restore();
    return true;
  }
}
