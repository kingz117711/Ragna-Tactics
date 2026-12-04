// Asset-backed skill presentation. Casting, stats, crits and rewards do not
// read this module; the cue only tells the renderer what to display.
import {drawGroundContactFx,isGroundContactMode} from './ro-ground-contact-vfx.js';
import {drawFocusedArrowPrep,FOCUSED_ARROW_PREP,FOCUSED_ARROW_TRAVEL} from './source-timed-fx.js';
import {drawMageRelease,MAGE_RELEASE_SECONDS} from './mage-release-fx.js';
import atlas from './ro-skill-vfx.json' with {type:'json'};
import {DOUBLE_STRAFE_TRAVEL,DOUBLE_STRAFE_HIT_GAP} from './double-strafe-timing.js';
import {drawMageFx,isMageFxMode,soulFxDuration} from './ro-mage-vfx.js';
import {assassinFxTravels,drawAssassinFx,isAssassinFxMode} from './ro-assassin-vfx.js';

export const NATIVE_SKILLS=Object.freeze(atlas.skills);
export const NATIVE_BOOKS=Object.freeze(atlas.books);
export const nativeSkill=id=>Object.hasOwn(NATIVE_SKILLS,id)?NATIVE_SKILLS[id]:null;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const EPS=1e-5;
const bookDuration=(route,b=NATIVE_BOOKS[route.book])=>route.seconds??b.n/Math.max(1,b.fps)/(route.rate??1);

const BOLT_GAP=.20, BOLT_TRAVEL=.28;
export function rollingCutterDirection(direction,elapsed,reduced=false){
  return reduced||elapsed<0||elapsed>=.5?direction:(direction+Math.floor(elapsed*16)+1)%8;
}
export function nativeFxCue(id,caster,impact=null,hitCount=1){
  const route=nativeSkill(id);
  if(!route)return null;
  const at=(route.anchor==='target'?impact:caster)||caster;
  const b=NATIVE_BOOKS[route.book];
  if(route.mode==='fire-bolt'||route.mode==='ice-bolt'){
    const hits=clamp(Math.floor(hitCount)||1,1,10);
    return {id,x:at.x,y:at.y,hits,duration:BOLT_TRAVEL+(hits-1)*BOLT_GAP+.47};
  }
  const duration=route.mode==='soul-strike'?soulFxDuration(hitCount):Math.max(bookDuration(route,b),route.cast?bookDuration(route.cast):0,MAGE_RELEASE_SECONDS[id]??0);
  const flight=assassinFxTravels(route.mode)||['fireball','arrows','soul-strike','jupitel','cart-cannon','gate-of-hell','rainstorm','native-throw','frost-diver'].includes(route.mode);
  return {id,x:at.x,y:at.y,duration,...(['rolling-cut','sight-orbit'].includes(route.mode)&&caster.id!=null?{casterId:caster.id}:{}),...(route.mode==='facing-burst'&&impact?{toward:{x:impact.x,y:impact.y}}:{}),...((flight||route.cast||Object.hasOwn(MAGE_RELEASE_SECONDS,id))?{from:{x:caster.x,y:caster.y}}:{}),...(flight?{hits:clamp(Math.floor(hitCount)||1,1,8)}:{})};
}

export function nativeFrameAt(book,route,elapsed,eventId=0,reduced=false){
  const seconds=bookDuration(route,book);
  if(elapsed>=seconds||elapsed<0)return -1;
  if(route.mode==='card')return Math.abs(Number(eventId)||0)%book.n;
  if(route.mode==='glyphs')return reduced?book.n-1:Math.min(book.n-1,Math.floor(elapsed/.13));
  if(reduced)return Math.floor((book.n-1)*.44);
  const at=Math.floor(elapsed*(route.rate??1)*book.fps+EPS);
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
      for(const book of [route.book,route.cast?.book,...(route.cast?.layers??[]),...(route.layers??[])].filter(Boolean))this.load(book);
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
  drawLayers(ctx,route,point,t,zoom,reduced,eventId,hits,from){
    if(t<0)return false;
    const camera=clamp(zoom/.42,.55,1.55),{x,y}=point;
    let drew=false;
    const layer=(...args)=>{drew=this.layer(ctx,...args)||drew;};
    ctx.save();ctx.imageSmoothingEnabled=true;
    if(isGroundContactMode(route.mode)){
      drawGroundContactFx({route,ctx,books:NATIVE_BOOKS,layer,load:key=>this.load(key),mark:painted=>{drew=painted||drew;},x,y,t,camera,reduced,eventId,from});
    }else if(isAssassinFxMode(route.mode)){
      drawAssassinFx({route,ctx,layer,load:key=>this.load(key),mark:painted=>{drew=painted||drew;},x,y,t,camera,reduced,eventId,from});
    }else if(isMageFxMode(route.mode)){
      drawMageFx({route,ctx,books:NATIVE_BOOKS,layer,load:key=>this.load(key),mark:painted=>{drew=painted||drew;},
        x,y,t,camera,reduced,eventId,hits,from});
    }else if(route.mode==='fire-bolt'||route.mode==='ice-bolt'){
      const ice=route.mode==='ice-bolt';
      const count=reduced?1:clamp(Math.floor(hits)||1,1,10);
      for(let i=0;i<count;i++){
        const time=t-i*BOLT_GAP;
        if(time<0)continue;
        const dx=reduced?0:(i%2===0?-1:1)*(7+i%3*4)*camera;
        if(time<BOLT_TRAVEL&&!reduced){
          const f=Math.min(NATIVE_BOOKS[route.book].n-1,Math.floor(time/BOLT_TRAVEL*NATIVE_BOOKS[route.book].n));
          // Original missile sheet points right; rotate the nose straight down.
          layer(route.book,f,x+dx,y-(8+120*(1-time/BOLT_TRAVEL))*camera,ice?27:30,camera,1,1,route.rotation??Math.PI/2);
          continue;
        }
        const hit=route.layers[(Math.abs(eventId|0)+i)%route.layers.length];
        const b=NATIVE_BOOKS[hit], since=Math.max(0,time-(reduced?0:BOLT_TRAVEL));
        if(ice){
          const phase=clamp(since/.38,0,1);
          if(phase<1)layer(hit,0,x+dx,y-8*camera,10+phase*12,camera,(1-phase)*.85,2.5);
        }else layer(hit,reduced?Math.min(2,b.n-1):Math.floor(since*b.fps+EPS),x+dx,y-9*camera,42,camera,reduced?clamp(1-t/.48,0,1):1);
      }
    }else if((route.mode==='arrows'||route.mode==='soul-strike') && t<route.seconds){
      const focused=route.prep==='focused-ring';
      if(focused&&t<FOCUSED_ARROW_PREP){
        drew=drawFocusedArrowPrep(ctx,from,t,camera,reduced);
        ctx.restore();
        return drew;
      }
      const soul=route.mode==='soul-strike', start=from&&Math.hypot(from.x-x,from.y-y)>9
        ? from : {x:x-74*camera,y:y-16*camera};
      const double=route===NATIVE_SKILLS.double_strafe;
      const count=reduced?1:(double?Math.min(route.count,hits||route.count):(route.count??clamp(hits||1,1,8)));
      const flight=double?DOUBLE_STRAFE_TRAVEL:focused?FOCUSED_ARROW_TRAVEL:soul?.29:.19;
      const gap=double?DOUBLE_STRAFE_HIT_GAP:route.spread?.018:soul?.055:.047;
      for(let i=0;i<count;i++){
        const age=t-(focused?FOCUSED_ARROW_PREP:0)-i*gap,targetX=x+(route.spread?(i-(count-1)/2)*6*camera:0);
        const angle=Math.atan2(y-start.y,targetX-start.x);
        if(!reduced && (!double||i===0) && age>=0 && age<flight){
          const trail=soul?4:1;
          for(let j=trail-1;j>=0;j--){
            const p=(age-j*.021)/flight;
            if(p<0)continue;
            const arc=Math.sin(p*Math.PI)*(soul?17+i*2:route.spread?34:5)*camera;
            layer(route.book,0,start.x+(targetX-start.x)*p,start.y+(y-start.y)*p-16*camera-arc,
              soul?25-j*3:33,camera,soul?1-j*.22:1,1,soul?0:angle-Math.PI/2);
          }
        }
        const impact=age-(reduced&&!focused?0:flight);
        if(impact>=0 && impact<.19){
          const alpha=(1-impact/.19)*(reduced?.7:.85);
          layer(route.layers[0],0,targetX,y-16*camera,18+impact*34,camera,alpha,.52,angle);
        }
      }
    }else if(route.mode==='arrow-shower' && t<route.seconds){
      // The center and eight nearby tiles: the arrows fall toward each tile
      // instead of flying as a fan from the bow. These marks are presentation only.
      const offsets=reduced?[[0,0]]:[[0,0],[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
      for(const [i,[u,v]] of offsets.entries()){
        const age=t-i*.025, xx=x+(u-v)*18*camera, yy=y+(u+v)*8*camera;
        if(age<0)continue;
        if(!reduced&&age<.25){
          const p=age/.25;
          layer(route.book,0,xx-18*(1-p)*camera,yy-(14+95*(1-p))*camera,25,camera,1,1,.2);
        }else{
          const f=reduced?t:age-.25;
          if(f<.18)layer(route.layers[0],0,xx,yy-7*camera,15+f*39,camera,(1-f/.18)*.71,.7);
        }
      }
    }else if(route.mode==='native-throw' && t<route.seconds){
      const start=from&&Math.hypot(from.x-x,from.y-y)>6?from:{x:x-54*camera,y:y-3*camera};
      const p=reduced?1:clamp(t/(route.seconds*(route===NATIVE_SKILLS.th_throw_stone?1:.88)),0,1);
      const height=reduced?15:16+Math.sin(p*Math.PI)*23;
      const opacity=reduced?.88:Math.min(1,(1-t/route.seconds)*7);
      layer(route.book,0,start.x+(x-start.x)*p,start.y+(y-start.y)*p-height*camera,
        route.size,camera,opacity,1,reduced?0:t*route.spin);
    }else if(route.mode==='rainstorm' && t<route.seconds){
      // The official attack unit contains one falling-arrow/burst sequence.
      // Reuse it across the rendered AoE; do not emit more simulation hits.
      const attack=NATIVE_BOOKS[route.book],castKey=route.layers[0],cast=NATIVE_BOOKS[castKey];
      ctx.globalCompositeOperation=reduced?'source-over':'lighter';
      if(reduced){
        layer(route.book,Math.floor(attack.n*.62),x,y,158,camera,.85);
      }else{
        const source=from??{x:x-48*camera,y:y+16*camera};
        const f=Math.floor(t*cast.fps+EPS);
        if(f<cast.n)layer(castKey,f,source.x,source.y,108,camera,.9);
        for(const [i,[dx,dy]] of [[0,0],[-34,8],[31,2],[-20,-19],[20,17]].entries()){
          const age=t-.22-i*.135;
          if(age<0)continue;
          const at=Math.floor(age*attack.fps+EPS);
          if(at<attack.n)layer(route.book,at,x+dx*camera,y+dy*camera,156,camera,1);
        }
      }
    }else if((route.mode==='cart-cannon'||route.mode==='gate-of-hell') && t<route.seconds){
      // Display a short charge, a bolt that travels toward the target, and one
      // visual impact. This timeline never delays or repeats damage.
      const gate=route.mode==='gate-of-hell';
      const charge=gate ? .12 : .14, landing=gate ? .29 : .34;
      const start=from&&Math.hypot(from.x-x,from.y-y)>9 ? from : {x:x-64*camera,y:y-20*camera};
      const frame=(key,time)=>{
        const b=NATIVE_BOOKS[key];
        return Math.max(0,Math.min(b.n-1,Math.floor(time*b.fps+EPS)));
      };
      const [impact,windup]=route.layers;
      if(reduced){
        layer(impact,2,x,y,86,camera,Math.max(0,1-t/route.seconds));
      }else if(t<charge){
        layer(windup,frame(windup,t*1.45),start.x,start.y-8*camera,53,camera,1);
      }else if(t<landing){
        const p=(t-charge)/(landing-charge);
        const angle=Math.atan2(y-start.y,x-start.x);
        layer(route.book,frame(route.book,(t-charge)*1.2),start.x+(x-start.x)*p,
          start.y+(y-start.y)*p-18*camera,gate?42:40,camera,1,1,angle);
      }else{
        layer(impact,frame(impact,t-landing),x,y,106,camera,1);
      }
    }else if(route.mode==='jupitel' && t<route.seconds){
      // The source ball and impact are timed separately; reduced motion
      // shows a still near the target instead of travelling across the field.
      const flight=.20,b=NATIVE_BOOKS[route.book],impactBook=route.layers[0];
      const start=from&&Math.hypot(from.x-x,from.y-y)>9 ? from : {x:x-56*camera,y:y-20*camera};
      if(!reduced&&t<flight){
        const p=t/flight;
        layer(route.book,Math.min(b.n-1,Math.floor(p*b.n)),start.x+(x-start.x)*p,
          start.y+(y-start.y)*p-19*camera,42,camera,1);
      }else{
        const hit=NATIVE_BOOKS[impactBook];
        const frame=reduced?1:Math.floor((t-flight)*hit.fps+EPS);
        layer(impactBook,Math.min(hit.n-1,frame),x,y-18*camera,74,camera,1);
      }
    }else if(route.mode==='poison-particles' && t<route.seconds){
      ctx.globalCompositeOperation='lighter';
      const count=reduced?4:10;
      for(let i=0;i<count;i++){
        const angle=i*2.399963+Number(eventId)%7;
        const age=reduced?t:t-i*.020;
        if(age<0||age>=.78)continue;
        const stage=age/.78,r=5+i%4*4;
        const fade=Math.min(1,age/.15,(.78-age)/.28);
        layer(route.book,0,x+Math.cos(angle)*r*camera,y-(10+(reduced?12:44*stage)+Math.sin(angle)*r*.35)*camera,
          24+(i%3)*3,camera,fade*.82);
      }
    }else if(route.mode==='original-texture' && t<route.seconds){
      const phase=t/route.seconds, p=reduced?.3:phase;
      const alpha=(reduced?.68:Math.min(1,.18+phase*9)*(1-phase)**.8);
      ctx.globalCompositeOperation=reduced?'source-over':'lighter';
      if(route.pose==='ring'){
        for(let i=0;i<2;i++) layer(route.book,0,x,y-(4+i*11)*camera,7+p*19,camera,alpha*(1-i*.35),2.7);
        if(route.layers?.[0]){
          ctx.save();ctx.beginPath();ctx.arc(x,y-26*camera,(10+14*p)*camera,0,Math.PI*2);ctx.clip();
          layer(route.layers[0],0,x,y-26*camera,27+31*p,camera,alpha*.68);ctx.restore();
        }
      }else if(route.pose==='heal-shimmer'){
        for(let i=0;i<(reduced?2:5);i++){
          const age=reduced?.35:t-i*.055;
          if(age<0||age>.48)continue;
          const direction=(i%2===0?1:-1), drift=direction*(8+i*2)*camera;
          layer(route.book,0,x+drift,y-(8+age*65+i*2)*camera,9+(i%3)*3,camera,Math.sin(Math.PI*age/.48)*.8);
        }
      }else if(route.pose==='crystals'){
        for(let i=-2;i<=2;i++){
          const dx=i*10*(.35+p)*camera, angle=-Math.PI/2+i*.27;
          layer(route.book,0,x+dx,y-12*camera,(11+20*p)*(.94-Math.abs(i)*.12),camera,alpha,.8,angle);
        }
      }else if(route.pose==='note'){
        for(let i=0;i<(reduced?3:6);i++){
          const age=(reduced?.45:phase)-i*.08;
          if(age<=0)continue;
          const angle=i*2.40+age*.75,r=19+age*18;
          layer(route.book,0,x+Math.cos(angle)*r*camera,y+(Math.sin(angle)*r*.48-13-age*29)*camera,
            16+age*3,camera,alpha*Math.min(1,age*9));
        }
      }else if(route.pose==='single-hit'){
        layer(route.book,0,x,y-24*camera,30+p*24,camera,alpha);
      }else if(route.pose==='spark'){
        const count=reduced?4:7;
        for(let i=0;i<count;i++){
          const angle=i*6.283/count, r=(4+p*18)*camera;
          layer(route.book,0,x+Math.cos(angle)*r,y-20*camera+Math.sin(angle)*r,22*(1-p)+5,camera,alpha*.72,.42,angle);
        }
      }else if(route.pose==='streak'){
        for(let i=-1;i<=1;i++)
          layer(route.book,0,x+i*10*camera,y-(7+40*p+i*4)*camera,25+p*15,camera,alpha*.8,.8);
      }else{
        layer(route.book,0,x,y-30*camera,42+p*6,camera,alpha*.65,1,reduced?0:p*.36);
      }
    }else if(t<route.seconds){
      const phase=t/route.seconds,dwell=reduced?.43:phase;
      if(route.mode==='heal'){
        // RO's Heal layers the original white ring texture and pok3 sparks.
        // Keep the target centered; adapt cylinder height to this camera.
        ctx.globalCompositeOperation=reduced?'source-over':'lighter';
        const scale=route.ringScale??1;
        for(const [i,level] of [0,10,22].entries())
          layer(route.book,0,x,y-(level+dwell*19)*camera*scale,(17+i*2)*scale,camera,.60*(1-phase*.65),2.6);
      }else{
        const b=NATIVE_BOOKS[route.book];
        layer(route.book,reduced?Math.floor(b.n/2):Math.floor(Math.max(0,t-.16)*b.fps*1.48+EPS),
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
  draw(ctx,id,point,elapsed,zoom,reduced=false,eventId=0,hits=1,from=null){
    const route=nativeSkill(id);
    if(!route)return false;
    const release=drawMageRelease(ctx,id,from,elapsed,clamp(zoom/.42,.55,1.55),reduced);
    const cast=route.cast&&from&&this.drawSpriteRoute(ctx,route.cast,from,elapsed,zoom,reduced,eventId);
    const hit=this.drawSpriteRoute(ctx,route,point,elapsed,zoom,reduced,eventId,hits,from);
    return Boolean(release||cast||hit);
  }
  drawSpriteRoute(ctx,route,point,elapsed,zoom,reduced,eventId,hits,from){
    if(isGroundContactMode(route.mode)||isAssassinFxMode(route.mode)||isMageFxMode(route.mode)||['fire-bolt','ice-bolt','fireball','arrows','soul-strike','jupitel','cart-cannon','gate-of-hell','rainstorm','arrow-shower','heal','blessing','poison-particles','original-texture','native-throw'].includes(route.mode))
      return this.drawLayers(ctx,route,point,elapsed,zoom,reduced,eventId,hits,from);
    const b=NATIVE_BOOKS[route.book],index=nativeFrameAt(b,route,elapsed,eventId,reduced);
    if(index<0)return false;
    const img=this.load(route.book);
    if(!img?.complete||!img.naturalWidth)return false;
    const camera=clamp(zoom/.42,.55,1.55);
    const y=point.y-(route.lift??15)*camera;
    ctx.save();
    // Sprite sheets already contain the source colours and alpha layers.
    ctx.imageSmoothingEnabled=true;
    if(route.blend==='additive')ctx.globalCompositeOperation='lighter';
    const duration=bookDuration(route,b);
    const still=route.mode==='card'||route.mode==='glyphs'||reduced;
    ctx.globalAlpha=still?clamp((duration-elapsed)*5,0,1)
      : route.mode==='rolling-cut'?clamp((duration-elapsed)*9,0,1):1;
    if(route.mode==='facing-burst'&&from?.x>point.x){
      ctx.translate(point.x,0);ctx.scale(-1,1);ctx.translate(-point.x,0);
    }
    const blit=(i,x,y,w,h)=>ctx.drawImage(img,(i%b.cols)*b.w,Math.floor(i/b.cols)*b.h,b.w,b.h,x,y,w,h);
    if(route.mode==='glyphs'){
      // PG's Asura book is six real, separate calligraphy textures, not
      // six frames of an impact. Lay them out in source order.
      const h=33*camera,w=h*b.w/b.h,step=w*.77;
      const left=point.x-((b.n-1)*step+w)/2;
      for(let i=0;i<=index;i++)blit(i,left+i*step,y-h,w,h);
    }else{
      const height=Math.min(route.size??Math.max(49,Math.min(142,b.u*61)), (route.maxWidth??220)*b.h/b.w)*camera;
      const width=height*b.w/b.h;
      blit(index,point.x-width*b.ox,y-height*b.oy,width,height);
    }
    ctx.restore();
    return true;
  }
}
