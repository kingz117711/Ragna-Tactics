// Asset-backed skill presentation. Casting, stats, crits and rewards do not
// read this module; the cue only tells the renderer what to display.
import atlas from './ro-skill-vfx.json' with {type:'json'};

export const NATIVE_SKILLS=Object.freeze(atlas.skills);
export const NATIVE_BOOKS=Object.freeze(atlas.books);
export const nativeSkill=id=>Object.hasOwn(NATIVE_SKILLS,id)?NATIVE_SKILLS[id]:null;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const EPS=1e-5;

export function nativeFxCue(id,caster,impact=null){
  const route=nativeSkill(id);
  if(!route)return null;
  const at=(route.anchor==='target'?impact:caster)||caster;
  const b=NATIVE_BOOKS[route.book];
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
    for(const id of ids){const route=nativeSkill(id);if(route)this.load(route.book);}
  }
  draw(ctx,id,point,elapsed,zoom,reduced=false,eventId=0){
    const route=nativeSkill(id);
    if(!route)return false;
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
      const height=(route.size??Math.max(49,Math.min(155,b.u*64)))*camera;
      const width=height*b.w/b.h;
      blit(index,point.x-width*b.ox,y-height*b.oy,width,height);
    }
    ctx.restore();
    return true;
  }
}
