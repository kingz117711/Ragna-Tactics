// Hit testing is done in CSS canvas pixels. Atlas alpha is cached per frame
// and read only on pointer input, never during renderer draw.
const masksByImage=new WeakMap();
let scratch;

function spriteAlpha(sprite){
  if(!sprite?.image||!sprite.width||!sprite.height)return null;
  let masks=masksByImage.get(sprite.image);
  if(!masks)masksByImage.set(sprite.image,masks=new Map());
  const {x,y,width,height}=sprite, key=`${x},${y},${width},${height}`;
  if(masks.has(key))return masks.get(key);
  let mask=null;
  try{
    scratch ||= document.createElement('canvas');
    scratch.width=width;scratch.height=height;
    const ctx=scratch.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(sprite.image,x,y,width,height,0,0,width,height);
    const rgba=ctx.getImageData(0,0,width,height).data;
    mask=Uint8Array.from({length:width*height},(_,i)=>rgba[i*4+3]);
  }catch{/* Real frame bounds still work when no trusted alpha can be read. */}
  masks.set(key,mask);return mask;
}

export function pickCombatActors(hits,x,y,pointerType='mouse'){
  const pad=pointerType==='touch'?8:pointerType==='pen'?3:0;
  let hero,enemy,primary;
  const beats=(a,b)=>!b||a.tight>b.tight||(a.tight===b.tight&&
    (a.distance<b.distance||(a.distance===b.distance&&
      (a.depth>b.depth||(a.depth===b.depth&&a.hit.id<b.hit.id)))));
  for(const [depth,hit] of hits.entries()){
    const w=hit.frameHalfWidth??hit.halfWidth,h=hit.frameHalfHeight??hit.halfHeight;
    if(w<=0||h<=0)continue;
    const dx=x-hit.x,dy=y-hit.y;
    if(Math.abs(dx)>w+pad||Math.abs(dy)>h+pad)continue;
    const sprite=hit.sprite;
    const mask=spriteAlpha(sprite);
    const visible=(px,py)=>{
      if(Math.abs(px)>=w||Math.abs(py)>=h)return false;
      if(!mask)return true;
      const column=Math.floor((px+w)/(w*2)*sprite.width);
      const row=Math.floor((py+h)/(h*2)*sprite.height);
      return mask[row*sprite.width+column]>=80;
    };
    const tight=visible(dx,dy);
    if(!tight){
      if(!pad)continue;
      const p=pad*.707;
      if(![[pad,0],[-pad,0],[0,pad],[0,-pad],[p,p],[p,-p],[-p,p],[-p,-p]]
        .some(([a,b])=>visible(dx+a,dy+b)||visible(dx+a/2,dy+b/2)))continue;
    }
    const candidate={hit,tight:Number(tight),distance:(dx/w)**2+(dy/h)**2,depth:hit.depth??depth};
    if(hit.hero){if(beats(candidate,hero))hero=candidate;}
    else if(beats(candidate,enemy))enemy=candidate;
    if(beats(candidate,primary))primary=candidate;
  }
  return {hero:hero?.hit??null,enemy:enemy?.hit??null,primary:primary?.hit??null};
}
